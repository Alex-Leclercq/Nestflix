// Nestflix – synchronisation : le dépôt GitHub « Nestflix-Films » est la référence,
// le téléphone en garde une copie pour afficher la collection sans attendre, même hors ligne.
// Les modifications (ajout, statut, critique, suppression) partent directement vers GitHub :
// elles demandent une connexion.

import { ficheEnJson } from "./films.js";

const CHEMIN_FICHE = /^films\/([^/]+)\/film\.json$/;
const CHEMIN_TMDB = /^films\/([^/]+)\/tmdb\.json$/;
const CHEMIN_JAQUETTE = /^films\/([^/]+)\/(jaquette\.(?:jpe?g|png|webp))$/;

export const cheminFiche = (id) => `films/${id}/film.json`;
export const cheminDossier = (id) => `films/${id}`;
export const cheminTmdb = (id) => `films/${id}/tmdb.json`;
const reponseEnJson = (details) => JSON.stringify(details, null, 2) + "\n";

// Reçoit les changements de GitHub. Ne télécharge que les fiches dont l'empreinte a changé.
// Renvoie { change, erreurs } ; erreurs = fiches illisibles, ignorées.
export async function recevoir({ github, stockage, forcer = false }) {
  const commit = await github.dernierCommit();
  if (!commit) return { change: false, erreurs: [] };
  if (!forcer && commit === await stockage.lireMeta("dernierCommit")) return { change: false, erreurs: [] };

  const arbre = await github.arborescence(commit);
  const fiches = new Map();
  const jaquettes = new Map();
  const avecTmdb = new Set();
  for (const entree of arbre) {
    if (entree.type !== "blob") continue;
    const fiche = CHEMIN_FICHE.exec(entree.path);
    if (fiche) fiches.set(fiche[1], entree.sha);
    const jaquette = CHEMIN_JAQUETTE.exec(entree.path);
    if (jaquette) jaquettes.set(jaquette[1], { sha: entree.sha, nom: jaquette[2] });
    const reponseTmdb = CHEMIN_TMDB.exec(entree.path);
    if (reponseTmdb) avecTmdb.add(reponseTmdb[1]);
  }

  const locaux = new Map((await stockage.lireFilms()).map((e) => [e.id, e]));
  const erreurs = [];
  for (const [id, sha] of fiches) {
    const local = locaux.get(id);
    let film = local?.film;
    if (!local || local.sha !== sha) {
      try {
        film = { ...JSON.parse(await github.lireBlob(sha)), id };
      } catch (erreur) {
        if (erreur.name === "ErreurGitHub") throw erreur;
        erreurs.push(id);
        continue;
      }
    }
    const jaquette = film.jaquette ? jaquettes.get(id) : null;
    const jaquetteSha = jaquette && jaquette.nom === film.jaquette ? jaquette.sha : null;
    const aTmdb = avecTmdb.has(id);
    if (!local || local.sha !== sha || local.jaquetteSha !== jaquetteSha || Boolean(local.aTmdb) !== aTmdb) {
      await stockage.ecrireFilm({ id, film, sha, jaquetteSha, aTmdb });
    }
  }
  for (const id of locaux.keys()) if (!fiches.has(id)) await stockage.supprimerFilm(id);
  await stockage.ecrireMeta("dernierCommit", commit);
  return { change: true, erreurs };
}

// Ajoute un film : la fiche, la jaquette et la réponse complète de TMDB partent dans le même commit.
export async function ajouter({ github, stockage, film, jaquette = null, tmdb = null }) {
  const fichiers = [{ chemin: cheminFiche(film.id), contenu: ficheEnJson(film) }];
  if (tmdb) fichiers.push({ chemin: cheminTmdb(film.id), contenu: reponseEnJson(tmdb) });
  const cheminJaquette = jaquette && film.jaquette ? `${cheminDossier(film.id)}/${film.jaquette}` : null;
  if (cheminJaquette) fichiers.push({ chemin: cheminJaquette, contenu: jaquette });
  const { empreintes } = await github.ecrireFichiers(fichiers, `Ajout : ${film.titre}`);
  const jaquetteSha = cheminJaquette ? empreintes[cheminJaquette] : null;
  if (jaquetteSha) await stockage.ecrireJaquette(jaquetteSha, jaquette);
  const entree = { id: film.id, film, sha: empreintes[cheminFiche(film.id)], jaquetteSha, aTmdb: Boolean(tmdb) };
  await stockage.ecrireFilm(entree);
  return entree;
}

// Complète un film ajouté avant : enregistre la réponse complète de TMDB (tmdb.json) et ajoute à la fiche
// les champs qui lui manquent, sans toucher aux autres. Part de la version de GitHub de la fiche.
// completer(film) renvoie { film, ajoutes } (voir completerFiche dans films.js).
export async function completerDepuisTmdb({ github, stockage, id, details, completer }) {
  const local = await stockage.lireFilm(id);
  if (!local) throw new Error("Film introuvable sur le téléphone.");
  const distant = await github.lireFichier(cheminFiche(id));
  if (!distant) throw new Error("Ce film a été supprimé depuis un autre appareil.");
  const { film, ajoutes } = completer({ ...JSON.parse(distant.texte), id });
  const fichiers = [{ chemin: cheminTmdb(id), contenu: reponseEnJson(details) }];
  if (ajoutes.length) fichiers.push({ chemin: cheminFiche(id), contenu: ficheEnJson(film) });
  const { empreintes } = await github.ecrireFichiers(fichiers, `Fiche complétée : ${film.titre}`);
  const entree = { ...local, film, sha: empreintes[cheminFiche(id)] ?? distant.sha, aTmdb: true };
  await stockage.ecrireFilm(entree);
  return { entree, ajoutes };
}

// Modifie des champs d'un film (statut, critique…). Si la fiche a changé sur GitHub entre-temps
// (modifiée depuis le PC), on repart de la version de GitHub et on y applique les mêmes changements.
export async function modifier({ github, stockage, id, champs, message }) {
  const local = await stockage.lireFilm(id);
  if (!local) throw new Error("Film introuvable sur le téléphone.");
  let base = local.film;
  let sha = local.sha;
  for (let essai = 1; ; essai++) {
    const film = { ...base, ...champs };
    try {
      const resultat = await github.ecrireFichier(cheminFiche(id), ficheEnJson(film), sha, message);
      const entree = { ...local, film, sha: resultat.sha };
      await stockage.ecrireFilm(entree);
      return entree;
    } catch (erreur) {
      if (!erreur.estConflit || essai >= 2) throw erreur;
      const distant = await github.lireFichier(cheminFiche(id));
      if (!distant) throw new Error("Ce film a été supprimé depuis un autre appareil.");
      base = { ...JSON.parse(distant.texte), id };
      sha = distant.sha;
    }
  }
}

// Supprime un film : tout son dossier (fiche, jaquette, et tout autre fichier ajouté depuis le PC), en un seul commit.
export async function supprimer({ github, stockage, id }) {
  const local = await stockage.lireFilm(id);
  const dossier = `${cheminDossier(id)}/`;
  const commit = await github.dernierCommit();
  const fichiers = (commit ? await github.arborescence(commit) : [])
    .filter((entree) => entree.type === "blob" && entree.path.startsWith(dossier))
    .map((entree) => ({ chemin: entree.path, contenu: null }));
  if (fichiers.length) await github.ecrireFichiers(fichiers, `Suppression : ${local?.film.titre ?? id}`);
  await stockage.supprimerFilm(id);
}

// Remplace la jaquette d'un film (affiche TMDB ou photo du boîtier). Part de la version de GitHub de la fiche.
export async function changerJaquette({ github, stockage, id, octets }) {
  const local = await stockage.lireFilm(id);
  if (!local) throw new Error("Film introuvable sur le téléphone.");
  const distant = await github.lireFichier(cheminFiche(id));
  if (!distant) throw new Error("Ce film a été supprimé depuis un autre appareil.");
  const film = { ...JSON.parse(distant.texte), id };
  const nom = "jaquette.jpg";
  const cheminJaquette = `${cheminDossier(id)}/${nom}`;
  const fichiers = [{ chemin: cheminJaquette, contenu: octets }];
  const nouveau = { ...film, jaquette: nom };
  if (film.jaquette !== nom) fichiers.push({ chemin: cheminFiche(id), contenu: ficheEnJson(nouveau) });
  const { empreintes } = await github.ecrireFichiers(fichiers, `Jaquette : ${film.titre}`);
  const jaquetteSha = empreintes[cheminJaquette];
  await stockage.ecrireJaquette(jaquetteSha, octets);
  const entree = { ...local, film: nouveau, sha: empreintes[cheminFiche(id)] ?? distant.sha, jaquetteSha };
  await stockage.ecrireFilm(entree);
  return entree;
}
