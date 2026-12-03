// Tests des fiches de films (js/films.js) et de la synchronisation (js/synchro.js, avec un faux GitHub).
// Ouvrir tests/test-films.html avec le serveur local.

import {
  afficheParDefaut, affichesProposees, filmsDuNom, premiereSortieCinema, choisirResultat, classer, completerFiche, lireLigneImport, libelleClassification, sagasAPlusieursFilms, lienBandeAnnonceValide, pastilleClassification, ficheDepuisTmdb, ficheEnJson, ficheManuelle, filtrer, formaterDuree, identifiant, lireStatut, memeTitre, agesPresents, niveauAge,
} from "../js/films.js";
import { chaineNavigation } from "../js/navigation.js";
import { ajouter, changerJaquette, completerDepuisTmdb, modifier, recevoir, supprimer } from "../js/synchro.js";

function egal(obtenu, attendu) {
  const a = JSON.stringify(obtenu);
  const b = JSON.stringify(attendu);
  if (a !== b) throw new Error(`obtenu ${a}, attendu ${b}`);
}

const film = (id, champs = {}) => ({ id, titre: id, realisateurs: [], acteurs: [], genres: [], formats: [], ...champs });

const DETAILS_TMDB = {
  id: 438631,
  title: "Dune",
  original_title: "Dune",
  release_date: "2021-09-15",
  runtime: 155,
  overview: "L'histoire de Paul Atreides.",
  genres: [{ id: 878, name: "Science-Fiction" }, { id: 12, name: "Aventure" }],
  belongs_to_collection: { name: "Dune - Saga" },
  poster_path: "/defaut.jpg",
  original_language: "en",
  tagline: "Au-delà de la peur, le destin vous attend.",
  production_countries: [{ iso_3166_1: "US", name: "United States of America" }, { iso_3166_1: "CA", name: "Canada" }],
  translations: { translations: [
    { iso_639_1: "en", iso_3166_1: "GB", data: { title: "Dune (GB)" } },
    { iso_639_1: "en", iso_3166_1: "US", data: { title: "Dune: Part One" } },
    { iso_639_1: "de", iso_3166_1: "DE", data: { title: "Dune (DE)" } },
  ] },
  release_dates: { results: [
    { iso_3166_1: "US", release_dates: [{ certification: "PG-13", type: 3 }] },
    { iso_3166_1: "FR", release_dates: [{ certification: "", type: 1 }, { certification: "12", type: 3 }] },
  ] },
  videos: { results: [
    { site: "YouTube", key: "teaserFR01", iso_639_1: "fr", type: "Teaser", official: true },
    { site: "YouTube", key: "trailerEN1", iso_639_1: "en", type: "Trailer", official: true },
    { site: "YouTube", key: "trailerFR1", iso_639_1: "fr", type: "Trailer", official: true },
    { site: "Vimeo", key: "123456", iso_639_1: "fr", type: "Trailer", official: true },
  ] },
  credits: {
    crew: [
      { job: "Director", department: "Directing", name: "Denis Villeneuve" },
      { job: "Producer", department: "Production", name: "Mary Parent" },
      { job: "Novel", department: "Writing", name: "Frank Herbert" },
      { job: "Screenplay", department: "Writing", name: "Jon Spaihts" },
      { job: "Screenplay", department: "Writing", name: "Denis Villeneuve" },
      { job: "Original Music Composer", department: "Sound", name: "Hans Zimmer" },
      { job: "Music Supervisor", department: "Sound", name: "Quelqu'un" },
    ],
    cast: Array.from({ length: 10 }, (_, i) => ({ name: `Acteur ${i}`, character: i === 1 ? "" : `Rôle ${i}`, order: 9 - i })),
  },
  images: {
    posters: [
      { file_path: "/en.jpg", iso_639_1: "en", vote_average: 9, width: 1000, height: 1500 },
      { file_path: "/fr-moyen.jpg", iso_639_1: "fr", vote_average: 5, width: 2000, height: 3000 },
      { file_path: "/sans-texte.jpg", iso_639_1: null, vote_average: 7, width: 2000, height: 3000 },
      { file_path: "/fr-top.jpg", iso_639_1: "fr", vote_average: 8, width: 500, height: 750 },
      { file_path: "/de.jpg", iso_639_1: "de", vote_average: 10, width: 3000, height: 4500 },
    ],
  },
};

const tests = {
  "Identifiant : titre + année, sans accents, numéroté si déjà pris"() {
    egal(identifiant("Le Fabuleux Destin d'Amélie Poulain", 2001), "le-fabuleux-destin-d-amelie-poulain-2001");
    egal(identifiant("Dune", 2021, new Set(["dune-2021"])), "dune-2021-2");
    egal(identifiant("Dune", 2021, new Set(["dune-2021", "dune-2021-2"])), "dune-2021-3");
    egal(identifiant("Les Évadés", null), "les-evades");
    egal(identifiant("Cœur de dragon", 1996), "coeur-de-dragon-1996");
    egal(identifiant("!!!", null), "film");
  },

  "Durée : heures et minutes"() {
    egal(formaterDuree(80), "1 h 20");
    egal(formaterDuree(125), "2 h 05");
    egal(formaterDuree(120), "2 h");
    egal(formaterDuree(45), "45 min");
    egal(formaterDuree(null), "");
  },

  "Statut : « Pas encore vu » par défaut"() {
    egal(lireStatut({}), "pas-vu");
    egal(lireStatut({ statut: "inconnu" }), "pas-vu");
    egal(lireStatut({ statut: "incontournable" }), "incontournable");
  },

  "TMDB : la fiche recopie tout ce qui sert"() {
    const fiche = ficheDepuisTmdb(DETAILS_TMDB, { formats: ["4k"], date: "2026-11-30", jaquette: "jaquette.jpg" });
    egal(fiche.titre, "Dune");
    egal(fiche.titreOriginal, null);
    egal(fiche.annee, 2021);
    egal(fiche.dateSortie, "2021-09-15");
    egal(fiche.duree, 155);
    egal(fiche.realisateurs, ["Denis Villeneuve"]);
    egal(fiche.genres, ["Science-Fiction", "Aventure"]);
    egal(fiche.saga, "Dune - Saga");
    egal(fiche.acteurs.length, 8);
    egal(fiche.acteurs[0], { nom: "Acteur 9", role: "Rôle 9" });
    egal(fiche.acteurs[7], { nom: "Acteur 2", role: "Rôle 2" });
    egal(fiche.statut, "pas-vu");
    egal(fiche.critique, "");
    egal(fiche.tmdb, 438631);
    egal(fiche.titreAnglais, "Dune: Part One");
    egal(fiche.scenaristes, ["Jon Spaihts", "Denis Villeneuve", "Frank Herbert"]);
    egal(fiche.compositeurs, ["Hans Zimmer"]);
    egal(fiche.pays, ["États-Unis", "Canada"]);
    egal(fiche.classification, "12");
    egal(fiche.slogan, "Au-delà de la peur, le destin vous attend.");
    egal(fiche.bandeAnnonce, "https://www.youtube.com/watch?v=trailerFR1");
  },

  "Titre VO ignoré s'il ne diffère que par une majuscule ou un accent"() {
    egal(memeTitre("A Star is Born", "A Star Is Born"), true);
    egal(memeTitre("Alexandre le Bienheureux", "Alexandre le bienheureux"), true);
    egal(memeTitre("Les Evades", "Les Évadés"), true);
    egal(memeTitre("Léon", "Leon: The Professional"), false);
    egal(memeTitre(null, "Bambi"), false);
    egal(ficheDepuisTmdb({ title: "A Star is Born", original_title: "A Star Is Born", original_language: "en" }).titreOriginal, null);
    egal(ficheDepuisTmdb({ title: "Les Évadés", original_title: "The Shawshank Redemption", original_language: "en" }).titreOriginal,
      "The Shawshank Redemption");
  },

  "TMDB : sans traduction anglaise, titre original d'un film anglais ; sinon rien"() {
    egal(ficheDepuisTmdb({ title: "Les Évadés", original_title: "The Shawshank Redemption", original_language: "en" }).titreAnglais,
      "The Shawshank Redemption");
    egal(ficheDepuisTmdb({ title: "Léon", original_title: "Léon", original_language: "fr" }).titreAnglais, null);
    egal(ficheDepuisTmdb({ title: "Léon", videos: { results: [] } }).bandeAnnonce, null);
    egal(ficheDepuisTmdb({ title: "Léon" }).classification, null);
  },

  "Compléter une fiche : ajoute les champs absents, ne touche jamais aux autres"() {
    const ancienne = {
      id: "dune-2021", titre: "Dune corrigé", titreOriginal: null, annee: 2021, duree: 155, realisateurs: ["D. V."],
      acteurs: [], genres: [], saga: null, synopsis: "Mon synopsis", formats: ["4k"], statut: "incontournable",
      critique: "Superbe", dateAjout: "2026-11-30", tmdb: 438631, jaquette: "jaquette.jpg",
    };
    const { film, ajoutes } = completerFiche(ancienne, DETAILS_TMDB);
    egal(ajoutes, ["titreAnglais", "dateSortie", "pays", "classification", "scenaristes", "compositeurs", "slogan", "bandeAnnonce"]);
    egal([film.titre, film.synopsis, film.realisateurs, film.saga, film.statut, film.critique, film.formats],
      ["Dune corrigé", "Mon synopsis", ["D. V."], null, "incontournable", "Superbe", ["4k"]]);
    egal(film.compositeurs, ["Hans Zimmer"]);
    egal(completerFiche(film, DETAILS_TMDB).ajoutes, []);
  },

  "Date de sortie : première sortie au cinéma dans le monde, l'année en découle"() {
    const details = {
      title: "Pulp Fiction", release_date: "1994-09-10",
      release_dates: { results: [
        { iso_3166_1: "FR", release_dates: [{ release_date: "1994-10-26T00:00:00.000Z", type: 3 }, { release_date: "1994-05-21T00:00:00.000Z", type: 1 }] },
        { iso_3166_1: "US", release_dates: [{ release_date: "1994-10-14T00:00:00.000Z", type: 3 }, { release_date: "2023-02-10T00:00:00.000Z", type: 3 }] },
      ] },
    };
    egal([ficheDepuisTmdb(details).dateSortie, ficheDepuisTmdb(details).annee], ["1994-10-14", 1994]);
    // Sortie limitée (type 2) plus ancienne que la sortie nationale : c'est déjà une sortie en salles.
    egal(premiereSortieCinema({ release_date: "1999-01-01", release_dates: { results: [
      { iso_3166_1: "US", release_dates: [{ release_date: "1998-12-25T00:00:00.000Z", type: 2 }, { release_date: "1999-01-08T00:00:00.000Z", type: 3 }] }] } }), "1998-12-25");
    egal(premiereSortieCinema({ release_date: "1999-01-01" }), "1999-01-01");
    egal(premiereSortieCinema({}), null);
  },

  "Classement par année : la plus récente d'abord, à la date près"() {
    const films = [
      film("a", { annee: 2026, dateSortie: "2026-06-03" }), film("b", { annee: 2026, dateSortie: "2026-06-26" }),
      film("c", { annee: 1994 }), film("d"),
    ];
    egal(classer(films, "annee")[0].films.map((f) => f.id), ["b", "a", "c", "d"]);
  },

  "Classification et bande-annonce : libellés et adresses acceptées"() {
    egal([libelleClassification("U"), libelleClassification("12"), libelleClassification(null)],
      ["Tous publics", "Interdit aux moins de 12 ans", ""]);
    egal([pastilleClassification("U"), pastilleClassification("16")], ["TP", "-16"]);
    egal(lienBandeAnnonceValide("https://www.youtube.com/watch?v=trailerFR1"), true);
    egal(lienBandeAnnonceValide("javascript:alert(1)"), false);
    egal(lienBandeAnnonceValide("https://www.youtube.com.evil.fr/watch?v=abcdef"), false);
  },

  "TMDB : titre original gardé seulement s'il diffère, durée 0 = inconnue"() {
    const fiche = ficheDepuisTmdb({ title: "Les Évadés", original_title: "The Shawshank Redemption", runtime: 0, release_date: "" });
    egal(fiche.titreOriginal, "The Shawshank Redemption");
    egal(fiche.duree, null);
    egal(fiche.annee, null);
    egal(fiche.acteurs, []);
  },

  "TMDB : affiches françaises, puis anglaises, puis sans texte ; meilleure résolution d'abord"() {
    egal(affichesProposees(DETAILS_TMDB).map((a) => a.chemin),
      ["/defaut.jpg", "/fr-moyen.jpg", "/fr-top.jpg", "/en.jpg", "/sans-texte.jpg", "/de.jpg"]);
    // Le « Choix France » est en tête même s'il est petit.
    egal(affichesProposees({ poster_path: "/fr-top.jpg", images: DETAILS_TMDB.images }).map((a) => a.chemin),
      ["/fr-top.jpg", "/fr-moyen.jpg", "/en.jpg", "/sans-texte.jpg", "/de.jpg"]);
    const fr = affichesProposees(DETAILS_TMDB)[1];
    egal([fr.largeur, fr.hauteur, fr.retenue], [2000, 3000, false]);
    egal(affichesProposees(DETAILS_TMDB)[0].retenue, true);
  },

  "Affiche par défaut : celle retenue en France par TMDB, en tête de liste"() {
    egal(afficheParDefaut(DETAILS_TMDB), "/defaut.jpg");
    const details = { poster_path: "/en.jpg", images: DETAILS_TMDB.images };
    egal(affichesProposees(details).map((a) => `${a.chemin}${a.retenue ? "*" : ""}`),
      ["/en.jpg*", "/fr-moyen.jpg", "/fr-top.jpg", "/sans-texte.jpg", "/de.jpg"]);
    egal(afficheParDefaut(details), "/en.jpg");
    egal(afficheParDefaut({ images: DETAILS_TMDB.images }), "/fr-moyen.jpg");
    egal(afficheParDefaut({}), null);
  },

  "Import : lecture d'une ligne (titre, année, formats)"() {
    egal(lireLigneImport("Pulp Fiction (1994) ; 4K"), { titre: "Pulp Fiction", annee: 1994, formats: ["4k"] });
    egal(lireLigneImport("12. Le Corniaud\t1965\tBlu-ray"), { titre: "Le Corniaud", annee: 1965, formats: ["bluray"] });
    egal(lireLigneImport("- Titanic | DVD + 4K UHD"), { titre: "Titanic", annee: null, formats: ["dvd", "4k"] });
    egal(lireLigneImport("Harry Potter et les Reliques de la Mort : 1re partie (2010) ; 4K").titre,
      "Harry Potter et les Reliques de la Mort : 1re partie");
    egal(lireLigneImport("La Chèvre (1981)"), { titre: "La Chèvre", annee: 1981, formats: [] });
    egal(lireLigneImport("   "), null);
  },

  "Import : choix du bon résultat TMDB (année, puis titre identique)"() {
    const resultats = [
      { title: "Le Roi lion", release_date: "2019-07-12" },
      { title: "Le Roi lion", release_date: "1994-06-15" },
      { title: "Le Roi lion 2", release_date: "1998-10-24" },
    ];
    egal(choisirResultat(resultats, "Le Roi lion", 1994), 1);
    egal(choisirResultat(resultats, "Le Roi lion"), 0);
    egal(choisirResultat([{ title: "Dracula", release_date: "1993-01-13" }, { title: "Dracula 2000", release_date: "1992-01-01" }], "Dracula", 1992), 1);
    egal(choisirResultat([], "X", 2000), -1);
  },

  "Retour arrière : une fiche revient à sa liste, jamais à une autre fiche"() {
    egal(chaineNavigation(["#/"], "#/film/a"), ["#/", "#/film/a"]);
    egal(chaineNavigation(["#/", "#/film/a"], "#/film/b"), ["#/", "#/film/b"]);
    egal(chaineNavigation(["#/", "#/incontournables"], "#/film/a"), ["#/", "#/incontournables", "#/film/a"]);
    egal(chaineNavigation(["#/", "#/film/a"], "#/jaquette/a"), ["#/", "#/film/a", "#/jaquette/a"]);
    egal(chaineNavigation(["#/", "#/film/a", "#/jaquette/a"], "#/film/a"), ["#/", "#/film/a"]);
    egal(chaineNavigation(["#/", "#/film/a"], "#/"), ["#/"]);
    egal(chaineNavigation(["#/", "#/film/a"], ""), ["#/"]);
    egal(chaineNavigation(["#/", "#/incontournables"], "#/reglages"), ["#/", "#/reglages"]);
    // Incontournables : un onglet de départ, comme la collection (le retour depuis lui ferme l'application).
    egal(chaineNavigation(["#/"], "#/incontournables"), ["#/incontournables"]);
    egal(chaineNavigation(["#/", "#/film/a"], "#/incontournables"), ["#/incontournables"]);
    egal(chaineNavigation(["#/incontournables"], "#/film/a"), ["#/incontournables", "#/film/a"]);
    egal(chaineNavigation(["#/incontournables"], "#/reglages"), ["#/incontournables", "#/reglages"]);
    egal(chaineNavigation(["#/incontournables"], "#/ajouter"), ["#/incontournables", "#/ajouter"]);
    egal(chaineNavigation(["#/incontournables", "#/film/a"], "#/"), ["#/"]);
    // Après l'ajout d'un film, sa fiche revient à la collection, pas à l'écran d'ajout.
    egal(chaineNavigation(["#/", "#/ajouter", "#/ajouter/9"], "#/film/x"), ["#/", "#/film/x"]);
    egal(chaineNavigation(["#/"], "#/ajouter/9"), ["#/", "#/ajouter", "#/ajouter/9"]);
    egal(chaineNavigation(["#/", "#/ajouter"], "#/import"), ["#/", "#/ajouter", "#/import"]);
    // Page d'une saga ou d'une personne : au-dessus de la fiche ; une fiche ouverte depuis elle y revient.
    egal(chaineNavigation(["#/", "#/film/a"], "#/nom/Star%20Wars"), ["#/", "#/film/a", "#/nom/Star%20Wars"]);
    egal(chaineNavigation(["#/", "#/film/a", "#/nom/Star%20Wars"], "#/film/b"), ["#/", "#/film/a", "#/nom/Star%20Wars", "#/film/b"]);
    egal(chaineNavigation(["#/", "#/film/a", "#/nom/Star%20Wars", "#/film/b"], "#/nom/Star%20Wars"), ["#/", "#/film/a", "#/nom/Star%20Wars"]);
    // Ouverture directe d'une fiche (lien, rechargement) : la collection est placée dessous.
    egal(chaineNavigation(["#/"], "#/jaquette/a"), ["#/", "#/film/a", "#/jaquette/a"]);
  },

  "Recherche : titre, réalisateur, acteur, sans accents, début de mot"() {
    const films = [
      film("a", { titre: "Amélie", realisateurs: ["Jean-Pierre Jeunet"], acteurs: [{ nom: "Audrey Tautou" }] }),
      film("b", { titre: "Dune", realisateurs: ["Denis Villeneuve"], acteurs: [{ nom: "Timothée Chalamet" }] }),
    ];
    egal(filtrer(films, { texte: "amelie" }).map((f) => f.id), ["a"]);
    egal(filtrer(films, { texte: "chal" }).map((f) => f.id), ["b"]);
    egal(filtrer(films, { texte: "villeneuve dune" }).map((f) => f.id), ["b"]);
    egal(filtrer(films, { texte: "une" }).map((f) => f.id), []);
    egal(filtrer(films, { texte: "  " }).map((f) => f.id), ["a", "b"]);
  },

  "Filtre durée : moins de 1 h 20, films sans durée écartés"() {
    const films = [film("court", { duree: 78 }), film("pile", { duree: 80 }), film("long", { duree: 81 }), film("inconnu")];
    egal(filtrer(films, { dureeMax: 80 }).map((f) => f.id), ["court", "pile"]);
    egal(filtrer(films, { dureeMax: 185 }).map((f) => f.id), ["court", "pile", "long", "inconnu"]);
  },

  "Filtre durée : durée minimale seule, ou entre deux durées"() {
    const films = [film("court", { duree: 85 }), film("moyen", { duree: 120 }), film("long", { duree: 160 }), film("inconnu")];
    egal(filtrer(films, { dureeMin: 90 }).map((f) => f.id), ["moyen", "long"]);
    egal(filtrer(films, { dureeMin: 90, dureeMax: 150 }).map((f) => f.id), ["moyen"]);
    egal(filtrer(films, { dureeMin: 120, dureeMax: 120 }).map((f) => f.id), ["moyen"]);
    egal(filtrer(films, { dureeMin: 60, dureeMax: 185 }).map((f) => f.id), ["court", "moyen", "long", "inconnu"]);
  },

  "Filtres statut, format et genre"() {
    const films = [
      film("a", { statut: "incontournable", formats: ["4k"], genres: ["Drame"] }),
      film("b", { statut: "vu", formats: ["dvd", "bluray"], genres: ["Comédie"] }),
      film("c", { formats: ["bluray"], genres: ["Drame", "Comédie"] }),
    ];
    egal(filtrer(films, { statuts: new Set(["incontournable", "pas-vu"]) }).map((f) => f.id), ["a", "c"]);
    egal(filtrer(films, { formats: new Set(["bluray"]) }).map((f) => f.id), ["b", "c"]);
    egal(filtrer(films, { genre: "Comédie" }).map((f) => f.id), ["b", "c"]);
  },

  "Filtre âge : niveaux cochés, films sans classification écartés"() {
    const films = [
      film("tp", { classification: "TP" }), film("u", { classification: "U" }), film("douze", { classification: "12" }),
      film("seize", { classification: "16" }), film("aucune", { classification: null }),
    ];
    egal(niveauAge("U"), "tp");
    egal(niveauAge("12"), "12");
    egal(niveauAge(null), null);
    egal(agesPresents(films), ["tp", "12", "16"]);
    egal(filtrer(films, { ages: new Set(["tp", "12"]) }).map((f) => f.id), ["tp", "u", "douze"]);
    egal(filtrer(films, { ages: new Set() }).map((f) => f.id), ["tp", "u", "douze", "seize", "aucune"]);
  },

  "Classement par titre : une saga à la suite, par ordre de sortie, au nom de la saga"() {
    const hp = "Harry Potter - Saga";
    const films = [
      film("h7", { titre: "Harry Potter et les Reliques de la Mort - 1ère partie", annee: 2010, saga: hp }),
      film("h1", { titre: "Harry Potter à l'école des sorciers", annee: 2001, saga: hp }),
      film("h3", { titre: "Harry Potter et le Prisonnier d'Azkaban", annee: 2004, saga: hp }),
      film("h2", { titre: "Harry Potter et la Chambre des secrets", annee: 2002, saga: hp }),
      film("g", { titre: "Gladiator", annee: 2000 }),
      film("sw4", { titre: "La Guerre des étoiles", annee: 1977, saga: "Star Wars - Saga" }),
      film("sw1", { titre: "Star Wars, épisode I - La Menace fantôme", annee: 1999, saga: "Star Wars - Saga" }),
      film("sw5", { titre: "L'Empire contre-attaque", annee: 1980, saga: "Star Wars - Saga" }),
      film("p", { titre: "Piège de cristal", annee: 1988, saga: "Die Hard - Saga" }),
      film("t", { titre: "Titanic", annee: 1997 }),
      film("d", { titre: "Les 101 Dalmatiens", annee: 1961, saga: "Les 101 Dalmatiens (Animation) - Saga" }),
      film("bg2", { titre: "La Bataille de Gaulle : J'écris ton nom", annee: 2026, dateSortie: "2026-06-26", saga: "La Bataille de Gaulle - Saga" }),
      film("bg1", { titre: "La Bataille de Gaulle : L'Âge de fer", annee: 2026, dateSortie: "2026-06-03", saga: "La Bataille de Gaulle - Saga" }),
    ];
    egal(classer(films, "titre")[0].films.map((f) => f.id),
      ["g", "h1", "h2", "h3", "h7", "bg1", "bg2", "d", "p", "sw4", "sw5", "sw1", "t"]);
  },

  "Classement par saga : une saga à un seul film est rangée « Hors saga »"() {
    const films = [
      film("k1", { titre: "Kill Bill : Volume 1", annee: 2003, saga: "Kill Bill - Saga" }),
      film("k2", { titre: "Kill Bill : Volume 2", annee: 2004, saga: "Kill Bill - Saga" }),
      film("p", { titre: "Piège de cristal", annee: 1988, saga: "Die Hard - Saga" }),
      film("t", { titre: "Titanic", annee: 1997 }),
    ];
    egal([...sagasAPlusieursFilms(films)], ["Kill Bill - Saga"]);
    egal(classer(films, "saga").map((s) => [s.titre, s.films.map((f) => f.id)]),
      [["Kill Bill", ["k1", "k2"]], ["Hors saga", ["p", "t"]]]);
    // Après un filtre, la saga reste affichée si la collection en a plusieurs films.
    egal(classer([films[0]], "saga", sagasAPlusieursFilms(films)).map((s) => s.titre), ["Kill Bill"]);
  },

  "Classement par saga : la plus fournie d'abord, à égalité par ordre alphabétique"() {
    const films = [
      film("k1", { titre: "Kill Bill : Volume 1", saga: "Kill Bill - Saga" }),
      film("k2", { titre: "Kill Bill : Volume 2", saga: "Kill Bill - Saga" }),
      film("b1", { titre: "Les Bronzés", saga: "Les Bronzés - Saga" }),
      film("b2", { titre: "Les Bronzés font du ski", saga: "Les Bronzés - Saga" }),
      film("a1", { titre: "L'Arme fatale", saga: "L'Arme Fatale - Saga" }),
      film("a2", { titre: "L'Arme fatale 2", saga: "L'Arme Fatale - Saga" }),
      film("a3", { titre: "L'Arme fatale 3", saga: "L'Arme Fatale - Saga" }),
      film("t", { titre: "Titanic" }),
    ];
    egal(classer(films, "saga").map((s) => `${s.titre} ${s.films.length}`),
      ["L'Arme Fatale 3", "Kill Bill 2", "Les Bronzés 2", "Hors saga 1"]);
  },

  "Page d'un nom : films de la saga ou de la personne, par date de sortie, avec les rôles"() {
    const films = [
      film("b", { titre: "B", dateSortie: "1980-05-20", saga: "Star Wars - Saga" }),
      film("a", { titre: "A", dateSortie: "1977-05-25", saga: "Star Wars - Saga", acteurs: [{ nom: "Harrison Ford", role: "Han Solo" }] }),
      film("c", { titre: "C", annee: 1981, realisateurs: ["Steven Spielberg"], acteurs: [{ nom: "Harrison Ford", role: null }] }),
    ];
    egal(filmsDuNom(films, "Star Wars - Saga").films.map((f) => f.id), ["a", "b"]);
    egal(filmsDuNom(films, "Harrison Ford"), { films: [films[1], films[2]], roles: ["Interprétation"] });
    egal(filmsDuNom(films, "Inconnu").films, []);
  },

  "Classement : titre, durée, réalisateur (un film peut être dans deux sections), statut"() {
    const films = [
      film("b", { titre: "Brazil", duree: 132, realisateurs: ["Terry Gilliam"], statut: "vu" }),
      film("a", { titre: "Alien", duree: 117, realisateurs: ["Ridley Scott"], statut: "incontournable" }),
      film("c", { titre: "Cube", realisateurs: ["Vincenzo Natali", "Ridley Scott"] }),
      film("d", { titre: "Dogma", duree: 90 }),
    ];
    egal(classer(films, "titre")[0].films.map((f) => f.id), ["a", "b", "c", "d"]);
    egal(classer(films, "duree")[0].films.map((f) => f.id), ["d", "a", "b", "c"]);
    egal(classer(films, "realisateur").map((s) => [s.titre, s.films.map((f) => f.id).join("")]),
      [["Ridley Scott", "ac"], ["Terry Gilliam", "b"], ["Vincenzo Natali", "c"], ["Réalisateur inconnu", "d"]]);
    egal(classer(films, "statut").map((s) => s.titre), ["Incontournable", "Vu", "Pas encore vu"]);
  },

  "Saisie manuelle : listes, nombres et acteurs « Nom (rôle) »"() {
    const fiche = ficheManuelle({
      titre: "  Mon film ", annee: "1999", duree: "abc", realisateurs: "A, B ,, ",
      acteurs: "Jean Dupont (Le héros)\nMarie Curie\n", genres: "Drame", formats: ["dvd"],
    }, { date: "2026-11-30" });
    egal(fiche.titre, "Mon film");
    egal(fiche.annee, 1999);
    egal(fiche.duree, null);
    egal(fiche.realisateurs, ["A", "B"]);
    egal(fiche.acteurs, [{ nom: "Jean Dupont", role: "Le héros" }, { nom: "Marie Curie", role: null }]);
    egal(fiche.tmdb, null);
  },

  "JSON : champs toujours dans le même ordre"() {
    const texte = ficheEnJson({ statut: "vu", titre: "X", id: "x" });
    egal(Object.keys(JSON.parse(texte)).slice(0, 4), ["id", "titre", "titreOriginal", "titreAnglais"]);
    egal(JSON.parse(texte).pays, []);
    egal(texte.endsWith("}\n"), true);
  },

  async "Synchro : reçoit les fiches et les jaquettes, ignore le reste"() {
    const { github, stockage } = fauxEnvironnement({
      "films/dune-2021/film.json": JSON.stringify(film("dune-2021", { jaquette: "jaquette.jpg" })),
      "films/dune-2021/jaquette.jpg": "octets",
      "films/alien-1979/film.json": JSON.stringify(film("alien-1979")),
      "README.md": "x",
    });
    const resultat = await recevoir({ github, stockage });
    egal(resultat.change, true);
    const films = await stockage.lireFilms();
    egal(films.map((e) => e.id).sort(), ["alien-1979", "dune-2021"]);
    egal(Boolean(films.find((e) => e.id === "dune-2021").jaquetteSha), true);
    egal(films.find((e) => e.id === "alien-1979").jaquetteSha, null);
    egal((await recevoir({ github, stockage })).change, false);
  },

  async "Complétion : tmdb.json enregistré, fiche complétée sur la version de GitHub"() {
    const { github, stockage, depot } = fauxEnvironnement({
      "films/a/film.json": JSON.stringify(film("a", { tmdb: 7, statut: "vu" })),
    });
    await recevoir({ github, stockage });
    egal((await stockage.lireFilm("a")).aTmdb, false);
    // Critique écrite depuis le PC entre-temps : elle est conservée.
    depot.ecrire("films/a/film.json", JSON.stringify(film("a", { tmdb: 7, statut: "vu", critique: "PC" })));
    const { ajoutes } = await completerDepuisTmdb({
      github, stockage, id: "a", details: { id: 7, tagline: "Slogan" },
      completer: (f) => completerFiche(f, { id: 7, tagline: "Slogan" }),
    });
    const final = JSON.parse(depot.lire("films/a/film.json"));
    egal([final.critique, final.statut, final.slogan], ["PC", "vu", "Slogan"]);
    egal(ajoutes.includes("slogan"), true);
    egal(depot.existe("films/a/tmdb.json"), true);
    egal((await stockage.lireFilm("a")).aTmdb, true);
    await recevoir({ github, stockage, forcer: true });
    egal((await stockage.lireFilm("a")).aTmdb, true);
  },

  async "Changer la jaquette : nouvelle image, fiche mise à jour si elle n'en avait pas"() {
    const { github, stockage, depot } = fauxEnvironnement({
      "films/a/film.json": ficheEnJson(film("a", { critique: "garde" })),
    });
    await recevoir({ github, stockage });
    await changerJaquette({ github, stockage, id: "a", octets: new Uint8Array([9]) });
    egal(depot.existe("films/a/jaquette.jpg"), true);
    egal([JSON.parse(depot.lire("films/a/film.json")).jaquette, JSON.parse(depot.lire("films/a/film.json")).critique], ["jaquette.jpg", "garde"]);
    const entree = await stockage.lireFilm("a");
    egal(Boolean(entree.jaquetteSha), true);
    const avant = depot.lire("films/a/film.json");
    await changerJaquette({ github, stockage, id: "a", octets: new Uint8Array([7]) });
    egal(depot.lire("films/a/film.json"), avant);
    egal(depot.lire("films/a/jaquette.jpg")[0], 7);
  },

  async "Synchro : un film supprimé sur GitHub disparaît du téléphone, une fiche illisible est signalée"() {
    const { github, stockage, depot } = fauxEnvironnement({
      "films/a/film.json": JSON.stringify(film("a")),
      "films/b/film.json": JSON.stringify(film("b")),
    });
    await recevoir({ github, stockage });
    depot.supprimer("films/a/film.json");
    depot.ecrire("films/c/film.json", "{ pas du json");
    const resultat = await recevoir({ github, stockage });
    egal((await stockage.lireFilms()).map((e) => e.id), ["b"]);
    egal(resultat.erreurs, ["c"]);
  },

  async "Ajout, modification et suppression"() {
    const { github, stockage, depot } = fauxEnvironnement({});
    await ajouter({ github, stockage, film: film("x", { jaquette: "jaquette.jpg" }), jaquette: new Uint8Array([1, 2]) });
    egal(depot.existe("films/x/film.json") && depot.existe("films/x/jaquette.jpg"), true);
    await modifier({ github, stockage, id: "x", champs: { statut: "incontournable" }, message: "m" });
    egal(JSON.parse(depot.lire("films/x/film.json")).statut, "incontournable");
    // Fiche modifiée depuis le PC entre-temps : la modification s'applique sur la nouvelle version.
    depot.ecrire("films/x/film.json", ficheEnJson(film("x", { critique: "écrit sur le PC" })));
    await modifier({ github, stockage, id: "x", champs: { statut: "vu" }, message: "m" });
    const final = JSON.parse(depot.lire("films/x/film.json"));
    egal([final.statut, final.critique], ["vu", "écrit sur le PC"]);
    await supprimer({ github, stockage, id: "x" });
    egal(depot.existe("films/x/film.json") || depot.existe("films/x/jaquette.jpg"), false);
    // La réponse complète de TMDB est enregistrée à côté de la fiche, et supprimée avec elle.
    await ajouter({ github, stockage, film: film("y", { tmdb: 1 }), tmdb: { id: 1, budget: 5 } });
    egal(JSON.parse(depot.lire("films/y/tmdb.json")).budget, 5);
    egal((await stockage.lireFilm("y")).aTmdb, true);
    await supprimer({ github, stockage, id: "y" });
    egal(depot.existe("films/y/tmdb.json"), false);
    egal(await stockage.lireFilm("x"), undefined);
  },
};

// ---------- Faux GitHub et faux stockage, en mémoire ----------

function fauxEnvironnement(fichiersInitiaux) {
  const fichiers = new Map();
  let commit = 0;
  let compteur = 0;
  const empreinte = () => `sha${++compteur}`;
  const depot = {
    ecrire(chemin, contenu) { fichiers.set(chemin, { contenu, sha: empreinte() }); commit++; },
    supprimer(chemin) { fichiers.delete(chemin); commit++; },
    existe: (chemin) => fichiers.has(chemin),
    lire: (chemin) => fichiers.get(chemin)?.contenu,
  };
  for (const [chemin, contenu] of Object.entries(fichiersInitiaux)) depot.ecrire(chemin, contenu);
  const parSha = (sha) => [...fichiers.values()].find((f) => f.sha === sha);
  const conflit = () => Object.assign(new Error("Conflit"), { name: "ErreurGitHub", estConflit: true });

  const github = {
    async dernierCommit() { return `commit${commit}`; },
    async arborescence() { return [...fichiers].map(([path, f]) => ({ path, sha: f.sha, type: "blob" })); },
    async lireBlob(sha) { return parSha(sha).contenu; },
    async lireFichier(chemin) { const f = fichiers.get(chemin); return f ? { texte: f.contenu, sha: f.sha } : null; },
    async ecrireFichier(chemin, texte, sha) {
      if ((fichiers.get(chemin)?.sha ?? null) !== (sha ?? null)) throw conflit();
      depot.ecrire(chemin, texte);
      return { sha: fichiers.get(chemin).sha };
    },
    async ecrireFichiers(liste) {
      const empreintes = {};
      for (const { chemin, contenu } of liste) {
        if (contenu == null) fichiers.delete(chemin);
        else { fichiers.set(chemin, { contenu, sha: empreinte() }); empreintes[chemin] = fichiers.get(chemin).sha; }
      }
      commit++;
      return { commit: `commit${commit}`, empreintes };
    },
  };

  const films = new Map();
  const meta = new Map();
  const jaquettes = new Map();
  const stockage = {
    lireFilms: async () => [...films.values()],
    lireFilm: async (id) => films.get(id),
    ecrireFilm: async (e) => { films.set(e.id, e); },
    supprimerFilm: async (id) => { films.delete(id); },
    lireMeta: async (cle) => meta.get(cle),
    ecrireMeta: async (cle, valeur) => { meta.set(cle, valeur); },
    ecrireJaquette: async (sha, octets) => { jaquettes.set(sha, octets); },
  };
  return { github, stockage, depot };
}

// ---------- Lancement ----------

const sortie = document.getElementById("resultats");
let reussis = 0;
const lignes = [];
for (const [nom, test] of Object.entries(tests)) {
  try {
    await test();
    reussis++;
    lignes.push(`✅ ${nom}`);
  } catch (erreur) {
    lignes.push(`❌ ${nom}\n   ${erreur.message}`);
  }
}
const total = Object.keys(tests).length;
sortie.textContent = `${reussis} / ${total} tests réussis\n\n${lignes.join("\n")}`;
document.title = `${reussis === total ? "OK" : "ÉCHEC"} – tests Nestflix`;
