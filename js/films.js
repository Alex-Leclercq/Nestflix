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
// Classement à l'ouverture, et celui où ramène le retour depuis un autre classement.
export const CLASSEMENT_PAR_DEFAUT = "titre";

// Bornes du curseur de durée (en minutes). Durée maximale au bout droit : pas de limite haute ;
// durée minimale au bout gauche : pas de limite basse.
export const DUREE_SANS_LIMITE = 185;
export const DUREE_MIN_SANS_LIMITE = 60;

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

// Noms des pays en français (« FR » → « France »).
const nomsPays = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["fr"], { type: "region" }) : null;
const nomPays = (code, nomAnglais) => {
  try { return nomsPays?.of(code) ?? nomAnglais ?? code; } catch { return nomAnglais ?? code; }
};

// Titre anglais : la traduction anglaise de TMDB (américaine de préférence), sinon le titre original
// d'un film tourné en anglais.
function titreAnglaisTmdb(details) {
  const anglaises = (details.translations?.translations ?? []).filter((t) => t.iso_639_1 === "en" && texteOuNull(t.data?.title));
  const choisie = anglaises.find((t) => t.iso_3166_1 === "US") ?? anglaises.find((t) => t.iso_3166_1 === "GB") ?? anglaises[0];
  if (choisie) return choisie.data.title.trim();
  return details.original_language === "en" ? texteOuNull(details.original_title) : null;
}

// Classification française (« U », « 12 », « 16 »…), d'après les dates de sortie en France.
function classificationTmdb(details) {
  const france = (details.release_dates?.results ?? []).find((r) => r.iso_3166_1 === "FR");
  const sorties = [...(france?.release_dates ?? [])].sort((a, b) => (a.type ?? 9) - (b.type ?? 9));
  return texteOuNull(sorties.map((r) => r.certification).find((c) => texteOuNull(c)));
}

// Bande-annonce : une vidéo YouTube de TMDB, en français de préférence, officielle de préférence.
export function bandeAnnonceTmdb(details) {
  const videos = (details.videos?.results ?? []).filter((v) => v.site === "YouTube" && /^[\w-]{6,20}$/.test(v.key ?? ""));
  const score = (v) => (v.iso_639_1 === "fr" ? 0 : v.iso_639_1 === "en" ? 2 : 4)
    + (v.type === "Trailer" ? 0 : v.type === "Teaser" ? 1 : 3) * 10 + (v.official ? 0 : 1);
  const meilleure = [...videos].sort((a, b) => score(a) - score(b))[0];
  return meilleure ? `https://www.youtube.com/watch?v=${meilleure.key}` : null;
}

// Seules les adresses YouTube de bande-annonce sont acceptées pour être ouvertes.
export const lienBandeAnnonceValide = (adresse) => /^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{6,20}$/.test(adresse ?? "");

// « 12 » → « Interdit aux moins de 12 ans », « U » → « Tous publics ».
export function libelleClassification(code) {
  if (!code) return "";
  if (/^(u|tp|tous publics?)$/i.test(code)) return "Tous publics";
  const age = /(\d{1,2})/.exec(code);
  return age ? `Interdit aux moins de ${age[1]} ans` : code;
}
export function pastilleClassification(code) {
  if (!code) return "";
  if (/^(u|tp|tous publics?)$/i.test(code)) return "TP";
  const age = /(\d{1,2})/.exec(code);
  return age ? `-${age[1]}` : code;
}

// Niveau d'âge d'une classification, pour le filtre et les couleurs : « tp », « 10 », « 12 », « 16 »,
// « 18 », ou null (pas de classification, ou une valeur inconnue).
export const NIVEAUX_AGE = ["tp", "10", "12", "16", "18"];
export function niveauAge(code) {
  const pastille = pastilleClassification(code);
  const niveau = pastille === "TP" ? "tp" : pastille.replace("-", "");
  return NIVEAUX_AGE.includes(niveau) ? niveau : null;
}
// Niveaux présents dans la collection, du plus doux au plus strict.
export const agesPresents = (films) => {
  const presents = new Set(films.map((f) => niveauAge(f.classification)));
  return NIVEAUX_AGE.filter((niveau) => presents.has(niveau));
};
export const libelleNiveauAge = (niveau) => (niveau === "tp" ? "TP" : `-${niveau}`);

// Date de sortie retenue : la première sortie au cinéma dans le monde, tous pays confondus, d'après les dates
// de sortie par pays de TMDB (en salles, y compris une sortie limitée). Les festivals, avant-premières et
// sorties en vidéo ne comptent pas. À défaut, la date principale de TMDB. Renvoie « AAAA-MM-JJ » ou null.
export function premiereSortieCinema(details) {
  const enSalles = (details.release_dates?.results ?? []).flatMap((pays) => pays.release_dates ?? [])
    .filter((s) => s.type === 2 || s.type === 3)
    .map((s) => String(s.release_date ?? "").slice(0, 10))
    .filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))
    .sort();
  return enSalles[0] ?? (/^\d{4}-\d{2}-\d{2}$/.test(details.release_date ?? "") ? details.release_date : null);
}

// Fiche à partir de la réponse TMDB « /movie/{id}?append_to_response=credits,images,videos,release_dates,translations ».
// Tout ce qui vient de TMDB est recopié : la collection n'en dépend plus ensuite.
export function ficheDepuisTmdb(details, { formats = [], statut = "pas-vu", date = dateDuJour(), jaquette = null } = {}) {
  const titre = texteOuNull(details.title) ?? texteOuNull(details.original_title) ?? "Sans titre";
  const original = texteOuNull(details.original_title);
  const dateSortie = premiereSortieCinema(details);
  const annee = dateSortie ? Number(dateSortie.slice(0, 4)) : null;
  const equipe = details.credits?.crew ?? [];
  const noms = (filtre) => [...new Set(equipe.filter(filtre).map((p) => p.name))];
  const realisateurs = noms((p) => p.job === "Director");
  // Scénario : scénaristes d'abord, puis les auteurs de l'histoire ou du livre adapté.
  const ordreEcriture = (p) => ({ Screenplay: 0, Writer: 1, Story: 2, Novel: 3 }[p.job] ?? 4);
  const scenaristes = [...new Set(equipe.filter((p) => p.department === "Writing")
    .sort((a, b) => ordreEcriture(a) - ordreEcriture(b)).map((p) => p.name))];
  const compositeurs = noms((p) => p.job === "Original Music Composer" || p.job === "Music");
  const acteurs = [...(details.credits?.cast ?? [])]
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .slice(0, 8)
    .map((p) => ({ nom: p.name, role: texteOuNull(p.character) }));
  return {
    titre,
    titreOriginal: original && !memeTitre(original, titre) ? original : null,
    titreAnglais: titreAnglaisTmdb(details),
    annee,
    dateSortie,
    pays: (details.production_countries ?? []).map((p) => nomPays(p.iso_3166_1, p.name)),
    classification: classificationTmdb(details),
    duree: details.runtime > 0 ? details.runtime : null,
    realisateurs,
    scenaristes,
    compositeurs,
    acteurs,
    genres: (details.genres ?? []).map((g) => g.name),
    saga: texteOuNull(details.belongs_to_collection?.name),
    slogan: texteOuNull(details.tagline),
    synopsis: texteOuNull(details.overview),
    bandeAnnonce: bandeAnnonceTmdb(details),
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
// Ordre : l'affiche retenue pour la France en tête, puis françaises, anglaises (américaines comprises), puis sans texte, puis les autres langues ;
// dans chaque langue, la meilleure résolution d'abord (les doublons d'une même affiche se suivent ainsi
// de la plus nette à la moins nette), puis les mieux notées.
// Chaque affiche : { chemin, langue, largeur, hauteur, retenue } (retenue : celle choisie par TMDB pour la France).
export function affichesProposees(details) {
  const rang = (langue) => ({ fr: 0, en: 1, null: 2 }[String(langue)] ?? 3);
  const affiches = [...(details.images?.posters ?? [])]
    .sort((a, b) => rang(a.iso_639_1) - rang(b.iso_639_1)
      || (b.width ?? 0) - (a.width ?? 0)
      || (b.vote_average ?? 0) - (a.vote_average ?? 0))
    .map((a) => ({
      chemin: a.file_path, langue: a.iso_639_1 ?? null, largeur: a.width ?? null, hauteur: a.height ?? null,
      retenue: a.file_path === details.poster_path,
    }));
  // L'affiche retenue pour la France (« Choix France ») passe toujours en premier, quelle que soit sa résolution.
  if (details.poster_path) {
    const position = affiches.findIndex((a) => a.retenue);
    const retenue = position >= 0 ? affiches.splice(position, 1)[0]
      : { chemin: details.poster_path, langue: "fr", largeur: null, hauteur: null, retenue: true };
    affiches.unshift(retenue);
  }
  return affiches;
}

// Largeur en dessous de laquelle une affiche sera moins nette que les autres (l'appli enregistre 780 pixels).
export const LARGEUR_CONSEILLEE = 780;

// Jaquette choisie par défaut : l'affiche retenue en France par TMDB, sinon la première proposée
// (la française de meilleure résolution).
export function afficheParDefaut(details) {
  return details.poster_path ?? affichesProposees(details)[0]?.chemin ?? null;
}

// Une ligne d'import : « Pulp Fiction (1994) ; 4K », « Le Corniaud ; 1965 ; Blu-ray », « Titanic	1997	4K »…
// Séparateurs acceptés : point-virgule, tabulation, barre verticale. Renvoie null pour une ligne vide.
export function lireLigneImport(ligne) {
  const morceaux = String(ligne).split(/[;\t|]/).map((m) => m.trim()).filter(Boolean);
  if (!morceaux.length) return null;
  let titre = morceaux.shift().replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "");
  let annee = null;
  const formats = new Set();
  const lireFormats = (texte) => {
    const t = normaliser(texte);
    if (/\b(4k|uhd)\b/.test(t)) formats.add("4k");
    if (/blu[\s-]?ray|\bbr\b|\bbd\b/.test(t)) formats.add("bluray");
    if (/\bdvd\b/.test(t)) formats.add("dvd");
  };
  const anneeTitre = /\s*\((\d{4})\)\s*$/.exec(titre);
  if (anneeTitre) {
    annee = Number(anneeTitre[1]);
    titre = titre.slice(0, anneeTitre.index).trim();
  }
  for (const morceau of morceaux) {
    if (/^\d{4}$/.test(morceau)) annee = Number(morceau);
    else lireFormats(morceau);
  }
  return { titre, annee, formats: FORMATS.map((f) => f.valeur).filter((v) => formats.has(v)) };
}

// Meilleur résultat de recherche TMDB pour un titre et une année : même année d'abord, puis titre identique
// (français ou original), puis l'ordre de TMDB (le plus pertinent). Renvoie l'indice, ou -1 s'il n'y a rien.
export function choisirResultat(resultats, titre, annee = null) {
  if (!resultats.length) return -1;
  const cible = normaliser(titre).replace(/[^a-z0-9]+/g, " ").trim();
  const propre = (t) => normaliser(t ?? "").replace(/[^a-z0-9]+/g, " ").trim();
  const score = (r, i) => {
    const anneeResultat = Number((r.release_date ?? "").slice(0, 4)) || null;
    const memeAnnee = annee && anneeResultat === annee ? 0 : annee && anneeResultat && Math.abs(anneeResultat - annee) === 1 ? 1 : 2;
    const memeTitre = [r.title, r.original_title].some((t) => propre(t) === cible) ? 0 : 1;
    return memeAnnee * 1000 + memeTitre * 100 + i;
  };
  let meilleur = 0;
  resultats.forEach((r, i) => { if (score(r, i) < score(resultats[meilleur], meilleur)) meilleur = i; });
  return meilleur;
}

// Texte dans lequel la recherche cherche : titres, réalisateurs, acteurs, genres, saga.
function texteCherchable(film) {
  return normaliser([
    film.titre, film.titreOriginal, film.titreAnglais, film.saga, film.annee, ...(film.pays ?? []),
    ...(film.realisateurs ?? []), ...(film.scenaristes ?? []), ...(film.compositeurs ?? []),
    ...(film.acteurs ?? []).map((a) => a.nom), ...(film.genres ?? []),
  ].filter(Boolean).join(" "));
}

// Chaque mot tapé doit être le début d'un mot du film (« chal » trouve Timothée Chalamet).
export function correspond(film, recherche) {
  const mots = normaliser(recherche).split(/[^a-z0-9]+/).filter(Boolean);
  if (!mots.length) return true;
  const motsFilm = texteCherchable(film).split(/[^a-z0-9]+/);
  return mots.every((mot) => motsFilm.some((m) => m.startsWith(mot)));
}

// filtres : { texte, dureeMin, dureeMax, ages: Set, statuts: Set, formats: Set, genre }
// Un film sans durée connue est écarté dès qu'une durée minimale ou maximale est choisie ; un film
// sans classification, dès qu'un âge est coché.
export function filtrer(films, {
  texte = "", dureeMin = null, dureeMax = null, ages = new Set(), statuts = new Set(), formats = new Set(), genre = null,
} = {}) {
  const avecMax = dureeMax && dureeMax < DUREE_SANS_LIMITE;
  const avecMin = dureeMin && dureeMin > DUREE_MIN_SANS_LIMITE;
  return films.filter((film) =>
    correspond(film, texte)
    && (!avecMax || (film.duree && film.duree <= dureeMax))
    && (!avecMin || (film.duree && film.duree >= dureeMin))
    && (!ages.size || ages.has(niveauAge(film.classification)))
    && (!statuts.size || statuts.has(lireStatut(film)))
    && (!formats.size || (film.formats ?? []).some((f) => formats.has(f)))
    && (!genre || (film.genres ?? []).includes(genre)));
}

// Deux titres identiques à une majuscule ou un accent près (« A Star is Born » / « A Star Is Born »).
export const memeTitre = (a, b) => !!a && !!b && a.trim().localeCompare(b.trim(), "fr", { sensitivity: "base" }) === 0;

const comparerTextes = (a, b) => a.localeCompare(b, "fr", { sensitivity: "base", numeric: true });
const comparerTitres = (a, b) => comparerTextes(a.titre, b.titre);

// Nom d'une saga sans « - Saga » ni « (Animation) » : « Harry Potter - Saga » → « Harry Potter ».
export const nomSaga = (saga) => String(saga ?? "").replace(/\s*-\s*saga\s*$/i, "").replace(/\s*\([^)]*\)\s*$/, "").trim();

// Date de sortie pour trier : la date exacte (« 2026-06-03 ») si on l'a, sinon l'année.
const cleSortie = (film) => film.dateSortie ?? (film.annee ? `${film.annee}-99-99` : "9999");

// Tri par titre, les films d'une même saga à la suite, par ordre de sortie, rangés au nom de la saga
// (« Harry Potter », « Star Wars »…). Une saga dont un seul film est dans la liste reste à son titre.
export function trierParTitre(films) {
  const parSaga = new Map();
  for (const film of films) if (film.saga) parSaga.set(film.saga, (parSaga.get(film.saga) ?? 0) + 1);
  const cle = (film) => (film.saga && parSaga.get(film.saga) > 1 ? nomSaga(film.saga) || film.titre : film.titre);
  return [...films].sort((a, b) => comparerTextes(cle(a), cle(b))
    || (a.saga === b.saga && parSaga.get(a.saga) > 1 ? cleSortie(a).localeCompare(cleSortie(b)) : 0)
    || comparerTitres(a, b));
}

// Sagas dont au moins deux films sont dans la liste : une saga à un seul film n'est pas affichée
// (ni sur la fiche, ni dans le classement par saga) tant qu'un deuxième film n'est pas ajouté.
export function sagasAPlusieursFilms(films) {
  const parSaga = new Map();
  for (const film of films) if (film.saga) parSaga.set(film.saga, (parSaga.get(film.saga) ?? 0) + 1);
  return new Set([...parSaga].filter(([, nombre]) => nombre > 1).map(([saga]) => saga));
}

// Range les films en sections : [{ titre, films }]. Un seul groupe sans titre pour les tris simples.
// Par réalisateur ou par genre, un film peut apparaître dans plusieurs sections.
// sagas : les sagas à afficher (celles qui ont plusieurs films dans toute la collection, pas seulement
// dans les films filtrés) ; les films d'une autre saga sont rangés « Hors saga ».
export function classer(films, critere = "titre", sagas = sagasAPlusieursFilms(films)) {
  const parTitre = trierParTitre(films);
  const tri = (cle, sens = 1, sansValeurALaFin = true) => [...parTitre].sort((a, b) => {
    const va = cle(a);
    const vb = cle(b);
    if (va == null || vb == null) return va == null && vb == null ? 0 : (va == null ? 1 : -1) * (sansValeurALaFin ? 1 : -1);
    return va === vb ? 0 : (va < vb ? -1 : 1) * sens;
  });
  switch (critere) {
    case "duree": return [{ titre: null, films: tri((f) => f.duree ?? null) }];
    case "annee": return [{ titre: null, films: tri((f) => (f.dateSortie || f.annee ? cleSortie(f) : null), -1) }];
    case "ajout": return [{ titre: null, films: tri((f) => f.dateAjout ?? null, -1) }];
    case "realisateur": return grouper(parTitre, (f) => f.realisateurs, "Réalisateur inconnu");
    case "genre": return grouper(parTitre, (f) => f.genres, "Sans genre");
    // Sagas : la plus fournie d'abord (à égalité, par ordre alphabétique), titrées sans « - Saga »
    // (« Harry Potter »), leurs films par ordre de sortie ; « Hors saga » en dernier.
    case "saga": return grouper(parTitre, (f) => (sagas.has(f.saga) ? [nomSaga(f.saga) || f.saga] : []), "Hors saga",
      (a, b) => cleSortie(a).localeCompare(cleSortie(b)) || comparerTitres(a, b),
      (a, b) => b.films.length - a.films.length || comparerTextes(a.titre, b.titre));
    case "statut": {
      const sections = [...STATUTS].reverse().map((s) => ({
        titre: s.libelle, films: parTitre.filter((f) => lireStatut(f) === s.valeur),
      }));
      return sections.filter((s) => s.films.length);
    }
    default: return [{ titre: null, films: parTitre }];
  }
}

// trierSections : ordre des sections ({ titre, films }) ; par défaut, l'ordre alphabétique des titres.
function grouper(films, cles, titreSansCle, trierFilms = null, trierSections = null) {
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
  if (trierSections) sections.sort(trierSections);
  if (sans.length) sections.push({ titre: titreSansCle, films: sans });
  return sections;
}

// Films liés à un nom : la saga, ou une personne (réalisation, scénario, musique, interprétation),
// par date de sortie. Renvoie aussi les rôles trouvés (« Réalisation », « Acteur »…).
export function filmsDuNom(films, nom) {
  const roles = new Set();
  const trouves = films.filter((film) => {
    let lie = false;
    if (film.saga === nom) { roles.add("Saga"); lie = true; }
    if ((film.realisateurs ?? []).includes(nom)) { roles.add("Réalisation"); lie = true; }
    if ((film.scenaristes ?? []).includes(nom)) { roles.add("Scénario"); lie = true; }
    if ((film.compositeurs ?? []).includes(nom)) { roles.add("Musique"); lie = true; }
    if ((film.acteurs ?? []).some((a) => a.nom === nom)) { roles.add("Interprétation"); lie = true; }
    return lie;
  });
  trouves.sort((a, b) => cleSortie(a).localeCompare(cleSortie(b)) || comparerTitres(a, b));
  return { films: trouves, roles: [...roles] };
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
    titreAnglais: null,
    annee: nombre(champs.annee),
    dateSortie: null,
    pays: [],
    classification: null,
    duree: nombre(champs.duree),
    realisateurs: liste(champs.realisateurs),
    scenaristes: liste(champs.scenaristes),
    compositeurs: liste(champs.compositeurs),
    acteurs,
    genres: liste(champs.genres),
    saga: texteOuNull(champs.saga),
    slogan: null,
    synopsis: texteOuNull(champs.synopsis),
    bandeAnnonce: null,
    formats: champs.formats ?? [],
    statut: champs.statut ?? "pas-vu",
    critique: "",
    dateAjout: date,
    tmdb: null,
    jaquette: null,
  };
}

// Champs remplis depuis TMDB : ceux que « Compléter les fiches » peut ajouter à une fiche plus ancienne.
const CHAMPS_TMDB = ["titreOriginal", "titreAnglais", "annee", "dateSortie", "duree", "pays", "classification", "realisateurs",
  "scenaristes", "compositeurs", "acteurs", "genres", "saga", "slogan", "synopsis", "bandeAnnonce"];

// Ajoute à une fiche les champs qu'elle n'a pas encore, sans jamais modifier ceux qu'elle a
// (même vides) : titre, statut, critique, formats et jaquette restent tels quels.
// Renvoie { film, ajoutes } (ajoutes : noms des champs ajoutés).
export function completerFiche(film, details) {
  const depuisTmdb = ficheDepuisTmdb(details);
  const complete = { ...film };
  const ajoutes = [];
  for (const cle of CHAMPS_TMDB) {
    if (cle in film) continue;
    complete[cle] = depuisTmdb[cle];
    ajoutes.push(cle);
  }
  return { film: complete, ajoutes };
}

const LISTES = ["pays", "realisateurs", "scenaristes", "compositeurs", "acteurs", "genres", "formats"];

// Ordre des champs dans film.json, pour des fichiers toujours rangés de la même façon.
const ORDRE_CHAMPS = ["id", "titre", "titreOriginal", "titreAnglais", "annee", "dateSortie", "duree", "pays", "classification",
  "realisateurs", "scenaristes", "compositeurs", "acteurs", "genres", "saga", "slogan", "synopsis", "bandeAnnonce", "formats", "statut", "critique", "dateAjout", "tmdb", "jaquette"];

export function ficheEnJson(film) {
  const rangee = {};
  for (const cle of ORDRE_CHAMPS) rangee[cle] = film[cle] ?? (LISTES.includes(cle) ? [] : cle === "critique" ? "" : null);
  for (const [cle, valeur] of Object.entries(film)) if (!(cle in rangee)) rangee[cle] = valeur;
  return JSON.stringify(rangee, null, 2) + "\n";
}
