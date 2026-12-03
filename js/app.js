// Nestflix – interface de l'application : navigation entre les écrans et affichage.
// Règle de sécurité : aucune donnée de film n'est insérée comme du HTML. Tous les éléments sont
// construits avec el(), qui ne crée que des nœuds texte.

import {
  CLASSEMENTS, CLASSEMENT_PAR_DEFAUT, DUREE_MIN_SANS_LIMITE, DUREE_SANS_LIMITE, FORMATS, LARGEUR_CONSEILLEE, STATUTS, afficheParDefaut, affichesProposees, choisirResultat, classer,
  completerFiche, dateDuJour, lireLigneImport,
  ficheDepuisTmdb, ficheManuelle, filmsDuNom, filtrer, nomSaga, formaterDuree, genresPresents, identifiant, libelleClassification,
  libelleFormat, libelleStatut, lireStatut, pastilleClassification, sagasAPlusieursFilms, agesPresents, libelleNiveauAge, niveauAge,
  memeTitre,
} from "./films.js";
import { ErreurGitHub, creerClientGitHub } from "./github.js";
import { ouvrirStockage } from "./stockage.js";
import { RACINE, chaineNavigation, normaliserAdresse } from "./navigation.js";
import { ajouter, changerJaquette, completerDepuisTmdb, modifier, recevoir, supprimer } from "./synchro.js";
import { creerClientTmdb, telechargerAffiche, urlImage } from "./tmdb.js";

const VERSION = "0.4.39";
const DEPOT_PAR_DEFAUT = { proprietaire: "Alex-Leclercq", nom: "Nestflix-Films" };

// ---------------------------------------------------------------------------
// Construction des éléments
// ---------------------------------------------------------------------------

function el(balise, attributs = {}, ...enfants) {
  const noeud = document.createElement(balise);
  for (const [cle, valeur] of Object.entries(attributs ?? {})) {
    if (valeur == null || valeur === false) continue;
    if (cle === "classe") noeud.className = valeur;
    else if (cle.startsWith("on") && typeof valeur === "function") noeud.addEventListener(cle.slice(2), valeur);
    else if (cle === "valeur") noeud.value = valeur;
    else noeud.setAttribute(cle, valeur === true ? "" : String(valeur));
  }
  for (const enfant of enfants.flat(Infinity)) {
    if (enfant == null || enfant === false) continue;
    noeud.append(enfant instanceof Node ? enfant : document.createTextNode(String(enfant)));
  }
  return noeud;
}

// Ajoute des enfants à un élément existant, en ignorant les absents (null, false) : sinon
// append() les afficherait en toutes lettres (« null »).
function ajouterA(parent, ...enfants) {
  parent.append(...enfants.flat(Infinity).filter((enfant) => enfant != null && enfant !== false));
}

const NS = "http://www.w3.org/2000/svg";
const ICONES = {
  collection: "M3 5h18v14H3z M7 5v14 M17 5v14 M3 9.5h4 M3 14.5h4 M17 9.5h4 M17 14.5h4",
  plus: "M12 5v14 M5 12h14",
  etoile: "m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3l-5.5 2.9 1-6.2L3 9.6l6.2-.9z",
  reglages: "M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6z M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  retour: "M15 18l-6-6 6-6",
  recherche: "M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14z M20 20l-4-4",
  filtres: "M4 6h16 M7 12h10 M10 18h4",
  hasard: "M16 3h5v5 M4 20 21 3 M21 16v5h-5 M15 15l6 6 M4 4l5 5",
  horloge: "M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18z M12 7v5l3 2",
  coche: "M5 12.5l4.5 4.5L19 7.5",
  revoir: "M4 12a8 8 0 1 0 2.3-5.7 M4 4v4.5h4.5",
  poubelle: "M4 7h16 M10 11v6 M14 11v6 M6 7l1 13h10l1-13 M9 7V4h6v3",
  croix: "M6 6l12 12 M18 6 6 18",
  photo: "M4 8h3l2-3h6l2 3h3v11H4z M12 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7z",
};

function icone(nom, classe = "icone") {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", classe);
  const chemin = document.createElementNS(NS, "path");
  chemin.setAttribute("d", ICONES[nom]);
  svg.append(chemin);
  return svg;
}

const lienFilm = (id) => `#/film/${encodeURIComponent(id)}`;

// ---------------------------------------------------------------------------
// État de l'application
// ---------------------------------------------------------------------------

const etat = {
  stockage: null,
  entrees: [], // [{ id, film, sha, jaquetteSha }]
  github: null,
  tmdb: null,
  filtres: {
    texte: "", dureeMin: DUREE_MIN_SANS_LIMITE, dureeMax: DUREE_SANS_LIMITE, ages: new Set(), statuts: new Set(), formats: new Set(),
    genre: null,
  },
  classement: CLASSEMENT_PAR_DEFAUT,
  filtresOuverts: false,
  defilement: new Map(),
  // Section ouverte (Réalisateur, Genre, Saga, Statut…) : une seule à la fois, comme les catégories
  // de CuiCui Cooking. Toutes repliées au départ et à chaque changement de classement ; gardée par
  // liste tant que l'application est ouverte (aller voir une fiche puis revenir la retrouve ouverte).
  sectionsOuvertes: new Map(), // liste → titre de la section ouverte
  // Pendant une recherche texte, tout est déplié au départ pour voir les résultats ; les sections
  // repliées pendant cette recherche sont oubliées quand le texte change.
  plisRecherche: { texte: "", titres: new Set() },
  synchroEnCours: null,
  erreurSynchro: null,
  derniereSynchro: null,
  // Résultats de la dernière recherche TMDB, pour les retrouver au retour.
  recherche: { texte: "", resultats: [] },
};

const vue = () => document.getElementById("vue");

async function chargerReglages() {
  const jeton = await etat.stockage.lireMeta("jetonGitHub");
  const depot = (await etat.stockage.lireMeta("depot")) ?? DEPOT_PAR_DEFAUT;
  const cle = await etat.stockage.lireMeta("cleTmdb");
  etat.github = jeton ? creerClientGitHub({ proprietaire: depot.proprietaire, depot: depot.nom, jeton }) : null;
  etat.tmdb = cle ? creerClientTmdb({ cle }) : null;
}

async function rechargerFilms() {
  etat.entrees = await etat.stockage.lireFilms();
}

const filmsSeuls = () => etat.entrees.map((e) => e.film);
const entreeDe = (id) => etat.entrees.find((e) => e.id === id);

// ---------------------------------------------------------------------------
// Messages et état de la synchronisation
// ---------------------------------------------------------------------------

let minuteurMessage = null;
function annoncer(texte, { erreur = false } = {}) {
  let toast = document.getElementById("toast");
  if (!toast) {
    toast = el("div", { id: "toast", classe: "toast", role: "status", "aria-live": "polite" });
    document.body.append(toast);
  }
  toast.textContent = texte;
  toast.classList.toggle("toast--erreur", erreur);
  toast.classList.add("toast--visible");
  clearTimeout(minuteurMessage);
  minuteurMessage = setTimeout(() => toast.classList.remove("toast--visible"), erreur ? 5000 : 2800);
}

function messageErreur(erreur) {
  if (erreur?.statut === 0 || !navigator.onLine) return "Pas de connexion : réessaie quand le téléphone est en ligne.";
  return erreur?.message ?? "Une erreur est survenue.";
}

function majBadges() {
  const badge = document.getElementById("etat-synchro");
  badge.hidden = !etat.erreurSynchro;
  badge.textContent = etat.erreurSynchro ? "Synchro en erreur" : "";
  document.getElementById("etat-connexion").hidden = navigator.onLine;
}

async function synchroniser({ forcer = false, silencieux = true } = {}) {
  if (!etat.github || !navigator.onLine) return;
  if (etat.synchroEnCours) return etat.synchroEnCours;
  etat.synchroEnCours = (async () => {
    try {
      const { change, erreurs } = await recevoir({ github: etat.github, stockage: etat.stockage, forcer });
      etat.erreurSynchro = null;
      etat.derniereSynchro = new Date();
      if (change) {
        await rechargerFilms();
        rafraichirSiListe();
      }
      if (erreurs.length) annoncer(`Fiches illisibles ignorées : ${erreurs.join(", ")}`, { erreur: true });
      else if (!silencieux) annoncer(change ? "Collection à jour." : "Rien de nouveau.");
      chargerJaquettesManquantes();
    } catch (erreur) {
      etat.erreurSynchro = messageErreur(erreur);
      if (!silencieux) annoncer(etat.erreurSynchro, { erreur: true });
    } finally {
      etat.synchroEnCours = null;
      majBadges();
    }
  })();
  return etat.synchroEnCours;
}

// ---------------------------------------------------------------------------
// Jaquettes : gardées sur le téléphone, téléchargées depuis GitHub au besoin (trois à la fois)
// ---------------------------------------------------------------------------

const urlsJaquettes = new Map(); // sha → URL locale (blob:)
const enTelechargement = new Map(); // sha → promesse
let telechargementsActifs = 0;
const fileTelechargements = [];

function typeImage(nom) {
  if (/\.png$/i.test(nom ?? "")) return "image/png";
  if (/\.webp$/i.test(nom ?? "")) return "image/webp";
  return "image/jpeg";
}

function limiter(action) {
  return new Promise((resoudre, rejeter) => {
    const lancer = async () => {
      telechargementsActifs++;
      try { resoudre(await action()); } catch (e) { rejeter(e); } finally {
        telechargementsActifs--;
        fileTelechargements.shift()?.();
      }
    };
    if (telechargementsActifs < 3) lancer(); else fileTelechargements.push(lancer);
  });
}

async function urlJaquette(entree) {
  const sha = entree.jaquetteSha;
  if (!sha) return null;
  if (urlsJaquettes.has(sha)) return urlsJaquettes.get(sha);
  if (!enTelechargement.has(sha)) {
    enTelechargement.set(sha, (async () => {
      let octets = await etat.stockage.lireJaquette(sha);
      if (!octets && etat.github && navigator.onLine) {
        octets = await limiter(() => etat.github.lireBlobBinaire(sha));
        await etat.stockage.ecrireJaquette(sha, octets);
      }
      if (!octets) return null;
      // La lecture groupée du démarrage a pu la préparer entre-temps.
      if (urlsJaquettes.has(sha)) return urlsJaquettes.get(sha);
      const url = URL.createObjectURL(new Blob([octets], { type: typeImage(entree.film.jaquette) }));
      urlsJaquettes.set(sha, url);
      return url;
    })().finally(() => enTelechargement.delete(sha)));
  }
  return enTelechargement.get(sha).catch(() => null);
}

// Au démarrage : toutes les jaquettes déjà sur le téléphone sont lues d'un coup, avant d'afficher
// la liste, pour que les cartes montrent directement leur image. On n'attend pas plus de delaiMax
// millisecondes : au-delà, la liste s'affiche et les images arrivent dès que la lecture se termine.
async function prechargerJaquettes(delaiMax = 400) {
  const lecture = etat.stockage.lireToutesJaquettes().then((octetsParSha) => {
    for (const entree of etat.entrees) {
      const sha = entree.jaquetteSha;
      const octets = sha ? octetsParSha.get(sha) : null;
      if (!octets || urlsJaquettes.has(sha)) continue;
      urlsJaquettes.set(sha, URL.createObjectURL(new Blob([octets], { type: typeImage(entree.film.jaquette) })));
    }
  }).catch(() => {});
  await Promise.race([lecture, new Promise((resoudre) => setTimeout(resoudre, delaiMax))]);
}

function chargerJaquettesManquantes() {
  for (const entree of etat.entrees) urlJaquette(entree);
}

// Jaquette d'un film : un cadre avec le titre, remplacé par l'image dès qu'elle est prête.
function jaquette(entree, classe = "jaquette") {
  const cadre = el("div", { classe: `${classe} jaquette--vide` },
    el("span", { classe: "jaquette__titre" }, entree.film.titre));
  const url = urlsJaquettes.get(entree.jaquetteSha);
  // enRetard : l'image n'était pas prête à l'affichage de la carte ; elle apparaît en fondu.
  const poser = (adresse, enRetard) => {
    if (!adresse) return;
    const image = el("img", { src: adresse, alt: "", decoding: "async", classe: enRetard ? "apparition" : null });
    cadre.replaceChildren(image);
    cadre.classList.remove("jaquette--vide");
  };
  if (url) poser(url, false);
  else if (entree.jaquetteSha) urlJaquette(entree).then((adresse) => poser(adresse, true));
  return cadre;
}

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

let routeAffichee = null;
// Doigt posé sur l'écran : on ne replace pas la page pendant que la personne fait défiler.
let toucheEnCours = false;
window.addEventListener("touchstart", () => { toucheEnCours = true; }, { passive: true });
window.addEventListener("touchend", () => { toucheEnCours = false; }, { passive: true });
window.addEventListener("touchcancel", () => { toucheEnCours = false; }, { passive: true });

// Historique de l'application : les adresses des écrans, de la collection (pile[0]) à l'écran affiché.
// Chaque entrée de l'historique du navigateur porte son niveau dans la pile (history.state.niveau).
let pile = [RACINE];
let attenteRetour = null;
// Dernier history.state connu : au retour, permet de savoir quelle étape de liste (recherche,
// classement) l'entrée quittée portait.
let etatHistorique = null;

// Recule de n écrans dans l'historique du navigateur et attend qu'il ait fini.
function reculer(n) {
  return new Promise((resoudre) => {
    attenteRetour = resoudre;
    history.go(-n);
  });
}

// Entrée « liste descendue » laissée juste devant nous par un retour (l'état d'où on l'a quittée),
// ou null. Quand la liste redescend depuis ce même état, on y revient (history.forward) au lieu
// d'en ajouter une nouvelle : les navigateurs sautent au retour une entrée ajoutée sans que la page
// ait été touchée entre-temps (faire défiler ne compte pas), et l'application se fermait.
// L'écran compte autant que l'état : une entrée des incontournables ne doit jamais resservir à la
// collection (elle y ramenait les incontournables).
let defilementEnAvant = null;
const empreinte = () => JSON.stringify([normaliserAdresse(location.hash), history.state]);
function retenirEnAvant(quittee) {
  defilementEnAvant = quittee?.derniere === "defilement" ? empreinte() : null;
}

// Ajoute une entrée à l'historique (toute entrée en avant disparaît alors).
function empiler(etatEntree, adresse) {
  defilementEnAvant = null;
  if (adresse === undefined) history.pushState(etatEntree, "");
  else history.pushState(etatEntree, "", adresse);
}

// Revient sur l'entrée « liste descendue » restée en avant ; vrai si c'est fait.
let avanceEnCours = false;
async function avancer() {
  const attendu = defilementEnAvant;
  defilementEnAvant = null;
  if (!attendu || empreinte() !== attendu) return false;
  const adresse = normaliserAdresse(location.hash);
  avanceEnCours = true; // l'adresse peut changer un instant : hashchange doit l'ignorer
  const bouge = await new Promise((resoudre) => {
    attenteRetour = () => resoudre(true);
    history.forward();
    // Rien en avant finalement : on n'attend pas indéfiniment.
    setTimeout(() => { if (attenteRetour) { attenteRetour = null; resoudre(false); } }, 500);
  });
  etatHistorique = history.state;
  const reussi = normaliserAdresse(location.hash) === adresse && history.state?.derniere === "defilement";
  // Pas l'entrée attendue : on revient là où on était, et une nouvelle entrée sera ajoutée.
  if (!reussi && bouge) await reculer(1);
  etatHistorique = history.state;
  setTimeout(() => { avanceEnCours = false; }, 0);
  return reussi;
}

// Va à un écran : l'historique est remis en forme pour que le retour suive toujours le même chemin
// (fiche → liste → fermeture), quels que soient les écrans visités entre-temps.
async function naviguer(cible) {
  const chaine = chaineNavigation(pile, cible);
  let commun = 0;
  while (commun < pile.length && commun < chaine.length && pile[commun] === chaine[commun]) commun++;
  if (commun === 0) {
    // Autre onglet de départ (collection ↔ incontournables) : on redescend à la toute première
    // entrée de l'application, qui prend la nouvelle adresse ; le retour depuis lui la fermera.
    if (pile.length > 1) await reculer(pile.length - 1);
    while (history.state?.derniere) await reculer(1);
    history.replaceState({ niveau: 0 }, "", chaine[0]);
    defilementEnAvant = null; // l'entrée en avant était celle de l'autre onglet
    pile = [chaine[0]];
    commun = 1;
  } else if (commun < pile.length) {
    await reculer(pile.length - commun);
    pile = pile.slice(0, commun);
  }
  for (let niveau = commun; niveau < chaine.length; niveau++) {
    empiler({ niveau }, chaine[niveau]);
    pile.push(chaine[niveau]);
  }
  await afficher();
}

// Retour du téléphone (ou du navigateur).
window.addEventListener("popstate", (evenement) => {
  const quittee = etatHistorique ?? {};
  etatHistorique = evenement.state;
  if (attenteRetour) {
    const resoudre = attenteRetour;
    attenteRetour = null;
    resoudre();
    return;
  }
  // Retour depuis une liste descendue : son entrée reste en avant, prête à resservir.
  retenirEnAvant(quittee);
  const adresse = normaliserAdresse(location.hash);
  const niveau = evenement.state?.niveau;
  if (niveau == null) {
    // Entrée d'avant l'application : on repart de la collection.
    history.replaceState({ niveau: 0 }, "", RACINE);
    pile = [RACINE];
  } else {
    pile = pile.slice(0, niveau + 1);
    while (pile.length < niveau + 1) pile.push(adresse);
    pile[niveau] = adresse;
  }
  // Retour depuis une étape de liste (voir ETAPES_LISTE) : l'étape est défaite (recherche effacée,
  // classement Titre, plus de limite de durée, panneau des filtres refermé) et on reste sur l'écran.
  // Le retour suivant défait l'étape d'avant, puis reprend son chemin habituel.
  if (adresse === routeAffichee && ["collection", "incontournables"].includes(routeActuelle().nom)) {
    const defaites = Object.entries(ETAPES_LISTE)
      .filter(([nom, etape]) => quittee[nom] && !evenement.state?.[nom] && etape.active());
    for (const [, etape] of defaites) etape.defaire();
    // Étapes défaites à la main entre-temps : leurs entrées n'ont plus rien à défaire, on les retire
    // pour que le prochain retour ne tombe pas dans le vide.
    nettoyerEtapes();
    // Liste descendue : elle remonte tout en haut, en douceur, sans être redessinée.
    if (defaites.length && defaites.every(([nom]) => nom === "defilement")) return;
    if (defaites.length) {
      // Fermer le panneau des filtres garde la liste à sa place ; le reste la réaffiche en haut.
      const position = defaites.every(([nom]) => nom === "filtres") ? window.scrollY : 0;
      etat.defilement.set(adresse, position);
      routeAffichee = null;
      afficher();
      return;
    }
  }
  // Fermeture de la visionneuse : même écran, rien à redessiner.
  if (evenement.state?.visionneuse || normaliserAdresse(location.hash) === routeAffichee) return;
  afficher({ retour: true });
});

const dureeLimitee = (f) => f.dureeMin > DUREE_MIN_SANS_LIMITE || f.dureeMax < DUREE_SANS_LIMITE;

// Étapes de liste (collection, incontournables) : chacune, une fois en cours, a sa propre entrée dans
// l'historique (même adresse, marquée de son nom) ; le retour la défait au lieu de quitter l'écran
// (ou de fermer l'application). Les entrées s'empilent dans l'ordre où on les a faites, et chaque
// retour défait la dernière.
const ETAPES_LISTE = {
  // Recherche en cours : le texte est effacé.
  recherche: {
    active: () => Boolean(etat.filtres.texte.trim()),
    defaire: () => { etat.filtres.texte = ""; },
  },
  // Classement autre que Titre : retour au classement par titre.
  classement: {
    active: () => etat.classement !== CLASSEMENT_PAR_DEFAUT,
    defaire: () => { etat.classement = CLASSEMENT_PAR_DEFAUT; },
  },
  // Durée limitée par le curseur (minimum, maximum ou les deux) : plus de limite.
  duree: {
    active: () => dureeLimitee(etat.filtres),
    defaire: () => { etat.filtres.dureeMin = DUREE_MIN_SANS_LIMITE; etat.filtres.dureeMax = DUREE_SANS_LIMITE; },
  },
  // Panneau des filtres ouvert : il se referme (les filtres cochés restent actifs).
  filtres: {
    active: () => etat.filtresOuverts,
    defaire: () => { etat.filtresOuverts = false; },
  },
  // Liste descendue : elle remonte tout en haut.
  defilement: {
    active: () => listeDescendue(),
    defaire: () => window.scrollTo({ top: 0, behavior: "smooth" }),
  },
};

// Une liste (collection, incontournables) est descendue au-delà de ce seuil, en pixels.
const SEUIL_DEFILEMENT = 40;
// Une liste (collection, incontournables) est à l'écran : les étapes de liste ne valent que là.
const surUneListe = () => normaliserAdresse(location.hash) === routeAffichee
  && ["collection", "incontournables"].includes(routeActuelle().nom);
const listeDescendue = () => window.scrollY > SEUIL_DEFILEMENT && surUneListe();
// Suivi du défilement : une entrée d'historique dès que la liste descend, retirée quand elle revient
// tout en haut ; seuls ces passages comptent, pas chaque pixel.
// Une descente faite au doigt est notée quand le doigt se lève : les navigateurs ignorent au retour
// une entrée ajoutée sans que la page ait été touchée, et le lever du doigt peut compter comme un
// toucher, pas le défilement lui-même (sans cela, ouvrir l'application, descendre puis faire retour
// la fermait au lieu de remonter la liste).
let descendue = false;
window.addEventListener("scroll", () => {
  if (listeDescendue() === descendue) return;
  if (!descendue && toucheEnCours) return; // notée au lever du doigt
  descendue = !descendue;
  suivreEtapes();
}, { passive: true });
window.addEventListener("touchend", () => {
  if (descendue || !listeDescendue()) return;
  descendue = true;
  const courant = history.state ?? {};
  // Ajout immédiat, pendant le geste ; sinon (suivi occupé, entrée en avant à reprendre) par le suivi.
  if (suivisEnAttente || courant.defilement || defilementEnAvant === empreinte()) {
    suivreEtapes();
    return;
  }
  empiler({ ...courant, defilement: true, derniere: "defilement" });
  etatHistorique = history.state;
}, { passive: true });

// Retire les entrées du dessus dont l'étape n'est plus en cours, et efface la marque des autres.
async function nettoyerEtapes() {
  while (history.state?.derniere && !ETAPES_LISTE[history.state.derniere]?.active()) {
    const quittee = history.state;
    await reculer(1);
    retenirEnAvant(quittee);
  }
  const courant = history.state ?? {};
  const inactives = Object.keys(ETAPES_LISTE).filter((nom) => courant[nom] && !ETAPES_LISTE[nom].active());
  if (inactives.length) history.replaceState({ ...courant, ...Object.fromEntries(inactives.map((nom) => [nom, false])) }, "");
  etatHistorique = history.state;
}

// À appeler après chaque changement d'une étape sur une liste : retire les entrées des étapes défaites
// à la main (champ vidé, Titre rechoisi, curseur ramené au bout, panneau refermé), puis ajoute une
// entrée pour chaque étape qui vient de commencer.
let suiviEnCours = Promise.resolve();
let suivisEnAttente = 0;
function suivreEtapes() {
  suivisEnAttente++;
  suiviEnCours = suiviEnCours.then(async () => {
    // Ailleurs (fiche…), rien à suivre : le classement en cours, par exemple, ne doit pas ajouter
    // son entrée au-dessus de la fiche (il fallait alors deux retours pour en sortir).
    if (!surUneListe()) return;
    await nettoyerEtapes();
    for (const [nom, etape] of Object.entries(ETAPES_LISTE)) {
      const courant = history.state ?? {};
      if (!etape.active() || courant[nom]) continue;
      if (nom === "defilement" && await avancer()) continue;
      empiler({ ...courant, [nom]: true, derniere: nom });
    }
    etatHistorique = history.state;
  }).finally(() => { suivisEnAttente--; });
  return suiviEnCours;
}

// Adresse changée à la main : nouvel écran au-dessus de la pile.
window.addEventListener("hashchange", () => {
  const adresse = normaliserAdresse(location.hash);
  if (attenteRetour || avanceEnCours || adresse === pile[pile.length - 1]) return;
  history.replaceState({ niveau: pile.length }, "", adresse);
  pile.push(adresse);
  afficher();
});

// Les liens internes (« #/… ») passent par naviguer().
document.addEventListener("click", (evenement) => {
  const lien = evenement.target.closest?.('a[href^="#/"]');
  if (!lien || evenement.defaultPrevented || evenement.button !== 0
    || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey || evenement.altKey) return;
  evenement.preventDefault();
  const route = lien.closest(".navigation") ? lien.dataset.route : null;
  if (route === "collection" || route === "incontournables") allerALaListe(lien.getAttribute("href"), route);
  else naviguer(lien.getAttribute("href"));
});

// Collection ou Incontournables touchés dans la barre du bas : la liste repart classée par titre,
// sections repliées, tout en haut. Les entrées d'historique des étapes ainsi défaites sont retirées
// avant de partir, pour que le retour ne tombe pas dans le vide.
async function allerALaListe(adresse, liste) {
  etat.classement = CLASSEMENT_PAR_DEFAUT;
  etat.sectionsOuvertes.delete(liste);
  etat.defilement.set(normaliserAdresse(adresse), 0);
  if (["collection", "incontournables"].includes(routeActuelle().nom)) {
    window.scrollTo(0, 0);
    await suivreEtapes();
  }
  routeAffichee = null; // même écran : il est redessiné
  await naviguer(adresse);
  await suivreEtapes();
}

// Au démarrage : la collection est toujours la première entrée ; une adresse profonde (fiche…) est
// reconstruite par-dessus, pour que le retour mène à la liste.
function initialiserHistorique() {
  const [premiere, ...suite] = chaineNavigation([RACINE], normaliserAdresse(location.hash));
  history.replaceState({ niveau: 0 }, "", premiere);
  pile = [premiere];
  for (const adresse of suite) {
    empiler({ niveau: pile.length }, adresse);
    pile.push(adresse);
  }
}

function routeActuelle() {
  const morceaux = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  return { nom: morceaux[0] || "collection", parametre: morceaux[1] ?? null };
}

// retour : l'écran est réaffiché par le bouton retour (et non ouvert de nouveau).
async function afficher({ retour = false } = {}) {
  etatHistorique = history.state;
  if (routeAffichee) etat.defilement.set(routeAffichee, window.scrollY);
  const route = routeActuelle();
  routeAffichee = normaliserAdresse(location.hash);
  document.querySelectorAll(".navigation a").forEach((lien) => {
    const actif = lien.dataset.route === route.nom || (route.nom === "collection" && lien.dataset.route === "collection");
    if (actif) lien.setAttribute("aria-current", "page"); else lien.removeAttribute("aria-current");
  });
  const pleinEcran = ["film", "jaquette", "nom"].includes(route.nom);
  document.body.classList.toggle("plein-ecran", pleinEcran);

  const contenu = vue();
  contenu.replaceChildren();
  switch (route.nom) {
    case "film": contenu.append(ecranFilm(route.parametre)); break;
    case "ajouter":
      contenu.append(route.parametre ? ecranAjoutTmdb(route.parametre) : ecranRecherche());
      break;
    case "saisie": contenu.append(ecranSaisieManuelle()); break;
    case "import": contenu.append(ecranImport()); break;
    case "jaquette": contenu.append(ecranJaquette(route.parametre)); break;
    case "reglages": contenu.append(ecranReglages()); break;
    case "incontournables": contenu.append(ecranCollection({ incontournables: true })); break;
    case "nom": contenu.append(ecranNom(route.parametre)); break;
    default: contenu.append(ecranCollection());
  }
  // Les listes (collection, incontournables) reviennent là où on les avait laissées ;
  // la fiche d'un film aussi, mais seulement au retour (depuis la page d'un acteur, d'une saga…) :
  // ouverte de nouveau, elle part du haut, comme tous les autres écrans.
  const liste = ["collection", "incontournables", "nom"].includes(route.nom);
  const retourSurFiche = retour && route.nom === "film";
  const position = liste || retourSurFiche ? etat.defilement.get(routeAffichee) ?? 0 : 0;
  placerLaPage(position);
}

// Place la page tout de suite, puis encore juste après l'affichage (images, clavier qui se ferme…) :
// sur certains téléphones, le navigateur redéplace la page une fraction de seconde après.
function placerLaPage(position) {
  document.activeElement?.blur?.();
  window.scrollTo(0, position);
  requestAnimationFrame(() => window.scrollTo(0, position));
  for (const delai of [60, 200, 450]) {
    setTimeout(() => { if (Math.abs(window.scrollY - position) > 2 && !toucheEnCours) window.scrollTo(0, position); }, delai);
  }
}

function rafraichirSiListe() {
  const { nom } = routeActuelle();
  if (["collection", "incontournables", "film", "nom"].includes(nom)) {
    const position = window.scrollY;
    routeAffichee = null;
    afficher().then(() => requestAnimationFrame(() => window.scrollTo(0, position)));
  }
}

// Retour à l'écran précédent de l'application (une fiche revient à sa liste), ou à la collection.
function revenir() {
  if (pile.length > 1) history.back();
  else naviguer(RACINE);
}

// ---------------------------------------------------------------------------
// Écran : la collection (et les incontournables)
// ---------------------------------------------------------------------------

function ecranCollection({ incontournables = false } = {}) {
  const page = el("section", { classe: "page" });
  const f = etat.filtres;

  if (!etat.github) {
    ajouterA(page, el("div", { classe: "carte-info" },
      el("h2", {}, "Bienvenue dans Nestflix"),
      el("p", {}, "Pour afficher ta collection, connecte l'application à ton dépôt de films GitHub."),
      el("a", { classe: "bouton bouton--principal", href: "#/reglages" }, "Ouvrir les réglages")));
  }

  // Barre de recherche et de filtres, figée en haut pendant le défilement.
  const champ = el("input", {
    type: "search", classe: "recherche__champ", placeholder: "Titre, réalisateur, acteur, genre…",
    "aria-label": "Rechercher un film", valeur: f.texte, enterkeyhint: "search",
  });
  // Curseur de durée à deux poignées : la gauche monte la durée minimale, la droite baisse la durée
  // maximale. Deux curseurs superposés sur le même rail ; seules leurs poignées captent le doigt.
  const libelleDuree = el("span", { classe: "duree__valeur" });
  const ECART_MIN = 10; // minutes au moins entre les deux poignées
  const curseurDuree = (valeur, libelle) => el("input", {
    type: "range", classe: "duree__curseur", min: DUREE_MIN_SANS_LIMITE, max: DUREE_SANS_LIMITE, step: 5,
    valeur: String(valeur), "aria-label": libelle,
  });
  const curseurMin = curseurDuree(f.dureeMin, "Durée minimale");
  const curseurMax = curseurDuree(f.dureeMax, "Durée maximale");
  const plage = el("div", { classe: "duree__plage" });
  const majLibelleDuree = () => {
    const avecMin = f.dureeMin > DUREE_MIN_SANS_LIMITE;
    const avecMax = f.dureeMax < DUREE_SANS_LIMITE;
    libelleDuree.textContent = avecMin && avecMax ? `Entre ${formaterDuree(f.dureeMin)} et ${formaterDuree(f.dureeMax)}`
      : avecMin ? `Plus de ${formaterDuree(f.dureeMin)}`
        : avecMax ? `Moins de ${formaterDuree(f.dureeMax)}` : "Toutes les durées";
    libelleDuree.classList.toggle("duree__valeur--active", avecMin || avecMax);
    // Partie colorée du rail, entre les deux poignées (en fraction de la course).
    const position = (valeur) => (valeur - DUREE_MIN_SANS_LIMITE) / (DUREE_SANS_LIMITE - DUREE_MIN_SANS_LIMITE);
    plage.style.setProperty("--debut", String(position(f.dureeMin)));
    plage.style.setProperty("--fin", String(position(f.dureeMax)));
  };
  const remettreDuree = () => {
    f.dureeMin = DUREE_MIN_SANS_LIMITE; f.dureeMax = DUREE_SANS_LIMITE;
    curseurMin.value = String(f.dureeMin); curseurMax.value = String(f.dureeMax);
    majLibelleDuree();
  };
  majLibelleDuree();
  const blocDuree = el("div", { classe: "duree" },
    icone("horloge"), libelleDuree,
    el("div", { classe: "duree__piste" }, el("div", { classe: "duree__rail" }), plage, curseurMin, curseurMax));

  // Bouton Filtres : une icône dans le champ de recherche, avec le nombre de filtres actifs.
  const boutonFiltres = el("button", {
    type: "button", classe: "bouton-filtres", "aria-expanded": String(etat.filtresOuverts), "aria-label": "Filtres",
  }, icone("filtres"), el("span", { classe: "bouton-filtres__nombre" }));
  // Toucher le champ en dehors du bouton Filtres place le curseur dans la recherche.
  const recherche = el("div", { classe: "recherche" }, icone("recherche"), champ, boutonFiltres);
  recherche.addEventListener("click", (evenement) => {
    if (!evenement.target.closest("button")) champ.focus();
  });
  const panneau = el("div", { classe: "panneau-filtres", hidden: !etat.filtresOuverts });

  // Classement : une rangée de pastilles (celle du classement en cours en miel), qui défile de côté
  // si elle dépasse l'écran. Masquée tant que le panneau des filtres est ouvert, pour ne pas s'y tromper.
  const pastillesClassement = CLASSEMENTS.map((c) => el("button", {
    type: "button", classe: "pastille pastille--classement", "aria-pressed": String(c.valeur === etat.classement),
    onclick: () => choisirClassement(c.valeur),
  }, c.libelle));
  const classement = el("div", {
    classe: "classements", role: "group", "aria-label": "Classer par", hidden: etat.filtresOuverts,
  }, pastillesClassement);
  const barre = el("div", { classe: "barre-outils" }, recherche, classement, panneau);

  const compteur = el("p", { classe: "compteur" });
  const boutonHasard = el("button", { type: "button", classe: "bouton-hasard" }, icone("hasard"), "Au hasard");
  const resultats = el("div", { classe: "resultats" });
  // Zone de la liste : grisée tant que le panneau des filtres est ouvert. Un toucher dessus
  // referme seulement le panneau (aucun film ne s'ouvre).
  const zoneListe = el("div", { classe: "zone-liste" },
    el("div", { classe: "compteur-ligne" }, compteur, boutonHasard), resultats);
  zoneListe.classList.toggle("zone-liste--voilee", etat.filtresOuverts);
  zoneListe.addEventListener("click", (evenement) => {
    if (!etat.filtresOuverts) return;
    evenement.preventDefault();
    evenement.stopPropagation();
    // La liste ne doit pas sauter sous le doigt quand le panneau disparaît au-dessus d'elle.
    const hautAvant = zoneListe.getBoundingClientRect().top;
    basculerPanneau(false);
    window.scrollBy(0, zoneListe.getBoundingClientRect().top - hautAvant);
  }, true);
  ajouterA(page, barre, zoneListe);

  function basculerPanneau(ouvert) {
    etat.filtresOuverts = ouvert;
    panneau.hidden = !ouvert;
    classement.hidden = ouvert;
    boutonFiltres.setAttribute("aria-expanded", String(ouvert));
    zoneListe.classList.toggle("zone-liste--voilee", ouvert);
    suivreEtapes();
  }
  // Bouton du bas du panneau : referme le panneau ; son texte donne le nombre de films trouvés.
  const boutonVoir = el("button", {
    type: "button", classe: "bouton bouton--principal", onclick: () => basculerPanneau(false),
  });

  // Filtres du panneau, dans l'ordre où l'on choisit un film pour la soirée : âge (avec qui),
  // durée (combien de temps), genre (quelle envie), statut (sauf pour les incontournables), format.
  const pastille = (libelle, actif, action, classe = "") => el("button", {
    type: "button", classe: `pastille ${classe}`.trim(), "aria-pressed": String(actif),
    onclick: (evenement) => {
      action();
      evenement.currentTarget.setAttribute("aria-pressed", evenement.currentTarget.getAttribute("aria-pressed") !== "true" ? "true" : "false");
      majResultats();
    },
  }, libelle);
  // Filtres du panneau en cours (le statut ne compte pas sur les incontournables, où il est caché).
  const nombreFiltresActifs = () => f.ages.size + (incontournables ? 0 : f.statuts.size) + f.formats.size
    + (f.genre ? 1 : 0) + (dureeLimitee(f) ? 1 : 0);
  const basculer = (ensemble, valeur) => (ensemble.has(valeur) ? ensemble.delete(valeur) : ensemble.add(valeur));

  function construirePanneau() {
    const genres = genresPresents(filmsSeuls());
    // Âge : seuls les niveaux présents dans la collection, aux couleurs des étiquettes des fiches.
    const ages = agesPresents(filmsSeuls());
    panneau.replaceChildren();
    ajouterA(panneau,
      ages.length ? el("fieldset", { classe: "groupe-filtres" }, el("legend", {}, "Âge"),
        el("div", { classe: "pastilles" }, ages.map((niveau) =>
          pastille(libelleNiveauAge(niveau), f.ages.has(niveau), () => basculer(f.ages, niveau), `pastille--age-${niveau}`)))) : null,
      // Durée : dans le panneau pour alléger l'écran ; une limite compte comme un filtre actif.
      el("div", { classe: "groupe-filtres" }, el("span", { classe: "groupe-filtres__titre" }, "Durée"), blocDuree),
      el("label", { classe: "groupe-filtres" }, el("span", { classe: "groupe-filtres__titre" }, "Genre"),
        el("select", {
          classe: "champ", onchange: (e) => { f.genre = e.target.value || null; majResultats(); },
        }, el("option", { value: "" }, "Tous les genres"),
        genres.map((g) => el("option", { value: g, selected: g === f.genre }, g)))),
      incontournables ? null : el("fieldset", { classe: "groupe-filtres" }, el("legend", {}, "Statut"),
        el("div", { classe: "pastilles" }, STATUTS.map((s) =>
          pastille(s.libelle, f.statuts.has(s.valeur), () => basculer(f.statuts, s.valeur))))),
      el("fieldset", { classe: "groupe-filtres" }, el("legend", {}, "Format"),
        el("div", { classe: "pastilles" }, FORMATS.map((x) =>
          pastille(x.libelle, f.formats.has(x.valeur), () => basculer(f.formats, x.valeur))))),
      el("div", { classe: "panneau-filtres__actions" },
        el("button", {
          type: "button", classe: "bouton bouton--discret",
          onclick: () => {
            // Rien à effacer : le bouton referme simplement le panneau.
            if (!nombreFiltresActifs() && !f.texte.trim()) { basculerPanneau(false); return; }
            f.ages.clear(); f.statuts.clear(); f.formats.clear(); f.genre = null; f.texte = "";
            champ.value = ""; remettreDuree();
            construirePanneau(); majResultats(); suivreEtapes();
          },
        }, "Tout effacer"),
        boutonVoir));
  }
  construirePanneau();

  let derniereListe = [];
  function majResultats() {
    const tous = filmsSeuls();
    const base = incontournables ? tous.filter((film) => lireStatut(film) === "incontournable") : tous;
    const trouves = filtrer(base, incontournables ? { ...f, statuts: new Set() } : f);
    derniereListe = trouves;
    const actifs = nombreFiltresActifs();
    boutonFiltres.querySelector(".bouton-filtres__nombre").textContent = actifs ? String(actifs) : "";
    boutonFiltres.classList.toggle("bouton-filtres--actif", actifs > 0);
    boutonFiltres.setAttribute("aria-label", actifs ? `Filtres (${actifs} actif${actifs > 1 ? "s" : ""})` : "Filtres");
    const nom = incontournables ? "incontournable" : "film";
    compteur.textContent = trouves.length === base.length
      ? `${base.length} ${nom}${base.length > 1 ? "s" : ""}`
      : `${trouves.length} sur ${base.length} ${nom}${base.length > 1 ? "s" : ""}`;
    boutonHasard.disabled = !trouves.length;
    boutonVoir.textContent = trouves.length
      ? `Voir ${trouves.length > 1 ? `les ${trouves.length} ${nom}s` : `le ${nom}`}`
      : "Aucun film";

    resultats.replaceChildren();
    if (!base.length) {
      resultats.append(el("p", { classe: "vide" }, incontournables
        ? "Aucun incontournable pour l'instant. Sur la fiche d'un film, choisis le statut « Incontournable »."
        : etat.github ? "Ta collection est vide. Ajoute ton premier film avec le bouton +." : ""));
      return;
    }
    if (!trouves.length) {
      resultats.append(el("p", { classe: "vide" }, "Aucun film ne correspond. Essaie une durée plus longue ou moins de filtres."));
      return;
    }
    const sections = classer(trouves, etat.classement, sagasAPlusieursFilms(tous));
    // Une seule section (recherche très précise…) : elle reste simplement ouverte, sans pliage.
    const pliable = sections.length > 1;
    grilles.clear();
    for (const section of sections) {
      const plie = pliable && estPliee(section.titre);
      const grille = el("div", { classe: "grille", hidden: plie }, section.films.map((film) => carteFilm(entreeDe(film.id))));
      grilles.set(section.titre, grille);
      if (section.titre) {
        const nombre = el("span", { classe: "section-titre__nombre" }, String(section.films.length));
        resultats.append(el("h2", { classe: "section-titre" }, pliable
          ? el("button", {
            type: "button", classe: "section-titre__plier", "aria-expanded": String(!plie),
            onclick: () => plierSection(section.titre),
          }, el("span", { classe: "chevron", "aria-hidden": "true" }), section.titre, nombre)
          : [section.titre, nombre]));
      }
      resultats.append(grille);
    }
  }

  // Hors recherche : accordéon, comme les catégories de CuiCui Cooking. Toutes les sections sont
  // repliées ; en ouvrir une referme celle qui était ouverte, puis elle glisse en haut de l'écran,
  // juste sous l'en-tête, avec ses films en dessous.
  // Pendant une recherche : tout est déplié au départ, et chaque section se plie librement
  // (pliages oubliés quand le texte change).
  const grilles = new Map(); // titre de section → sa grille de films
  const liste = incontournables ? "incontournables" : "collection";
  const enRecherche = () => Boolean(f.texte.trim());
  function plisDeLaRecherche() {
    const texte = f.texte.trim();
    if (etat.plisRecherche.texte !== texte) etat.plisRecherche = { texte, titres: new Set() };
    return etat.plisRecherche.titres;
  }
  const estPliee = (titre) => enRecherche()
    ? plisDeLaRecherche().has(titre)
    : etat.sectionsOuvertes.get(liste) !== titre;

  function plierSection(titre) {
    const ouvrir = estPliee(titre);
    if (enRecherche()) {
      const plis = plisDeLaRecherche();
      if (!plis.delete(titre)) plis.add(titre);
    } else {
      etat.sectionsOuvertes.set(liste, ouvrir ? titre : null);
    }
    // Le titre touché reste d'abord à sa place pendant que l'autre section se replie…
    const titreTouche = () => grilles.get(titre)?.previousElementSibling;
    const avant = titreTouche()?.getBoundingClientRect().top;
    for (const [autre, grille] of grilles) {
      const plie = estPliee(autre);
      grille.hidden = plie;
      grille.previousElementSibling?.querySelector(".section-titre__plier")?.setAttribute("aria-expanded", String(!plie));
    }
    if (avant === undefined) return;
    window.scrollBy(0, titreTouche().getBoundingClientRect().top - avant);
    // … puis, hors recherche, la section ouverte glisse en haut, juste sous l'en-tête figé.
    if (!ouvrir || enRecherche()) return;
    const basEntete = document.querySelector(".entete")?.getBoundingClientRect().bottom ?? 0;
    const douceur = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    window.scrollTo({ top: window.scrollY + titreTouche().getBoundingClientRect().top - basEntete, behavior: douceur });
  }

  // Chaque changement d'une étape (recherche, classement, durée, panneau des filtres) passe par
  // suivreEtapes : le retour pourra le défaire (voir ETAPES_LISTE).
  let minuteur = null;
  champ.addEventListener("input", () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(() => { f.texte = champ.value; majResultats(); suivreEtapes(); }, 150);
  });
  // Les poignées ne se croisent pas : au moins ECART_MIN minutes entre elles. La dernière touchée
  // passe au-dessus, pour pouvoir la reprendre même quand les deux se touchent.
  function bougerDuree(curseur) {
    if (curseur === curseurMin) {
      f.dureeMin = Math.min(Number(curseurMin.value), f.dureeMax - ECART_MIN);
      curseurMin.value = String(f.dureeMin);
    } else {
      f.dureeMax = Math.max(Number(curseurMax.value), f.dureeMin + ECART_MIN);
      curseurMax.value = String(f.dureeMax);
    }
    curseurMin.classList.toggle("duree__curseur--dessus", curseur === curseurMin);
    curseurMax.classList.toggle("duree__curseur--dessus", curseur === curseurMax);
    majLibelleDuree();
    majResultats();
    suivreEtapes();
  }
  for (const curseur of [curseurMin, curseurMax]) curseur.addEventListener("input", () => bougerDuree(curseur));
  function choisirClassement(valeur) {
    if (valeur === etat.classement) return;
    etat.classement = valeur;
    CLASSEMENTS.forEach((c, i) => pastillesClassement[i].setAttribute("aria-pressed", String(c.valeur === valeur)));
    // Nouveau classement : toutes les sections repliées.
    etat.sectionsOuvertes.delete(liste);
    majResultats();
    suivreEtapes();
  }
  boutonFiltres.addEventListener("click", () => basculerPanneau(!etat.filtresOuverts));
  boutonHasard.addEventListener("click", () => {
    if (!derniereListe.length) return;
    const film = derniereListe[Math.floor(Math.random() * derniereListe.length)];
    naviguer(lienFilm(film.id));
  });
  // Faire défiler la liste ferme le clavier.
  window.addEventListener("scroll", () => { if (document.activeElement === champ) champ.blur(); }, { passive: true, once: true });

  majResultats();
  return page;
}

// Couleur de l'étiquette d'âge : TP vert, -10 bleu, -12 jaune-orangé, -16 rouge, -18 violet.
function classeAge(code) {
  const niveau = niveauAge(code);
  return niveau ? `etiquette--age-${niveau}` : "";
}

const BADGES_STATUT = { incontournable: "etoile", "a-revoir": "revoir", vu: "coche" };

function carteFilm(entree) {
  const { film } = entree;
  const statut = lireStatut(film);
  const infos = [formaterDuree(film.duree), film.annee].filter(Boolean).join(" · ");
  return el("a", { classe: "carte", href: lienFilm(film.id) },
    el("div", { classe: "carte__visuel" },
      jaquette(entree),
      BADGES_STATUT[statut]
        ? el("span", { classe: `badge-statut badge-statut--${statut}`, title: libelleStatut(statut) },
          icone(BADGES_STATUT[statut]), el("span", { classe: "visuellement-cache" }, libelleStatut(statut)))
        : null),
    el("span", { classe: "carte__titre" }, film.titre),
    infos ? el("span", { classe: "carte__infos" }, infos) : null);
}

// Visionneuse plein écran (jaquette d'un film) : l'image en grand sur le fond de l'appli.
// Zoom à deux doigts (jusqu'à ×5), double appui pour zoomer / revenir, glisser pour se déplacer
// une fois zoomé ; molette sur ordinateur. Fermeture : ✕, touche Échap ou geste retour du téléphone
// (une étape d'historique est ajoutée, à la même adresse, pour ne pas quitter la fiche du film).
function ouvrirVisionneuse(source, description) {
  const image = el("img", { src: source, alt: description, classe: "visionneuse__image", draggable: "false" });
  const boutonFermer = el("button", { type: "button", classe: "visionneuse__fermer", "aria-label": "Fermer" }, icone("croix"));
  const cadre = el("div", { classe: "visionneuse", role: "dialog", "aria-modal": "true", "aria-label": description },
    image, boutonFermer);

  let echelle = 1;
  let decalageX = 0;
  let decalageY = 0;
  const ECHELLE_MAX = 5;
  const appliquer = () => {
    image.style.transform = `translate(${decalageX}px, ${decalageY}px) scale(${echelle})`;
  };
  // L'image ne peut pas sortir du cadre : le déplacement est limité à ce qui dépasse.
  function borner() {
    if (echelle <= 1) {
      echelle = 1;
      decalageX = 0;
      decalageY = 0;
      return;
    }
    const largeur = (image.offsetWidth * echelle - cadre.clientWidth) / 2;
    const hauteur = (image.offsetHeight * echelle - cadre.clientHeight) / 2;
    decalageX = Math.min(Math.max(decalageX, -Math.max(largeur, 0)), Math.max(largeur, 0));
    decalageY = Math.min(Math.max(decalageY, -Math.max(hauteur, 0)), Math.max(hauteur, 0));
  }
  // Zoom autour d'un point de l'écran (doigts, double appui, curseur) : ce point reste sous le doigt.
  function zoomer(nouvelle, pointX, pointY) {
    const borne = Math.min(Math.max(nouvelle, 1), ECHELLE_MAX);
    const zone = cadre.getBoundingClientRect();
    const versX = pointX - (zone.left + zone.width / 2);
    const versY = pointY - (zone.top + zone.height / 2);
    decalageX = versX - ((versX - decalageX) * borne) / echelle;
    decalageY = versY - ((versY - decalageY) * borne) / echelle;
    echelle = borne;
  }

  const pointeurs = new Map();
  let geste = null;
  let dernierAppui = { temps: 0, x: 0, y: 0 };
  const distance = ([a, b]) => Math.hypot(a.x - b.x, a.y - b.y);
  const centre = ([a, b]) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  function commencerGeste() {
    const liste = [...pointeurs.values()];
    geste = liste.length >= 2
      ? { type: "pincer", distance: distance(liste), centre: centre(liste), echelle, decalageX, decalageY }
      : liste.length === 1 ? { type: "glisser", x: liste[0].x, y: liste[0].y, decalageX, decalageY, bouge: false } : null;
  }
  cadre.addEventListener("pointerdown", (evenement) => {
    if (evenement.target.closest(".visionneuse__fermer")) return;
    try {
      cadre.setPointerCapture(evenement.pointerId); // le geste continue même si le doigt sort de l'image
    } catch {
      // Pointeur déjà relâché : le geste se poursuit sans capture.
    }
    pointeurs.set(evenement.pointerId, { x: evenement.clientX, y: evenement.clientY });
    image.classList.add("visionneuse__image--geste");
    commencerGeste();
  });
  cadre.addEventListener("pointermove", (evenement) => {
    if (!pointeurs.has(evenement.pointerId) || !geste) return;
    pointeurs.set(evenement.pointerId, { x: evenement.clientX, y: evenement.clientY });
    const liste = [...pointeurs.values()];
    if (geste.type === "pincer" && liste.length >= 2) {
      echelle = geste.echelle;
      decalageX = geste.decalageX;
      decalageY = geste.decalageY;
      const point = centre(liste);
      zoomer(geste.echelle * (distance(liste) / geste.distance), geste.centre.x, geste.centre.y);
      decalageX += point.x - geste.centre.x;
      decalageY += point.y - geste.centre.y;
    } else if (geste.type === "glisser") {
      const dx = evenement.clientX - geste.x;
      const dy = evenement.clientY - geste.y;
      if (Math.hypot(dx, dy) > 6) geste.bouge = true;
      if (echelle > 1) {
        decalageX = geste.decalageX + dx;
        decalageY = geste.decalageY + dy;
      }
    }
    appliquer();
  });
  function finirPointeur(evenement) {
    if (!pointeurs.has(evenement.pointerId)) return;
    const simpleAppui = geste?.type === "glisser" && !geste.bouge && pointeurs.size === 1;
    pointeurs.delete(evenement.pointerId);
    // Double appui : zoom ×2,5 à cet endroit, ou retour à la taille normale.
    if (simpleAppui && evenement.type === "pointerup") {
      const maintenant = Date.now();
      if (maintenant - dernierAppui.temps < 300
        && Math.hypot(evenement.clientX - dernierAppui.x, evenement.clientY - dernierAppui.y) < 30) {
        zoomer(echelle > 1 ? 1 : 2.5, evenement.clientX, evenement.clientY);
        dernierAppui = { temps: 0, x: 0, y: 0 };
      } else {
        dernierAppui = { temps: maintenant, x: evenement.clientX, y: evenement.clientY };
      }
    }
    if (!pointeurs.size) image.classList.remove("visionneuse__image--geste");
    borner();
    appliquer();
    commencerGeste();
  }
  cadre.addEventListener("pointerup", finirPointeur);
  cadre.addEventListener("pointercancel", finirPointeur);
  // Molette (ordinateur) : zoom autour du curseur.
  cadre.addEventListener("wheel", (evenement) => {
    evenement.preventDefault();
    zoomer(echelle * Math.exp(-evenement.deltaY / 300), evenement.clientX, evenement.clientY);
    borner();
    appliquer();
  }, { passive: false });

  function retirer() {
    window.removeEventListener("popstate", surRetour);
    document.removeEventListener("keydown", surTouche);
    document.body.classList.remove("visionneuse-ouverte");
    cadre.remove();
  }
  function surRetour() {
    retirer();
  }
  function fermer() {
    retirer();
    if (history.state?.visionneuse) history.back();
  }
  function surTouche(evenement) {
    if (evenement.key === "Escape") fermer();
  }
  boutonFermer.addEventListener("click", fermer);
  empiler({ ...history.state, visionneuse: true });
  window.addEventListener("popstate", surRetour);
  document.addEventListener("keydown", surTouche);
  document.body.classList.add("visionneuse-ouverte");
  document.body.append(cadre);
  boutonFermer.focus();
}

// ---------------------------------------------------------------------------
// Écran : la fiche d'un film
// ---------------------------------------------------------------------------

function boutonRetour() {
  return el("button", { type: "button", classe: "bouton-rond", "aria-label": "Retour", onclick: revenir }, icone("retour"));
}

// Un nom (réalisateur, acteur, saga) ouvre sa page : les films de la collection qui lui sont liés.
// Le retour ramène à la fiche d'où on l'a ouverte.
function lienRecherche(texte, libelle = texte) {
  return el("a", { classe: "lien-nom", href: `#/nom/${encodeURIComponent(texte)}` }, libelle);
}

// Écran : page d'une saga ou d'une personne.
function ecranNom(nom) {
  const { films, roles } = filmsDuNom(filmsSeuls(), nom);
  const saga = roles.length === 1 && roles[0] === "Saga";
  const titre = saga ? nomSaga(nom) || nom : nom;
  const page = el("section", { classe: "page" },
    el("div", { classe: "barre-film barre-film--fixe" }, boutonRetour()),
    el("h1", { classe: "film-titre" }, titre),
    el("p", { classe: "film-infos" }, [saga ? "Saga" : roles.join(", "),
      `${films.length} film${films.length > 1 ? "s" : ""} dans ta collection`].filter(Boolean).join(" · ")));
  ajouterA(page, films.length
    ? el("div", { classe: "grille" }, films.map((film) => carteFilm(entreeDe(film.id))))
    : el("p", { classe: "vide" }, "Aucun film de ta collection pour ce nom."));
  return page;
}

// Jaquette de la fiche : un appui l'ouvre en grand (visionneuse plein écran, zoom possible).
function jaquetteAgrandissable(entree) {
  const cadre = jaquette(entree, "jaquette jaquette--grande");
  if (!entree.jaquetteSha) return cadre;
  return el("button", {
    type: "button", classe: "film-haut__agrandir", "aria-label": `Agrandir la jaquette : ${entree.film.titre}`,
    onclick: () => {
      const image = cadre.querySelector("img");
      if (image) ouvrirVisionneuse(image.src, `Jaquette : ${entree.film.titre}`);
    },
  }, cadre);
}

function ecranFilm(id) {
  const entree = entreeDe(id);
  const page = el("article", { classe: "page page--film" });
  if (!entree) {
    ajouterA(page, el("div", { classe: "barre-film" }, boutonRetour()),
      el("p", { classe: "vide" }, "Ce film n'est plus dans la collection."));
    return page;
  }
  const { film } = entree;
  // Les pays de production restent dans la fiche (et la recherche) mais ne sont pas affichés.
  const infos = [film.annee, formaterDuree(film.duree)].filter(Boolean);
  // Titres VO et anglais : seulement s'ils diffèrent vraiment (pas d'une simple majuscule ou d'un accent).
  const titreOriginal = film.titreOriginal && !memeTitre(film.titreOriginal, film.titre) ? film.titreOriginal : null;
  const titreAnglais = film.titreAnglais && ![film.titre, film.titreOriginal].some((t) => memeTitre(t, film.titreAnglais))
    ? film.titreAnglais : null;

  // Statut : quatre boutons, l'actuel est coché.
  const boutonsStatut = STATUTS.map((s) => el("button", {
    type: "button", classe: `statut statut--${s.valeur}`, "aria-pressed": String(lireStatut(film) === s.valeur),
    onclick: () => changerStatut(s.valeur),
  }, s.libelle));
  async function changerStatut(valeur) {
    if (lireStatut(entreeDe(id).film) === valeur) return;
    if (!pretPourEcrire()) return;
    boutonsStatut.forEach((b) => { b.disabled = true; });
    try {
      await modifier({
        github: etat.github, stockage: etat.stockage, id, champs: { statut: valeur },
        message: `Statut : ${film.titre} → ${libelleStatut(valeur)}`,
      });
      await rechargerFilms();
      boutonsStatut.forEach((b, i) => b.setAttribute("aria-pressed", String(STATUTS[i].valeur === valeur)));
      annoncer(`Statut : ${libelleStatut(valeur)}`);
    } catch (erreur) {
      annoncer(messageErreur(erreur), { erreur: true });
    } finally {
      boutonsStatut.forEach((b) => { b.disabled = false; });
    }
  }

  // Critique : enregistrée sur demande.
  const zoneCritique = el("textarea", {
    classe: "champ critique__texte", rows: 5, placeholder: "Ce que j'en ai pensé…", "aria-label": "Ma critique",
    valeur: film.critique ?? "",
  });
  const boutonCritique = el("button", { type: "button", classe: "bouton bouton--principal", disabled: true }, "Enregistrer");
  zoneCritique.addEventListener("input", () => {
    boutonCritique.disabled = zoneCritique.value === (entreeDe(id).film.critique ?? "");
  });
  boutonCritique.addEventListener("click", async () => {
    if (!pretPourEcrire()) return;
    boutonCritique.disabled = true;
    try {
      await modifier({
        github: etat.github, stockage: etat.stockage, id, champs: { critique: zoneCritique.value.trim() },
        message: `Critique : ${film.titre}`,
      });
      await rechargerFilms();
      zoneCritique.value = entreeDe(id).film.critique;
      annoncer("Critique enregistrée.");
    } catch (erreur) {
      boutonCritique.disabled = false;
      annoncer(messageErreur(erreur), { erreur: true });
    }
  });

  const boutonSupprimer = el("button", { type: "button", classe: "bouton bouton--danger" }, icone("poubelle"), "Retirer de ma collection");
  boutonSupprimer.addEventListener("click", async () => {
    if (!pretPourEcrire()) return;
    if (!confirm(`Retirer « ${film.titre} » de ta collection ? Sa fiche, ta critique et sa jaquette seront supprimées.`)) return;
    boutonSupprimer.disabled = true;
    try {
      await supprimer({ github: etat.github, stockage: etat.stockage, id });
      await rechargerFilms();
      annoncer(`« ${film.titre} » retiré de la collection.`);
      revenir();
    } catch (erreur) {
      boutonSupprimer.disabled = false;
      annoncer(messageErreur(erreur), { erreur: true });
    }
  });

  const dateAjout = film.dateAjout ? new Date(`${film.dateAjout}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : null;

  ajouterA(page, 
    el("div", { classe: "barre-film" }, boutonRetour()),
    el("div", { classe: "film-haut" },
      jaquetteAgrandissable(entree),
      el("div", { classe: "film-haut__infos" },
        el("h1", { classe: "film-titre" }, film.titre),
        titreOriginal ? el("p", { classe: "film-autre-titre" }, el("span", { classe: "film-autre-titre__langue" }, "VO"), titreOriginal) : null,
        titreAnglais ? el("p", { classe: "film-autre-titre" }, el("span", { classe: "film-autre-titre__langue" }, "EN"), titreAnglais) : null,
        infos.length ? el("p", { classe: "film-infos" }, infos.join(" · ")) : null,
        film.formats?.length || film.classification ? el("div", { classe: "etiquettes" },
          (film.formats ?? []).map((x) => el("span", { classe: `etiquette etiquette--${x}` }, libelleFormat(x))),
          film.classification ? el("span", {
            classe: `etiquette etiquette--classification ${classeAge(film.classification)}`, title: libelleClassification(film.classification),
            "aria-label": libelleClassification(film.classification),
          }, pastilleClassification(film.classification)) : null) : null,
        film.genres?.length ? el("p", { classe: "film-genres" }, film.genres.join(", ")) : null)),
    el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, "Mon statut"),
      el("div", { classe: "statuts", role: "group", "aria-label": "Statut" }, boutonsStatut)),
    film.synopsis || film.slogan ? el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, "Synopsis"),
      film.slogan ? el("p", { classe: "slogan" }, `« ${film.slogan} »`) : null,
      film.synopsis ? el("p", { classe: "synopsis" }, film.synopsis) : null) : null,
    film.realisateurs?.length ? el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, film.realisateurs.length > 1 ? "Réalisateurs" : "Réalisateur"),
      el("div", { classe: "noms" }, film.realisateurs.map((nom) => lienRecherche(nom)))) : null,
    film.scenaristes?.length ? el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, "Scénario"),
      el("div", { classe: "noms" }, film.scenaristes.map((nom) => lienRecherche(nom)))) : null,
    film.compositeurs?.length ? el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, "Musique"),
      el("div", { classe: "noms" }, film.compositeurs.map((nom) => lienRecherche(nom)))) : null,
    film.acteurs?.length ? el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, "Acteurs principaux"),
      el("ul", { classe: "acteurs" }, film.acteurs.map((a) => el("li", {},
        lienRecherche(a.nom), a.role ? el("span", { classe: "acteurs__role" }, a.role) : null)))) : null,
    // Saga affichée seulement si au moins deux de ses films sont dans la collection.
    sagasAPlusieursFilms(filmsSeuls()).has(film.saga) ? el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, "Saga"), el("div", { classe: "noms" }, lienRecherche(film.saga, nomSaga(film.saga) || film.saga))) : null,
    el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, "Ma critique"), zoneCritique,
      el("div", { classe: "bloc__actions" }, boutonCritique)),
    el("footer", { classe: "film-pied" },
      el("a", { classe: "bouton bouton--discret", href: `#/jaquette/${encodeURIComponent(id)}` }, icone("photo"), "Changer la jaquette"),
      dateAjout ? el("p", {}, `Ajouté le ${dateAjout}`) : null,
      boutonSupprimer));
  return page;
}

function pretPourEcrire() {
  if (!etat.github) {
    annoncer("Connecte d'abord l'application à GitHub dans les Réglages.", { erreur: true });
    return false;
  }
  if (!navigator.onLine) {
    annoncer("Pas de connexion : la modification n'a pas été faite.", { erreur: true });
    return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Écran : ajouter un film (recherche TMDB)
// ---------------------------------------------------------------------------

function enteteSimple(titre) {
  return el("div", { classe: "entete-page" }, el("h1", { classe: "entete-page__titre" }, titre));
}

function ecranRecherche() {
  const page = el("section", { classe: "page" }, enteteSimple("Ajouter un film"));
  const lienManuel = el("div", {},
    el("p", { classe: "lien-manuel" }, "Beaucoup de films à ajouter ? ", el("a", { href: "#/import" }, "Importer une liste")),
    el("p", { classe: "lien-manuel" }, "Film introuvable ? ", el("a", { href: "#/saisie" }, "Le saisir à la main")));

  if (!etat.tmdb) {
    ajouterA(page, el("div", { classe: "carte-info" },
      el("p", {}, "Pour retrouver les films automatiquement, enregistre ta clé TMDB dans les réglages."),
      el("a", { classe: "bouton bouton--principal", href: "#/reglages" }, "Ouvrir les réglages")), lienManuel);
    return page;
  }

  const champ = el("input", {
    type: "search", classe: "recherche__champ", placeholder: "Titre du film", "aria-label": "Titre du film",
    valeur: etat.recherche.texte, enterkeyhint: "search", autocomplete: "off",
  });
  const liste = el("ul", { classe: "resultats-tmdb" });
  const etatRecherche = el("p", { classe: "vide", hidden: true });
  ajouterA(page, el("label", { classe: "recherche recherche--seule" }, icone("recherche"), champ), etatRecherche, liste, lienManuel);

  const dejaPresents = new Map(filmsSeuls().filter((f) => f.tmdb).map((f) => [f.tmdb, f.id]));

  function afficherResultats(resultats) {
    liste.replaceChildren(...resultats.slice(0, 20).map((r) => {
      const annee = (r.release_date ?? "").slice(0, 4);
      const present = dejaPresents.get(r.id);
      return el("li", {}, el("a", { classe: "resultat", href: present ? lienFilm(present) : `#/ajouter/${r.id}` },
        r.poster_path
          ? el("img", { classe: "resultat__affiche", src: urlImage(r.poster_path, "w154"), alt: "", loading: "lazy" })
          : el("span", { classe: "resultat__affiche resultat__affiche--vide" }),
        el("span", { classe: "resultat__textes" },
          el("span", { classe: "resultat__titre" }, r.title || r.original_title),
          el("span", { classe: "resultat__infos" }, [annee, r.original_title !== r.title ? r.original_title : null].filter(Boolean).join(" · ")),
          present ? el("span", { classe: "resultat__deja" }, "Déjà dans ta collection") : null)));
    }));
  }

  let minuteur = null;
  let numero = 0;
  async function chercher() {
    const texte = champ.value.trim();
    etat.recherche.texte = champ.value;
    if (texte.length < 2) {
      liste.replaceChildren(); etatRecherche.hidden = true; etat.recherche.resultats = [];
      return;
    }
    const ceNumero = ++numero;
    etatRecherche.hidden = false;
    etatRecherche.textContent = "Recherche…";
    try {
      const resultats = await etat.tmdb.rechercher(texte);
      if (ceNumero !== numero) return;
      etat.recherche.resultats = resultats;
      etatRecherche.hidden = resultats.length > 0;
      etatRecherche.textContent = "Aucun film trouvé sur TMDB.";
      afficherResultats(resultats);
    } catch (erreur) {
      if (ceNumero !== numero) return;
      etatRecherche.textContent = messageErreur(erreur);
    }
  }
  champ.addEventListener("input", () => { clearTimeout(minuteur); minuteur = setTimeout(chercher, 350); });
  champ.addEventListener("keydown", (e) => { if (e.key === "Enter") { clearTimeout(minuteur); chercher(); champ.blur(); } });

  if (etat.recherche.resultats.length) afficherResultats(etat.recherche.resultats);
  else requestAnimationFrame(() => champ.focus());
  return page;
}

// Choix des formats et du statut, communs à l'ajout depuis TMDB et à la saisie manuelle.
function choixFormatsEtStatut() {
  const choix = { formats: new Set(), statut: "pas-vu" };
  const pastillesFormats = FORMATS.map((x) => el("button", {
    type: "button", classe: "pastille", "aria-pressed": "false",
    onclick: (e) => {
      if (choix.formats.has(x.valeur)) choix.formats.delete(x.valeur); else choix.formats.add(x.valeur);
      e.currentTarget.setAttribute("aria-pressed", String(choix.formats.has(x.valeur)));
      choix.siChange?.();
    },
  }, x.libelle));
  const pastillesStatut = STATUTS.map((s) => el("button", {
    type: "button", classe: "pastille", "aria-pressed": String(s.valeur === choix.statut),
    onclick: () => {
      choix.statut = s.valeur;
      pastillesStatut.forEach((p, i) => p.setAttribute("aria-pressed", String(STATUTS[i].valeur === s.valeur)));
    },
  }, s.libelle));
  choix.elements = [
    el("fieldset", { classe: "groupe-filtres" }, el("legend", {}, "Mon exemplaire"), el("div", { classe: "pastilles" }, pastillesFormats)),
    el("fieldset", { classe: "groupe-filtres" }, el("legend", {}, "Statut"), el("div", { classe: "pastilles" }, pastillesStatut)),
  ];
  return choix;
}

function ecranAjoutTmdb(idTmdb) {
  const page = el("section", { classe: "page" },
    el("div", { classe: "barre-film barre-film--fixe" }, boutonRetour()),
    el("p", { classe: "vide" }, "Chargement de la fiche…"));
  if (!etat.tmdb) {
    setTimeout(() => naviguer("#/ajouter"));
    return page;
  }
  (async () => {
    let details;
    try {
      details = await etat.tmdb.details(idTmdb);
    } catch (erreur) {
      page.lastChild.textContent = messageErreur(erreur);
      return;
    }
    const apercu = ficheDepuisTmdb(details);
    // Toutes les affiches de TMDB : françaises, anglaises, sans texte, puis les autres ; la meilleure résolution d'abord.
    const affiches = affichesProposees(details);
    let afficheChoisie = afficheParDefaut(details);
    const grille = grilleAffiches(affiches, afficheChoisie, (chemin) => { afficheChoisie = chemin; }, { sansJaquette: true });

    const choix = choixFormatsEtStatut();
    const boutonAjouter = el("button", { type: "button", classe: "bouton bouton--principal bouton--large", disabled: true }, "Ajouter à ma collection");
    const aide = el("p", { classe: "aide" }, "Choisis au moins un format.");
    choix.siChange = () => { boutonAjouter.disabled = !choix.formats.size; aide.hidden = choix.formats.size > 0; };

    boutonAjouter.addEventListener("click", async () => {
      if (!pretPourEcrire()) return;
      boutonAjouter.disabled = true;
      boutonAjouter.textContent = "Ajout en cours…";
      try {
        await synchroniser();
        const existants = new Set(etat.entrees.map((e) => e.id));
        const id = identifiant(apercu.titre, apercu.annee, existants);
        const octets = afficheChoisie ? await telechargerAffiche(afficheChoisie) : null;
        const film = {
          id,
          ...ficheDepuisTmdb(details, {
            formats: FORMATS.map((x) => x.valeur).filter((v) => choix.formats.has(v)),
            statut: choix.statut, date: dateDuJour(), jaquette: octets ? "jaquette.jpg" : null,
          }),
        };
        await ajouter({ github: etat.github, stockage: etat.stockage, film, jaquette: octets, tmdb: details });
        await rechargerFilms();
        etat.recherche = { texte: "", resultats: [] };
        annoncer(`« ${film.titre} » ajouté à ta collection.`);
        naviguer(lienFilm(id));
      } catch (erreur) {
        boutonAjouter.disabled = false;
        boutonAjouter.textContent = "Ajouter à ma collection";
        annoncer(messageErreur(erreur), { erreur: true });
      }
    });

    const infos = [apercu.annee, formaterDuree(apercu.duree), apercu.realisateurs.join(", ")].filter(Boolean).join(" · ");
    page.lastChild.remove();
    ajouterA(page, 
      el("h1", { classe: "film-titre" }, apercu.titre),
      apercu.titreOriginal ? el("p", { classe: "film-original" }, apercu.titreOriginal) : null,
      infos ? el("p", { classe: "film-infos" }, infos) : null,
      el("fieldset", { classe: "groupe-filtres" }, el("legend", {}, "Jaquette"),
        affiches.length ? el("p", { classe: "aide" }, `${affiches.length} affiche${affiches.length > 1 ? "s" : ""} sur TMDB. Celle retenue en France est sélectionnée ; choisis celle qui ressemble le plus à ton boîtier.`) : null,
        grille.element),
      ...choix.elements, aide, boutonAjouter);
  })();
  return page;
}

// ---------------------------------------------------------------------------
// Grille d'affiches à choisir (ajout d'un film, changement de jaquette)
// ---------------------------------------------------------------------------

// affiches : [{ chemin, langue }] ; choisie : chemin sélectionné au départ ; siChoix(chemin) à chaque choix.
// options.sansJaquette : ajoute la case « Sans jaquette » (siChoix(null)).
function grilleAffiches(affiches, choisie, siChoix, { sansJaquette = false } = {}) {
  const PREMIERES = 24;
  const LANGUES = { fr: "FR", en: "EN", null: "Sans texte" };
  const langue = (a) => LANGUES[String(a.langue)] ?? String(a.langue).toUpperCase();
  const boutons = [];
  const selectionner = (index) => boutons.forEach((b, j) => b.setAttribute("aria-pressed", String(index === j)));
  const cases = affiches.map((a, i) => {
    const petite = a.largeur && a.largeur < LARGEUR_CONSEILLEE;
    const bouton = el("button", {
      type: "button", classe: "choix-affiche", "aria-pressed": String(a.chemin === choisie),
      "aria-label": `Affiche ${langue(a)}${a.largeur ? `, ${a.largeur} × ${a.hauteur} pixels` : ""}${a.retenue ? ", retenue en France" : ""}`,
      onclick: () => { selectionner(i); siChoix(a.chemin); },
    }, el("img", { src: urlImage(a.chemin, "w185"), alt: "", loading: "lazy" }),
    el("span", { classe: "choix-affiche__langue" }, langue(a)));
    boutons.push(bouton);
    return el("div", { classe: "choix-affiche-case", hidden: i >= PREMIERES && a.chemin !== choisie },
      bouton,
      el("span", { classe: `choix-affiche__taille${petite ? " choix-affiche__taille--petite" : ""}`, "aria-hidden": "true" },
        a.largeur ? `${a.largeur} × ${a.hauteur}` : "Taille inconnue"),
      a.retenue ? el("span", { classe: "choix-affiche__retenue", "aria-hidden": "true" }, "Choix France") : null);
  });
  if (sansJaquette) {
    const bouton = el("button", {
      type: "button", classe: "choix-affiche choix-affiche--aucune", "aria-pressed": String(!choisie),
      onclick: () => { selectionner(boutons.length - 1); siChoix(null); },
    }, "Sans jaquette");
    boutons.push(bouton);
    cases.push(el("div", { classe: "choix-affiche-case" }, bouton));
  }
  const cachees = cases.filter((c) => c.hidden).length;
  const voirToutes = cachees ? el("button", {
    type: "button", classe: "bouton bouton--discret voir-affiches",
    onclick: () => { cases.forEach((c) => { c.hidden = false; }); voirToutes.remove(); },
  }, `Voir les ${cachees} autres affiches`) : null;
  return {
    element: el("div", {}, el("div", { classe: "grille-affiches" }, cases), voirToutes),
    deselectionner: () => boutons.forEach((b) => b.setAttribute("aria-pressed", "false")),
  };
}

// ---------------------------------------------------------------------------
// Écran : changer la jaquette d'un film
// ---------------------------------------------------------------------------

function ecranJaquette(id) {
  const entree = entreeDe(id);
  const page = el("section", { classe: "page" }, el("div", { classe: "barre-film barre-film--fixe" }, boutonRetour()));
  if (!entree) {
    ajouterA(page, el("p", { classe: "vide" }, "Ce film n'est plus dans la collection."));
    return page;
  }
  const { film } = entree;
  let choix = null; // { chemin } (affiche TMDB) ou { photo } (octets)
  const boutonEnregistrer = el("button", { type: "button", classe: "bouton bouton--principal bouton--large", disabled: true }, "Enregistrer cette jaquette");
  const zoneAffiches = el("div", {}, el("p", { classe: "aide" }, film.tmdb && etat.tmdb ? "Chargement des affiches…" : ""));
  let grille = null;

  // Photo du boîtier, prise avec le téléphone ou choisie dans la galerie.
  const apercuPhoto = el("div", { classe: "jaquette jaquette--apercu jaquette--vide", hidden: true });
  const fichier = el("input", { type: "file", accept: "image/*", classe: "visuellement-cache", id: "photo-jaquette" });
  fichier.addEventListener("change", async () => {
    const choisi = fichier.files?.[0];
    if (!choisi) return;
    try {
      const photo = await reduireImage(choisi);
      apercuPhoto.replaceChildren(el("img", { src: URL.createObjectURL(new Blob([photo], { type: "image/jpeg" })), alt: "" }));
      apercuPhoto.classList.remove("jaquette--vide");
      apercuPhoto.hidden = false;
      grille?.deselectionner();
      choix = { photo };
      boutonEnregistrer.disabled = false;
    } catch {
      annoncer("Cette image n'a pas pu être lue.", { erreur: true });
    }
  });

  boutonEnregistrer.addEventListener("click", async () => {
    if (!choix || !pretPourEcrire()) return;
    boutonEnregistrer.disabled = true;
    boutonEnregistrer.textContent = "Enregistrement…";
    try {
      const octets = choix.photo ?? await telechargerAffiche(choix.chemin);
      await changerJaquette({ github: etat.github, stockage: etat.stockage, id, octets });
      await rechargerFilms();
      annoncer("Jaquette changée.");
      // Retour à la fiche du film, en haut de la page.
      await naviguer(lienFilm(id));
    } catch (erreur) {
      boutonEnregistrer.disabled = false;
      boutonEnregistrer.textContent = "Enregistrer cette jaquette";
      annoncer(messageErreur(erreur), { erreur: true });
    }
  });

  if (film.tmdb && etat.tmdb) {
    etat.tmdb.affiches(film.tmdb).then((reponse) => {
      const affiches = affichesProposees(reponse);
      if (!affiches.length) {
        zoneAffiches.replaceChildren(el("p", { classe: "aide" }, "Aucune affiche sur TMDB pour ce film."));
        return;
      }
      grille = grilleAffiches(affiches, null, (chemin) => {
        choix = { chemin };
        apercuPhoto.hidden = true;
        boutonEnregistrer.disabled = false;
      });
      zoneAffiches.replaceChildren(
        el("p", { classe: "aide" }, `${affiches.length} affiche${affiches.length > 1 ? "s" : ""} sur TMDB : françaises, puis anglaises, la meilleure résolution d'abord.`),
        grille.element);
    }).catch((erreur) => {
      zoneAffiches.replaceChildren(el("p", { classe: "aide" }, messageErreur(erreur)));
    });
  } else if (!film.tmdb) {
    zoneAffiches.replaceChildren(el("p", { classe: "aide" }, "Ce film a été saisi à la main : seule une photo est possible."));
  } else {
    zoneAffiches.replaceChildren(el("p", { classe: "aide" }, "Enregistre ta clé TMDB dans les Réglages pour voir les affiches."));
  }

  ajouterA(page,
    el("h1", { classe: "film-titre" }, "Changer la jaquette"),
    el("p", { classe: "film-infos" }, film.titre),
    el("div", { classe: "jaquette-actuelle" }, jaquette(entree, "jaquette jaquette--apercu"),
      el("div", {}, el("p", { classe: "aide" }, "Jaquette actuelle"),
        el("label", { for: "photo-jaquette", classe: "bouton bouton--discret" }, icone("photo"), "Photo du boîtier"), fichier)),
    apercuPhoto,
    el("fieldset", { classe: "groupe-filtres" }, el("legend", {}, "Affiches TMDB"), zoneAffiches),
    boutonEnregistrer);
  return page;
}

// ---------------------------------------------------------------------------
// Écran : importer une liste de films
// ---------------------------------------------------------------------------

const EXEMPLE_IMPORT = "Pulp Fiction (1994) ; 4K\nLa Grande Vadrouille (1966) ; Blu-ray";

function ecranImport() {
  const page = el("section", { classe: "page" },
    el("div", { classe: "barre-film barre-film--fixe" }, boutonRetour()),
    el("h1", { classe: "film-titre" }, "Importer une liste"));
  if (!etat.tmdb) {
    ajouterA(page, el("div", { classe: "carte-info" },
      el("p", {}, "L'import retrouve les films sur TMDB : enregistre d'abord ta clé TMDB dans les réglages."),
      el("a", { classe: "bouton bouton--principal", href: "#/reglages" }, "Ouvrir les réglages")));
    return page;
  }
  etat.import ??= { texte: "", lignes: [] };
  const zone = el("textarea", {
    classe: "champ import__texte", rows: 10, placeholder: EXEMPLE_IMPORT, "aria-label": "Liste des films",
    valeur: etat.import.texte,
  });
  zone.addEventListener("input", () => { etat.import.texte = zone.value; });

  let statut = "pas-vu";
  const pastillesStatut = STATUTS.map((s) => el("button", {
    type: "button", classe: "pastille", "aria-pressed": String(s.valeur === statut),
    onclick: () => {
      statut = s.valeur;
      pastillesStatut.forEach((p, i) => p.setAttribute("aria-pressed", String(STATUTS[i].valeur === statut)));
    },
  }, s.libelle));

  const boutonAnalyser = el("button", { type: "button", classe: "bouton bouton--principal bouton--large" }, "Retrouver les films");
  const liste = el("ol", { classe: "import-liste" });
  const etatImport = el("p", { classe: "etat-reglage", role: "status", hidden: true });
  const boutonImporter = el("button", { type: "button", classe: "bouton bouton--principal bouton--large", hidden: true });

  const dejaPresents = () => new Set(etat.entrees.map((e) => e.film.tmdb).filter(Boolean));
  const aImporter = () => etat.import.lignes.filter((l) => l.choisi >= 0 && l.formats.length && !l.present && l.etat !== "ajoute");

  function majBoutonImporter() {
    const nombre = aImporter().length;
    boutonImporter.hidden = !etat.import.lignes.length;
    boutonImporter.disabled = !nombre;
    boutonImporter.textContent = nombre ? `Importer ${nombre} film${nombre > 1 ? "s" : ""}` : "Rien à importer";
  }

  function ligneElement(ligne) {
    const resultat = ligne.resultats[ligne.choisi];
    const presents = dejaPresents();
    ligne.present = Boolean(resultat && presents.has(resultat.id));
    const etiquette = ligne.etat === "ajoute" ? ["Ajouté", "ok"]
      : ligne.etat === "erreur" ? [ligne.message, "erreur"]
        : ligne.present ? ["Déjà dans ta collection", "info"]
          : !ligne.resultats.length ? ["Introuvable sur TMDB", "erreur"]
            : ligne.choisi < 0 ? ["Ne sera pas importé", "info"]
              : !ligne.formats.length ? ["Format manquant", "erreur"] : ["Prêt", "pret"];
    const choixResultat = ligne.resultats.length ? el("select", {
      classe: "champ import__choix", "aria-label": `Film trouvé pour « ${ligne.titre} »`,
      disabled: ligne.etat === "ajoute",
      onchange: (e) => {
        ligne.choisi = Number(e.target.value);
        ligne.element.replaceWith(ligneElement(ligne));
        majBoutonImporter();
      },
    }, ligne.resultats.slice(0, 8).map((r, i) => el("option", { value: String(i), selected: i === ligne.choisi },
      `${r.title}${r.release_date ? ` (${r.release_date.slice(0, 4)})` : ""}${r.original_title && r.original_title !== r.title ? ` – ${r.original_title}` : ""}`)),
    el("option", { value: "-1", selected: ligne.choisi < 0 }, "Ne pas importer")) : null;
    ligne.element = el("li", { classe: "import-ligne" },
      resultat?.poster_path
        ? el("img", { classe: "resultat__affiche", src: urlImage(resultat.poster_path, "w92"), alt: "", loading: "lazy" })
        : el("span", { classe: "resultat__affiche resultat__affiche--vide" }),
      el("div", { classe: "import-ligne__textes" },
        el("span", { classe: "import-ligne__source" }, ligne.source),
        choixResultat,
        el("span", { classe: "import-ligne__infos" },
          ligne.formats.map(libelleFormat).join(" + ") || "Format ?",
          el("span", { classe: `import-ligne__etat import-ligne__etat--${etiquette[1]}` }, etiquette[0]))));
    return ligne.element;
  }

  function afficherLignes() {
    liste.replaceChildren(...etat.import.lignes.map(ligneElement));
    majBoutonImporter();
  }

  boutonAnalyser.addEventListener("click", async () => {
    const lignes = zone.value.split("\n").map((source) => ({ source: source.trim(), ...lireLigneImport(source) }))
      .filter((l) => l.titre);
    if (!lignes.length) { afficherEtat(etatImport, "Colle d'abord ta liste, un film par ligne.", "erreur"); return; }
    boutonAnalyser.disabled = true;
    etat.import.lignes = [];
    liste.replaceChildren();
    let numero = 0;
    for (const ligne of lignes) {
      numero++;
      afficherEtat(etatImport, `Recherche ${numero} sur ${lignes.length} : ${ligne.titre}…`, "attente");
      try {
        let resultats = await etat.tmdb.rechercher(ligne.titre, ligne.annee);
        if (!resultats.length && ligne.annee) resultats = await etat.tmdb.rechercher(ligne.titre);
        Object.assign(ligne, { resultats, choisi: choisirResultat(resultats, ligne.titre, ligne.annee), etat: null });
      } catch (erreur) {
        Object.assign(ligne, { resultats: [], choisi: -1, etat: "erreur", message: messageErreur(erreur) });
      }
      etat.import.lignes.push(ligne);
      liste.append(ligneElement(ligne));
    }
    majBoutonImporter();
    const introuvables = etat.import.lignes.filter((l) => !l.resultats.length).length;
    afficherEtat(etatImport, `${lignes.length} ligne${lignes.length > 1 ? "s" : ""} analysée${lignes.length > 1 ? "s" : ""}${introuvables ? `, ${introuvables} introuvable${introuvables > 1 ? "s" : ""}` : ""}. Vérifie chaque film (le menu permet d'en choisir un autre), puis importe.`, introuvables ? "info" : "ok");
    boutonAnalyser.disabled = false;
  });

  boutonImporter.addEventListener("click", async () => {
    if (!pretPourEcrire()) return;
    const liste = aImporter();
    if (!liste.length) return;
    boutonImporter.disabled = true;
    boutonAnalyser.disabled = true;
    // Garde l'écran allumé pendant l'import, si le téléphone le permet.
    let verrou = null;
    try { verrou = await navigator.wakeLock?.request("screen"); } catch { verrou = null; }
    await synchroniser();
    const existants = new Set(etat.entrees.map((e) => e.id));
    let faits = 0;
    let echecs = 0;
    for (const ligne of liste) {
      afficherEtat(etatImport, `Import ${faits + echecs + 1} sur ${liste.length} : ${ligne.titre}… Garde l'application ouverte.`, "attente");
      try {
        const details = await etat.tmdb.details(ligne.resultats[ligne.choisi].id);
        const chemin = afficheParDefaut(details);
        const octets = chemin ? await telechargerAffiche(chemin) : null;
        const fiche = ficheDepuisTmdb(details, { formats: ligne.formats, statut, date: dateDuJour(), jaquette: octets ? "jaquette.jpg" : null });
        const id = identifiant(fiche.titre, fiche.annee, existants);
        existants.add(id);
        await ajouter({ github: etat.github, stockage: etat.stockage, film: { id, ...fiche }, jaquette: octets, tmdb: details });
        ligne.etat = "ajoute";
        faits++;
      } catch (erreur) {
        ligne.etat = "erreur";
        ligne.message = messageErreur(erreur);
        echecs++;
      }
      ligne.element.replaceWith(ligneElement(ligne));
    }
    try { await verrou?.release(); } catch { /* déjà relâché */ }
    await rechargerFilms();
    majBoutonImporter();
    boutonAnalyser.disabled = false;
    afficherEtat(etatImport, `${faits} film${faits > 1 ? "s" : ""} importé${faits > 1 ? "s" : ""}${echecs ? `, ${echecs} en erreur (relance l'import pour les reprendre)` : ""}.`, echecs ? "erreur" : "ok");
    if (faits) annoncer(`${faits} film${faits > 1 ? "s" : ""} ajouté${faits > 1 ? "s" : ""} à ta collection.`);
  });

  ajouterA(page,
    el("p", { classe: "aide" }, "Un film par ligne : le titre, l'année entre parenthèses (conseillé), puis le format après un point-virgule (4K, Blu-ray ou DVD). La jaquette retenue en France est choisie d'office ; tu pourras la changer depuis la fiche du film."),
    zone,
    el("fieldset", { classe: "groupe-filtres" }, el("legend", {}, "Statut pour tous ces films"), el("div", { classe: "pastilles" }, pastillesStatut)),
    boutonAnalyser, etatImport, liste, boutonImporter);
  if (etat.import.lignes.length) afficherLignes();
  return page;
}

// ---------------------------------------------------------------------------
// Écran : saisie manuelle (film introuvable sur TMDB, ou TMDB indisponible)
// ---------------------------------------------------------------------------

// Réduit une photo (JPEG, 1 000 px au plus sur le grand côté).
async function reduireImage(fichier, cote = 1000) {
  const image = await createImageBitmap(fichier);
  const echelle = Math.min(1, cote / Math.max(image.width, image.height));
  const toile = document.createElement("canvas");
  toile.width = Math.round(image.width * echelle);
  toile.height = Math.round(image.height * echelle);
  toile.getContext("2d").drawImage(image, 0, 0, toile.width, toile.height);
  image.close?.();
  const blob = await new Promise((resoudre) => toile.toBlob(resoudre, "image/jpeg", 0.86));
  return new Uint8Array(await blob.arrayBuffer());
}

function ecranSaisieManuelle() {
  const champ = (nom, libelle, attributs = {}, balise = "input") => {
    const saisie = el(balise, { classe: "champ", name: nom, id: `saisie-${nom}`, ...attributs });
    return { saisie, bloc: el("div", { classe: "formulaire__ligne" }, el("label", { for: `saisie-${nom}` }, libelle), saisie) };
  };
  const champs = {
    titre: champ("titre", "Titre *", { required: true, autocomplete: "off" }),
    titreOriginal: champ("titreOriginal", "Titre original", { autocomplete: "off" }),
    annee: champ("annee", "Année", { inputmode: "numeric", maxlength: 4 }),
    duree: champ("duree", "Durée (en minutes)", { inputmode: "numeric", maxlength: 3 }),
    realisateurs: champ("realisateurs", "Réalisateur(s), séparés par des virgules"),
    scenaristes: champ("scenaristes", "Scénariste(s), séparés par des virgules"),
    compositeurs: champ("compositeurs", "Compositeur(s) de la musique, séparés par des virgules"),
    acteurs: champ("acteurs", "Acteurs principaux, un par ligne : « Nom (rôle) »", { rows: 4 }, "textarea"),
    genres: champ("genres", "Genres, séparés par des virgules"),
    saga: champ("saga", "Saga"),
    synopsis: champ("synopsis", "Synopsis", { rows: 5 }, "textarea"),
  };

  let photo = null;
  const apercu = el("div", { classe: "jaquette jaquette--apercu jaquette--vide" }, el("span", { classe: "jaquette__titre" }, "Pas de jaquette"));
  const fichier = el("input", { type: "file", accept: "image/*", classe: "visuellement-cache", id: "saisie-photo" });
  fichier.addEventListener("change", async () => {
    const choisi = fichier.files?.[0];
    if (!choisi) return;
    try {
      photo = await reduireImage(choisi);
      const url = URL.createObjectURL(new Blob([photo], { type: "image/jpeg" }));
      apercu.replaceChildren(el("img", { src: url, alt: "" }));
      apercu.classList.remove("jaquette--vide");
    } catch {
      annoncer("Cette image n'a pas pu être lue.", { erreur: true });
    }
  });

  const choix = choixFormatsEtStatut();
  const aide = el("p", { classe: "aide" }, "Il faut au moins un titre et un format.");
  const boutonAjouter = el("button", { type: "submit", classe: "bouton bouton--principal bouton--large", disabled: true }, "Ajouter à ma collection");
  const majBouton = () => {
    const pret = champs.titre.saisie.value.trim() && choix.formats.size;
    boutonAjouter.disabled = !pret;
    aide.hidden = Boolean(pret);
  };
  choix.siChange = majBouton;
  champs.titre.saisie.addEventListener("input", majBouton);

  const formulaire = el("form", { classe: "formulaire", novalidate: true },
    el("div", { classe: "formulaire__photo" }, apercu,
      el("label", { for: "saisie-photo", classe: "bouton bouton--discret" }, icone("photo"), "Photo de la jaquette"), fichier),
    Object.values(champs).map((c) => c.bloc), choix.elements, aide, boutonAjouter);

  formulaire.addEventListener("submit", async (evenement) => {
    evenement.preventDefault();
    if (boutonAjouter.disabled || !pretPourEcrire()) return;
    boutonAjouter.disabled = true;
    boutonAjouter.textContent = "Ajout en cours…";
    try {
      await synchroniser();
      const valeurs = Object.fromEntries(Object.entries(champs).map(([nom, c]) => [nom, c.saisie.value]));
      const fiche = ficheManuelle({
        ...valeurs, formats: FORMATS.map((x) => x.valeur).filter((v) => choix.formats.has(v)), statut: choix.statut,
      });
      const id = identifiant(fiche.titre, fiche.annee, new Set(etat.entrees.map((e) => e.id)));
      const film = { id, ...fiche, jaquette: photo ? "jaquette.jpg" : null };
      await ajouter({ github: etat.github, stockage: etat.stockage, film, jaquette: photo });
      await rechargerFilms();
      annoncer(`« ${film.titre} » ajouté à ta collection.`);
      naviguer(lienFilm(id));
    } catch (erreur) {
      boutonAjouter.disabled = false;
      boutonAjouter.textContent = "Ajouter à ma collection";
      annoncer(messageErreur(erreur), { erreur: true });
    }
  });

  return el("section", { classe: "page" },
    el("div", { classe: "barre-film barre-film--fixe" }, boutonRetour()),
    el("h1", { classe: "film-titre" }, "Saisir un film à la main"),
    formulaire);
}

// ---------------------------------------------------------------------------
// Écran : réglages
// ---------------------------------------------------------------------------

// Message d'état sous un réglage : bien visible, avec une icône et une couleur selon le résultat.
// type : "ok", "erreur", "attente" ou "info".
function afficherEtat(zone, texte, type = "info") {
  const nomsIcones = { ok: "coche", erreur: "croix", attente: "horloge", info: null };
  zone.className = `etat-reglage etat-reglage--${type}`;
  zone.replaceChildren(nomsIcones[type] ? icone(nomsIcones[type]) : "", el("span", {}, texte));
  zone.hidden = false;
}

function ecranReglages() {
  const page = el("section", { classe: "page" }, enteteSimple("Réglages"));

  // Connexion à GitHub.
  const champProprietaire = el("input", { classe: "champ", id: "depot-proprietaire", autocomplete: "off", autocapitalize: "off" });
  const champDepot = el("input", { classe: "champ", id: "depot-nom", autocomplete: "off", autocapitalize: "off" });
  const champJeton = el("input", {
    classe: "champ", id: "jeton-github", type: "password", autocomplete: "off", placeholder: "github_pat_…",
  });
  const etatGitHub = el("p", { classe: "etat-reglage", role: "status", hidden: true });
  (async () => {
    const depot = (await etat.stockage.lireMeta("depot")) ?? DEPOT_PAR_DEFAUT;
    champProprietaire.value = depot.proprietaire;
    champDepot.value = depot.nom;
    if (await etat.stockage.lireMeta("jetonGitHub")) {
      champJeton.placeholder = "Jeton enregistré (laisser vide pour le garder)";
      afficherEtat(etatGitHub, `Connecté à ${depot.proprietaire}/${depot.nom}.`, "ok");
    }
  })();
  const boutonGitHub = el("button", { type: "button", classe: "bouton bouton--principal" }, "Enregistrer et tester");
  boutonGitHub.addEventListener("click", async () => {
    const depot = { proprietaire: champProprietaire.value.trim(), nom: champDepot.value.trim() };
    const jeton = champJeton.value.trim() || await etat.stockage.lireMeta("jetonGitHub");
    if (!depot.proprietaire || !depot.nom || !jeton) {
      afficherEtat(etatGitHub, "Il faut le propriétaire, le nom du dépôt et le jeton.", "erreur");
      return;
    }
    boutonGitHub.disabled = true;
    afficherEtat(etatGitHub, "Vérification…", "attente");
    try {
      const client = creerClientGitHub({ proprietaire: depot.proprietaire, depot: depot.nom, jeton });
      const infos = await client.verifier();
      const ancien = await etat.stockage.lireMeta("depot");
      await etat.stockage.ecrireMeta("depot", depot);
      await etat.stockage.ecrireMeta("jetonGitHub", jeton);
      // Autre dépôt qu'avant : on repart de zéro.
      if (ancien && (ancien.proprietaire !== depot.proprietaire || ancien.nom !== depot.nom)) {
        await etat.stockage.viderFilms();
        await etat.stockage.supprimerMeta("dernierCommit");
        await rechargerFilms();
      }
      await chargerReglages();
      champJeton.value = "";
      champJeton.placeholder = "Jeton enregistré (laisser vide pour le garder)";
      afficherEtat(etatGitHub, `Connecté à ${infos.nomComplet}${infos.prive ? " (privé)" : " — attention, ce dépôt est public !"}.`, "ok");
      await synchroniser({ forcer: true, silencieux: false });
    } catch (erreur) {
      afficherEtat(etatGitHub, erreur instanceof ErreurGitHub ? erreur.message : messageErreur(erreur), "erreur");
    } finally {
      boutonGitHub.disabled = false;
    }
  });
  const boutonOublierGitHub = el("button", { type: "button", classe: "bouton bouton--discret" }, "Oublier le jeton");
  boutonOublierGitHub.addEventListener("click", async () => {
    if (!confirm("Oublier le jeton GitHub ? La collection restera affichée, mais plus rien ne pourra être modifié.")) return;
    await etat.stockage.supprimerMeta("jetonGitHub");
    await chargerReglages();
    champJeton.placeholder = "github_pat_…";
    afficherEtat(etatGitHub, "Jeton oublié.", "info");
  });

  // Clé TMDB.
  const champTmdb = el("input", { classe: "champ", id: "cle-tmdb", type: "password", autocomplete: "off" });
  const etatTmdb = el("p", { classe: "etat-reglage", role: "status", hidden: true });
  (async () => {
    if (await etat.stockage.lireMeta("cleTmdb")) {
      champTmdb.placeholder = "Clé enregistrée (laisser vide pour la garder)";
      afficherEtat(etatTmdb, "Clé TMDB enregistrée.", "ok");
    }
  })();
  const boutonTmdb = el("button", { type: "button", classe: "bouton bouton--principal" }, "Enregistrer et tester");
  boutonTmdb.addEventListener("click", async () => {
    const cle = champTmdb.value.trim() || await etat.stockage.lireMeta("cleTmdb");
    if (!cle) { afficherEtat(etatTmdb, "Colle d'abord ta clé TMDB.", "erreur"); return; }
    boutonTmdb.disabled = true;
    afficherEtat(etatTmdb, "Vérification…", "attente");
    try {
      await creerClientTmdb({ cle }).verifier();
      await etat.stockage.ecrireMeta("cleTmdb", cle);
      await chargerReglages();
      champTmdb.value = "";
      champTmdb.placeholder = "Clé enregistrée (laisser vide pour la garder)";
      afficherEtat(etatTmdb, "Clé TMDB valide et enregistrée.", "ok");
      annoncer("Clé TMDB valide et enregistrée.");
    } catch (erreur) {
      afficherEtat(etatTmdb, messageErreur(erreur), "erreur");
    } finally {
      boutonTmdb.disabled = false;
    }
  });

  // Synchronisation.
  const etatSynchro = el("p", { classe: "etat-reglage", role: "status", hidden: true });
  const majEtatSynchro = () => {
    if (etat.erreurSynchro) afficherEtat(etatSynchro, `Dernière tentative en erreur : ${etat.erreurSynchro}`, "erreur");
    else if (etat.derniereSynchro) {
      afficherEtat(etatSynchro, `Dernière synchronisation à ${etat.derniereSynchro.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.`, "ok");
    } else afficherEtat(etatSynchro, "Pas encore synchronisé depuis l'ouverture.", "info");
  };
  majEtatSynchro();
  const boutonSynchro = el("button", { type: "button", classe: "bouton bouton--principal" }, "Synchroniser maintenant");
  boutonSynchro.addEventListener("click", async () => {
    if (!etat.github) { afficherEtat(etatSynchro, "Connecte d'abord l'application à GitHub.", "erreur"); return; }
    boutonSynchro.disabled = true;
    await synchroniser({ forcer: true, silencieux: false });
    boutonSynchro.disabled = false;
    majEtatSynchro();
  });

  // Compléter les fiches ajoutées avant que l'application ne garde toute la réponse de TMDB.
  const aCompleter = () => etat.entrees.filter((e) => e.film.tmdb && !e.aTmdb);
  const etatCompletion = el("p", { classe: "etat-reglage", role: "status", hidden: true });
  const boutonCompleter = el("button", { type: "button", classe: "bouton bouton--principal" }, "Compléter les fiches");
  const majCompletion = () => {
    const nombre = aCompleter().length;
    boutonCompleter.disabled = !nombre;
    if (!nombre) afficherEtat(etatCompletion, "Toutes les fiches sont complètes.", "ok");
    else afficherEtat(etatCompletion, `${nombre} fiche${nombre > 1 ? "s" : ""} à compléter.`, "info");
  };
  majCompletion();
  boutonCompleter.addEventListener("click", async () => {
    if (!pretPourEcrire()) return;
    if (!etat.tmdb) { afficherEtat(etatCompletion, "Enregistre d'abord ta clé TMDB.", "erreur"); return; }
    boutonCompleter.disabled = true;
    await synchroniser();
    const liste = aCompleter();
    let faits = 0;
    const echecs = [];
    for (const entree of liste) {
      afficherEtat(etatCompletion, `Complétion de « ${entree.film.titre} » (${faits + 1} sur ${liste.length})…`, "attente");
      try {
        const details = await etat.tmdb.details(entree.film.tmdb);
        await completerDepuisTmdb({
          github: etat.github, stockage: etat.stockage, id: entree.id, details,
          completer: (film) => completerFiche(film, details),
        });
        faits++;
      } catch (erreur) {
        echecs.push(`${entree.film.titre} (${messageErreur(erreur)})`);
      }
    }
    await rechargerFilms();
    if (echecs.length) afficherEtat(etatCompletion, `${faits} fiche${faits > 1 ? "s" : ""} complétée${faits > 1 ? "s" : ""}. Échec : ${echecs.join(", ")}.`, "erreur");
    else {
      afficherEtat(etatCompletion, `${faits} fiche${faits > 1 ? "s" : ""} complétée${faits > 1 ? "s" : ""}.`, "ok");
      annoncer("Fiches complétées.");
    }
    boutonCompleter.disabled = !aCompleter().length;
  });

  const ligne = (libelle, saisie) => el("div", { classe: "formulaire__ligne" }, el("label", { for: saisie.id }, libelle), saisie);

  ajouterA(page, 
    el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, "Connexion à GitHub"),
      el("p", { classe: "aide" }, "Le dépôt privé qui contient tes films, et un jeton limité à ce dépôt (permission « Contents » en lecture et écriture)."),
      ligne("Propriétaire", champProprietaire), ligne("Dépôt", champDepot), ligne("Jeton", champJeton),
      el("div", { classe: "bloc__actions" }, boutonOublierGitHub, boutonGitHub), etatGitHub),
    el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, "Clé TMDB"),
      el("p", { classe: "aide" }, "Sert à retrouver les films quand tu en ajoutes un. Sur themoviedb.org : Paramètres → API. La « clé d'API » ou le « jeton d'accès en lecture » conviennent."),
      ligne("Clé", champTmdb),
      el("div", { classe: "bloc__actions" }, boutonTmdb), etatTmdb),
    el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, "Fiches des films"),
      el("p", { classe: "aide" }, "Ajoute aux films déjà enregistrés les informations qui leur manquent (titre anglais, pays, scénario, musique…) et toute la réponse de TMDB. Ton statut, ta critique, tes formats et ta jaquette ne sont pas touchés."),
      el("div", { classe: "bloc__actions" }, boutonCompleter), etatCompletion),
    el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, "Synchronisation"),
      el("p", { classe: "aide" }, "Automatique à l'ouverture et à chaque retour dans l'application."),
      el("div", { classe: "bloc__actions" }, boutonSynchro), etatSynchro),
    el("section", { classe: "bloc" },
      el("h2", { classe: "bloc__titre" }, "À propos"),
      el("p", { classe: "aide" }, `Nestflix ${VERSION} · ${etat.entrees.length} film${etat.entrees.length > 1 ? "s" : ""} dans la collection.`),
      el("p", { classe: "aide" }, "Les fiches et les affiches viennent de TMDB (The Movie Database). Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB.")));
  return page;
}

// ---------------------------------------------------------------------------
// Démarrage
// ---------------------------------------------------------------------------

function enregistrerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const avaitUnControleur = Boolean(navigator.serviceWorker.controller);
  let rechargement = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // Une nouvelle version vient de s'installer : on recharge pour l'utiliser.
    if (!avaitUnControleur || rechargement) return;
    rechargement = true;
    location.reload();
  });
  navigator.serviceWorker.register("sw.js").then((inscription) => {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") inscription.update().catch(() => {});
    });
  }).catch(() => {});
}

async function demarrer() {
  // C'est l'application qui décide où placer la page à chaque écran, pas le navigateur.
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  etat.stockage = await ouvrirStockage();
  await chargerReglages();
  await rechargerFilms();
  await prechargerJaquettes();
  navigator.storage?.persist?.().catch(() => {});
  initialiserHistorique();
  window.addEventListener("online", () => { majBadges(); synchroniser(); });
  window.addEventListener("offline", majBadges);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") synchroniser();
  });
  majBadges();
  await afficher();
  chargerJaquettesManquantes();
  synchroniser();
  enregistrerServiceWorker();
}

demarrer().catch((erreur) => {
  vue().replaceChildren(el("p", { classe: "vide" }, `Impossible de démarrer : ${erreur.message}`));
});
