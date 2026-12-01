# Format d'une fiche film

Les films sont stockés dans le dépôt **privé** `Nestflix-Films`, jamais dans ce dépôt public. Chaque film a son propre dossier dans `films/`. Le nom du dossier est l'identifiant unique du film.

```
films/
  dune-2021/
    film.json       ← la fiche
    jaquette.jpg    ← la jaquette (facultative)
    tmdb.json       ← la réponse complète de TMDB au moment de l'ajout (facultative)
```

`tmdb.json` garde **tout** ce que TMDB savait du film le jour de l'ajout (générique complet, toutes les affiches, vidéos, classifications de tous les pays, traductions, mots-clés, identifiant IMDb, budget, recettes, plateformes…). L'application ne s'en sert pas pour afficher la collection, mais une information qu'on voudra afficher plus tard pourra en être tirée sans rien demander à TMDB.

## Identifiant

1. Le titre français du film, suivi de son année de sortie.
2. En minuscules, sans accents, avec des tirets à la place des espaces et de la ponctuation.
3. Si cet identifiant existe déjà, on ajoute `-2`, `-3`, etc.

| Film | Identifiant |
|---|---|
| *Dune* (2021) | `dune-2021` |
| *Dune* (1984) | `dune-1984` |
| *Le Fabuleux Destin d'Amélie Poulain* (2001) | `le-fabuleux-destin-d-amelie-poulain-2001` |
| *Les Évadés*, sans année connue | `les-evades` |

L'identifiant ne change plus après la création, même si le titre est corrigé.

## Champs de `film.json`

| Champ | Type | Contenu |
|---|---|---|
| `id` | texte | L'identifiant, identique au nom du dossier. |
| `titre` | texte | Titre français. **Obligatoire.** |
| `titreOriginal` | texte ou `null` | Titre en VO, s'il est différent du titre français. |
| `titreAnglais` | texte ou `null` | Titre anglais (américain de préférence). |
| `annee` | nombre ou `null` | Année de `dateSortie` : la seule date affichée dans l'application. |
| `dateSortie` | texte ou `null` | Première sortie au cinéma dans le monde, `AAAA-MM-JJ` (la plus ancienne sortie en salles, limitée ou non, tous pays confondus, d'après TMDB ; ni festival, ni avant-première, ni vidéo ; à défaut la date principale de TMDB). Non affichée : sert à ranger les films d'une saga et le classement par année. |
| `duree` | nombre ou `null` | Durée en **minutes**. |
| `pays` | liste de textes | Pays de production, en français (« France », « États-Unis »). |
| `classification` | texte ou `null` | Classification française telle que donnée par TMDB : `"U"` (tous publics), `"10"`, `"12"`, `"16"`, `"18"`. |
| `realisateurs` | liste de textes | Un ou plusieurs réalisateurs. |
| `scenaristes` | liste de textes | Scénario : scénaristes, puis auteurs de l'histoire ou du livre adapté. |
| `compositeurs` | liste de textes | Compositeur(s) de la musique originale. |
| `acteurs` | liste d'objets | Acteurs principaux, dans l'ordre du générique (8 au plus) : `{ "nom": "…", "role": "…" }`, `role` pouvant être `null`. |
| `genres` | liste de textes | Genres, en français (ceux de TMDB). |
| `saga` | texte ou `null` | Nom de la saga (« Dune - Saga »). |
| `slogan` | texte ou `null` | Slogan de l'affiche, en français. |
| `synopsis` | texte ou `null` | Résumé, en français. |
| `bandeAnnonce` | texte ou `null` | Adresse YouTube de la bande-annonce (`https://www.youtube.com/watch?v=…`), en français de préférence. |
| `formats` | liste | Un ou plusieurs parmi `"dvd"`, `"bluray"`, `"4k"`. |
| `statut` | texte | `"pas-vu"`, `"vu"`, `"a-revoir"` ou `"incontournable"` (voir ci-dessous). |
| `critique` | texte | Ma critique personnelle, vide au départ. |
| `dateAjout` | texte | Date d'ajout à la collection, `AAAA-MM-JJ`. |
| `tmdb` | nombre ou `null` | Numéro du film sur TMDB, pour référence. `null` pour une saisie manuelle. |
| `jaquette` | texte ou `null` | Nom du fichier de la jaquette dans le dossier (`"jaquette.jpg"`), ou `null`. |

Les champs `titreAnglais`, `pays`, `classification`, `slogan` et `bandeAnnonce` (version 0.2.0), `scenaristes` et `compositeurs` (version 0.3.0), `dateSortie` (version 0.4.4) peuvent manquer dans une fiche plus ancienne : c'est équivalent à `null` (ou une liste vide). **Réglages → Fiches des films → Compléter les fiches** les ajoute sans toucher aux autres champs.

## Statuts

| Valeur | Libellé | Sens |
|---|---|---|
| `pas-vu` | Pas encore vu | Acheté, pas encore regardé. Statut par défaut. |
| `vu` | Vu | Vu, pas envie de le revoir de sitôt. |
| `a-revoir` | À revoir | Bon à revoir de temps en temps. |
| `incontournable` | Incontournable | Mes films préférés, à lancer n'importe quand. |

## Exemple

```json
{
  "id": "dune-2021",
  "titre": "Dune",
  "titreOriginal": null,
  "titreAnglais": null,
  "annee": 2021,
  "duree": 155,
  "pays": ["États-Unis", "Canada"],
  "classification": "U",
  "realisateurs": ["Denis Villeneuve"],
  "acteurs": [
    { "nom": "Timothée Chalamet", "role": "Paul Atreides" },
    { "nom": "Rebecca Ferguson", "role": "Lady Jessica" }
  ],
  "genres": ["Science-Fiction", "Aventure"],
  "saga": "Dune - Saga",
  "slogan": "…",
  "synopsis": "L'histoire de Paul Atreides…",
  "bandeAnnonce": "https://www.youtube.com/watch?v=XXXXXXXXXXX",
  "formats": ["4k"],
  "statut": "incontournable",
  "critique": "",
  "dateAjout": "2026-11-30",
  "tmdb": 438631,
  "jaquette": "jaquette.jpg"
}
```

## D'où viennent les informations

Au moment de l'ajout, l'application interroge [TMDB](https://www.themoviedb.org/) et **recopie** les informations dans la fiche, avec la jaquette choisie. Ensuite, elle ne dépend plus de TMDB : la collection s'affiche uniquement à partir des fichiers du dépôt. Un film introuvable sur TMDB se saisit à la main.
