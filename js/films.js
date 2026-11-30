// Nestflix – fonctions sur les fiches de films : identifiant, mise en forme, recherche, filtres, classement.
// Aucun accès au réseau ni à l'affichage ici : tout est testé dans tests/test-films.html.

export const STATUTS = [
  { valeur: "pas-vu", libelle: "Pas encore vu" },
  { valeur: "vu", libelle: "Vu" },
  { valeur: "a-revoir", libelle: "À revoir" },
  { valeur: "incontournable", libelle: "Incontournable" },
];

export const FORMATS = [
  { valeur: "dvd", libelle: "DVD" },
  { valeur: "bluray", libelle: "Blu-ray" },
  { valeur: "4k", libelle: "4K" },
];

export const CLASSEMENTS = [
  { valeur: "titre", libelle: "Titre" },
  { valeur: "duree", libelle: "Durée" },
  { valeur: "annee", libelle: "Année" },
  { valeur: "realisateur", libelle: "Réalisateur" },
  { valeur: "genre", libelle: "Genre" },
  { valeur: "saga", libelle: "Saga" },
  { valeur: "statut", libelle: "Statut" },
  { valeur: "ajout", libelle: "Ajout récent" },
];

// Durée maximale proposée par le curseur ; au-delà, toutes les durées sont acceptées.
export const DUREE_SANS_LIMITE = 185;

export const libelleStatut = (valeur) => STATUTS.find((s) => s.valeur === valeur)?.libelle ?? "Pas encore vu";
export const libelleFormat = (valeur) => FORMATS.find((f) => f.valeur === valeur)?.libelle ?? valeur;
export const lireStatut = (film) => (STATUTS.some((s) => s.valeur === film.statut) ? film.statut : "pas-vu");

export function sansAccents(texte) {
  return String(texte).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/œ/g, "oe").replace(/Œ/g, "OE")
    .replace(/æ/g, "ae").replace(/Æ/g, "AE");
}

const normaliser = (texte) => sansAccents(texte).toLowerCase();

// « Le Fabuleux Destin d'Amélie Poulain », 2001 → « le-fabuleux-destin-d-amelie-poulain-2001 ».
export function identifiant(titre, annee, existants = new Set()) {
  const base = [normaliser(titre), annee ?? ""].join(" ")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "film";
  if (!existants.has(base)) return base;
  for (let n = 2; ; n++) if (!existants.has(`${base}-${n}`)) return `${base}-${n}`;
}

// 80 → « 1 h 20 », 45 → « 45 min », 120 → « 2 h ».
export function formaterDuree(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) return "";
  const heures = Math.floor(minutes / 60);
  const reste = minutes % 60;
  if (!heures) return `${reste} min`;
  return reste ? `${heures} h ${String(reste).padStart(2, "0")}` : `${heures} h`;
}

export function dateDuJour(date = new Date()) {
  const deux = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${deux(date.getMonth() + 1)}-${deux(date.getDate())}`;
}

const texteOuNull = (valeur) => (typeof valeur === "string" && valeur.trim() ? valeur.trim() : null);

// Fiche à partir de la réponse TMDB « /movie/{id}?append_to_response=credits ».
// Tout ce qui vient de TMDB est recopié : la collection n'en dépend plus ensuite.
export function ficheDepuisTmdb(details, { formats = [], statut = "pas-vu", date = dateDuJour(), jaquette = null } = {}) {
  const titre = texteOuNull(details.title) ?? texteOuNull(details.original_title) ?? "Sans titre";
  const original = texteOuNull(details.original_title);
  const annee = /^\d{4}/.test(details.release_date ?? "") ? Number(details.release_date.slice(0, 4)) : null;
  const equipe = details.credits?.crew ?? [];
  const realisateurs = [...new Set(equipe.filter((p) => p.job === "Director").map((p) => p.name))];
  const acteurs = [...(details.credits?.cast ?? [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .slice(0, 8)
    .map((p) => ({ nom: p.name, role: texteOuNull(p.character) }));
  return {
    titre,
    titreOriginal: original && original !== titre ? original : null,
    annee,
    duree: details.runtime > 0 ? details.runtime : null,
    realisateurs,
    acteurs,
    genres: (details.genres ?? []).map((g) => g.name),
    saga: texteOuNull(details.belongs_to_collection?.name),
    synopsis: texteOuNull(details.overview),
    formats,
    statut,
    critique: "",
    dateAjout: date,
    tmdb: details.id ?? null,
    jaquette,
  };
}

// Affiches proposées pour la jaquette : françaises d'abord, puis sans texte, puis anglaises, puis les autres ;
// dans chaque langue, les mieux notées en premier. L'affiche par défaut de TMDB est ajoutée si elle manque.
export function affichesProposees(details) {
  const rang = (langue) => ({ fr: 0, null: 1, en: 2 }[String(langue)] ?? 3);
  const affiches = [...(details.images?.posters ?? [])]
    .sort((a, b) => rang(a.iso_639_1) - rang(b.iso_639_1) || (b.vote_average ?? 0) - (a.vote_average ?? 0))
    .map((a) => ({ chemin: a.file_path, langue: a.iso_639_1 ?? null }));
  if (details.poster_path && !affiches.some((a) => a.chemin === details.poster_path)) {
    affiches.unshift({ chemin: details.poster_path, langue: null });
  }
  return affiches;
}

// Texte dans lequel la recherche cherche : titres, réalisateurs, acteurs, genres, saga.
function texteCherchable(film) {
  return normaliser([
    film.titre, film.titreOriginal, film.saga, film.annee,
    ...(film.realisateurs ?? []), ...(film.acteurs ?? []).map((a) => a.nom), ...(film.genres ?? []),
  ].filter(Boolean).join(" "));
}

// Chaque mot tapé doit être le début d'un mot du film (« chal » trouve Timothée Chalamet).
export function correspond(film, recherche) {
  const mots = normaliser(recherche).split(/[^a-z0-9]+/).filter(Boolean);
  if (!mots.length) return true;
  const motsFilm = texteCherchable(film).split(/[^a-z0-9]+/);
  return mots.every((mot) => motsFilm.some((m) => m.startsWith(mot)));
}

// filtres : { texte, dureeMax, statuts: Set, formats: Set, genre }
// Un film sans durée connue est écarté dès qu'une durée maximale est choisie.
export function filtrer(films, { texte = "", dureeMax = null, statuts = new Set(), formats = new Set(), genre = null } = {}) {
  return films.filter((film) =>
    correspond(film, texte)
    && (!dureeMax || dureeMax >= DUREE_SANS_LIMITE || (film.duree && film.duree <= dureeMax))
    && (!statuts.size || statuts.has(lireStatut(film)))
    && (!formats.size || (film.formats ?? []).some((f) => formats.has(f)))
    && (!genre || (film.genres ?? []).includes(genre)));
}

const comparerTitres = (a, b) => a.titre.localeCompare(b.titre, "fr", { sensitivity: "base", numeric: true });

// Range les films en sections : [{ titre, films }]. Un seul groupe sans titre pour les tris simples.
// Par réalisateur ou par genre, un film peut apparaître dans plusieurs sections.
export function classer(films, critere = "titre") {
  const parTitre = [...films].sort(comparerTitres);
  const tri = (cle, sens = 1, sansValeurALaFin = true) => [...parTitre].sort((a, b) => {
    const va = cle(a);
    const vb = cle(b);
    if (va == null || vb == null) return va == null && vb == null ? 0 : (va == null ? 1 : -1) * (sansValeurALaFin ? 1 : -1);
    return va === vb ? 0 : (va < vb ? -1 : 1) * sens;
  });
  switch (critere) {
    case "duree": return [{ titre: null, films: tri((f) => f.duree ?? null) }];
    case "annee": return [{ titre: null, films: tri((f) => f.annee ?? null, -1) }];
    case "ajout": return [{ titre: null, films: tri((f) => f.dateAjout ?? null, -1) }];
    case "realisateur": return grouper(parTitre, (f) => f.realisateurs, "Réalisateur inconnu");
    case "genre": return grouper(parTitre, (f) => f.genres, "Sans genre");
    case "saga": return grouper(parTitre, (f) => (f.saga ? [f.saga] : []), "Hors saga",
      (a, b) => (a.annee ?? 9999) - (b.annee ?? 9999) || comparerTitres(a, b));
    case "statut": {
      const sections = [...STATUTS].reverse().map((s) => ({
        titre: s.libelle, films: parTitre.filter((f) => lireStatut(f) === s.valeur),
      }));
      return sections.filter((s) => s.films.length);
    }
    default: return [{ titre: null, films: parTitre }];
  }
}

function grouper(films, cles, titreSansCle, trierFilms = null) {
  const groupes = new Map();
  const sans = [];
  for (const film of films) {
    const valeurs = (cles(film) ?? []).filter(Boolean);
    if (!valeurs.length) sans.push(film);
    for (const valeur of valeurs) {
      if (!groupes.has(valeur)) groupes.set(valeur, []);
      groupes.get(valeur).push(film);
    }
  }
  const sections = [...groupes]
    .sort(([a], [b]) => a.localeCompare(b, "fr", { sensitivity: "base" }))
    .map(([titre, liste]) => ({ titre, films: trierFilms ? [...liste].sort(trierFilms) : liste }));
  if (sans.length) sections.push({ titre: titreSansCle, films: sans });
  return sections;
}

// Tous les genres présents dans la collection, par ordre alphabétique.
export function genresPresents(films) {
  return [...new Set(films.flatMap((f) => f.genres ?? []))].sort((a, b) => a.localeCompare(b, "fr"));
}

// Fiche saisie à la main : nettoie les champs du formulaire.
export function ficheManuelle(champs, { date = dateDuJour() } = {}) {
  const liste = (texte) => String(texte ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  const nombre = (texte) => {
    const n = Number.parseInt(String(texte ?? "").trim(), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const acteurs = String(champs.acteurs ?? "").split("\n").map((ligne) => ligne.trim()).filter(Boolean).slice(0, 8)
    .map((ligne) => {
      // « Timothée Chalamet (Paul Atreides) » : le rôle, facultatif, est entre parenthèses.
      const [, nom, role] = /^(.*?)\s*(?:\((.*)\))?$/.exec(ligne);
      return { nom: nom.trim() || ligne, role: texteOuNull(role) };
    });
  return {
    titre: texteOuNull(champs.titre) ?? "Sans titre",
    titreOriginal: texteOuNull(champs.titreOriginal),
    annee: nombre(champs.annee),
    duree: nombre(champs.duree),
    realisateurs: liste(champs.realisateurs),
    acteurs,
    genres: liste(champs.genres),
    saga: texteOuNull(champs.saga),
    synopsis: texteOuNull(champs.synopsis),
    formats: champs.formats ?? [],
    statut: champs.statut ?? "pas-vu",
    critique: "",
    dateAjout: date,
    tmdb: null,
    jaquette: null,
  };
}

// Ordre des champs dans film.json, pour des fichiers toujours rangés de la même façon.
const ORDRE_CHAMPS = ["id", "titre", "titreOriginal", "annee", "duree", "realisateurs", "acteurs", "genres", "saga",
  "synopsis", "formats", "statut", "critique", "dateAjout", "tmdb", "jaquette"];

export function ficheEnJson(film) {
  const rangee = {};
  for (const cle of ORDRE_CHAMPS) rangee[cle] = film[cle] ?? (["realisateurs", "acteurs", "genres", "formats"].includes(cle) ? [] : cle === "critique" ? "" : null);
  for (const [cle, valeur] of Object.entries(film)) if (!(cle in rangee)) rangee[cle] = valeur;
  return JSON.stringify(rangee, null, 2) + "\n";
}
