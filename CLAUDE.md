# Nestflix – consignes pour Claude

Application web installable (PWA) qui recense ma collection de films (DVD, Blu-ray, 4K), pour un téléphone Android. Le contexte complet est dans le [README](README.md). Même architecture que CuiCui Cooking.

## Architecture

- **Ce dépôt (`Nestflix`, public)** : uniquement le code, publié sur GitHub Pages depuis `main`. Jamais de fiche, de jaquette ni de secret ici.
- **`Alex-Leclercq/Nestflix-Films` (privé)** : les films, un par dossier dans `films/<id>/` (`film.json` + `jaquette.jpg`).
- L'application lit et écrit via l'API REST de GitHub, avec un jeton saisi sur le téléphone, et garde une copie locale dans IndexedDB.
- TMDB ne sert qu'au moment de l'ajout : tout est recopié dans la fiche. Jamais d'appel à TMDB pour afficher la collection.
- Pas de framework, pas d'étape de build.
- Format des fiches et identifiants : [docs/format-film.md](docs/format-film.md). Le respecter strictement.

## Méthode de travail

- Toujours commencer par `git pull`.
- **Code** : une branche par fonctionnalité, puis une pull request. Ne jamais pousser du code directement sur `main` (= version installée sur le téléphone). Avant chaque fusion, demander l'accord de l'utilisateur en résumant la pull request.
- Tout en français : interface, noms de variables et de fonctions, commentaires, messages de commit.
- Commits signés avec l'adresse `36567716+Alex-Leclercq@users.noreply.github.com`.

## Sécurité (non négociable)

- **Jamais de données de film dans du HTML** : pas d'`innerHTML` ni de gabarit HTML avec un texte venant d'une fiche, de TMDB ou de GitHub. Utiliser `el()` de `js/app.js`.
- **Conserver la CSP** de `index.html`. Pas de nouveau domaine sans l'accord de l'utilisateur.
- **Aucune bibliothèque chargée depuis un site tiers.**
- **Le jeton GitHub et la clé TMDB** ne sont jamais écrits dans un fichier, un log ou un commit.
- Pour toute écriture via l'API, envoyer le SHA connu du fichier et traiter le conflit sans écraser.

## Pièges connus

- **À chaque modification d'un fichier de l'application**, incrémenter `CACHE` dans `sw.js` et `VERSION` dans `js/app.js`.
- Tout nouveau fichier de l'application doit être ajouté à `FICHIERS_APPLICATION` dans `sw.js`.
- Chemins toujours relatifs : le site est servi sous `/Nestflix/`.
- Toute modification de `js/films.js` ou `js/synchro.js` doit garder `tests/test-films.html` au vert.
- Tester avec le serveur local (`outils/serveur-local.ps1 -Port 8090`), en affichage mobile. Le service worker garde l'ancien code en cache : le désinscrire (ou incrémenter `CACHE`) avant de retester.
