# Nestflix 🦉🎬

**Nestflix** est une application pour mon téléphone Android. Elle recense ma collection de films (DVD, Blu-ray et 4K) et m'aide à choisir quoi regarder.

## Ce que fait l'application

- **Ma collection :** toutes mes jaquettes en grille, avec le titre, la durée et l'année. Une pastille sur la jaquette indique le statut (étoile pour un incontournable, flèche pour « À revoir », coche pour « Vu »).
- **Durée :** un curseur « Moins de 1 h 20 » ne garde que les films qui tiennent dans le temps que j'ai devant moi.
- **Recherche :** par titre, réalisateur, acteur, genre ou saga, sans tenir compte des accents (« amelie » trouve « Amélie »).
- **Filtres :** statut, format (DVD, Blu-ray, 4K) et genre.
- **Classement :** par titre, les films d'une même saga sont à la suite, par ordre de sortie, rangés au nom de la saga (tous les Harry Potter à « Harry Potter », de 2001 à 2011) ; ou par durée, année, réalisateur, genre, saga, statut ou ajout récent. Par réalisateur ou par genre, les films sont rangés en sections.
- **Au hasard :** tire un film parmi ceux affichés.
- **Incontournables :** un onglet avec mes films préférés, ceux que je peux lancer n'importe quand.
- **Jaquette en grand :** sur la fiche, un appui sur la jaquette l'ouvre en plein écran : zoom à deux doigts (jusqu'à ×5), double appui pour zoomer ou revenir, glisser pour se déplacer, molette sur ordinateur ; fermeture par ✕, Échap ou le geste retour du téléphone.
- **Fiche d'un film :** jaquette, titre français, titre en VO et titre anglais (quand ils diffèrent), année, durée, pays, formats, classification (« -12 »…), genres, slogan, synopsis, réalisateur, scénario, musique, acteurs principaux et saga. Un nom (saga, réalisateur, acteur…) ouvre sa page : les films de ma collection qui lui sont liés, par date de sortie ; le retour ramène à la fiche.
- **Mon statut :** *Pas encore vu*, *Vu* (pas envie de le revoir de sitôt), *À revoir* (bon à revoir de temps en temps) ou *Incontournable*.
- **Ma critique :** un texte libre, enregistré sur la fiche.
- **Ajouter un film :** je tape quelques lettres du titre, je choisis le bon film, puis la jaquette qui ressemble le plus à mon boîtier parmi toutes les affiches de TMDB (françaises en premier, la langue indiquée sur chacune), le format et le statut. Tout est recopié dans mon dépôt, avec la réponse complète de TMDB (`tmdb.json`) : une information qu'on voudra afficher plus tard sera déjà là.
- **Compléter les fiches :** Réglages → Fiches des films ajoute aux films enregistrés avant une nouvelle version les informations qui leur manquent, sans toucher au statut, à la critique, aux formats ni à la jaquette.
- **Importer une liste :** depuis l'écran d'ajout, je colle une liste (un film par ligne : « Titre (année) ; 4K »). L'application retrouve chaque film sur TMDB, me laisse vérifier ou corriger chaque correspondance, puis ajoute tout d'un coup, avec la jaquette retenue en France.
- **Changer la jaquette :** depuis la fiche d'un film, je choisis une autre affiche parmi toutes celles de TMDB, ou je prends mon boîtier en photo.
- **Saisie à la main :** pour un film introuvable sur TMDB, avec une photo de la jaquette prise avec le téléphone.
- **Retirer un film :** depuis sa fiche, après confirmation.

- **Retour arrière :** depuis une fiche, le retour ramène à la liste d'où elle a été ouverte (jamais à une autre fiche vue avant) ; depuis un autre onglet ou les réglages, à la collection ; depuis la collection, il ferme l'application. Depuis « Changer la jaquette » ou la page d'une saga ou d'une personne, il ramène à la fiche du film.

## Choix techniques

- **Application web installable (PWA)** : elle s'ajoute à l'écran d'accueil comme une vraie application et s'affiche hors ligne. Pas de store, pas de compilation.
- **HTML, CSS et JavaScript simples**, sans framework ni étape de build.
- **Sans base de données :** GitHub sert de stockage, réparti sur deux dépôts.

| Dépôt | Visibilité | Contenu |
|---|---|---|
| `Nestflix` (celui-ci) | **Public** | Uniquement le code de l'application. Publié gratuitement sur GitHub Pages. Aucun film, aucun secret. |
| `Nestflix-Films` | **Privé** | Ma collection : un dossier par film dans `films/`, avec `film.json` et `jaquette.jpg`. |

Le format d'une fiche est décrit dans [docs/format-film.md](docs/format-film.md).

### TMDB, seulement au moment de l'ajout

Les informations des films (réalisateur, acteurs, synopsis, durée, genres, affiches) viennent de [TMDB](https://www.themoviedb.org/). Elles sont **recopiées** dans le dépôt au moment de l'ajout. Ensuite, l'application ne dépend plus de TMDB : si son API change ou ferme, la collection reste intacte, et l'ajout reste possible à la main.

### Synchronisation

- Le dépôt `Nestflix-Films` est la référence. Le téléphone en garde une copie (IndexedDB) pour afficher la collection aussitôt, même hors ligne.
- À l'ouverture et à chaque retour dans l'application, elle compare le dernier commit du dépôt avec celui de la dernière synchronisation, et ne télécharge que les fiches qui ont changé. Les jaquettes sont ensuite téléchargées en arrière-plan, puis gardées sur le téléphone.
- Les modifications (ajout, statut, critique, suppression) partent directement vers GitHub : elles demandent une connexion. Un ajout ou une suppression fait un seul commit (fiche et jaquette ensemble).
- Si une fiche a été modifiée ailleurs (depuis le PC) entre-temps, la modification est refaite sur la nouvelle version : rien n'est écrasé.

## Sécurité

| Risque | Protection |
|---|---|
| Vol du jeton GitHub | Jeton limité au seul dépôt `Nestflix-Films` et aux seuls fichiers, révocable à tout moment depuis GitHub. |
| Injection de code via un texte (titre, synopsis, critique) | Les textes sont toujours affichés comme du texte, jamais interprétés comme du HTML. |
| Envoi de données vers un autre site | Une politique de sécurité du contenu (CSP) n'autorise que les fichiers de l'application, `api.github.com`, `api.themoviedb.org` et `image.tmdb.org`. |
| Jeton ou clé publiés par erreur | Ils ne sont saisis que dans l'application, jamais écrits dans un fichier du projet. |
| Films modifiés ou supprimés par erreur | L'historique Git permet de tout restaurer. |

## Installer sur le téléphone

1. Ouvrir https://alex-leclercq.github.io/Nestflix/ dans Chrome sur le téléphone, puis menu **⋮ → Installer l'application**.
2. **Jeton GitHub** : sur GitHub, **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
   - *Repository access* : **Only select repositories** → `Nestflix-Films` uniquement.
   - *Permissions* : **Contents** → **Read and write**. Rien d'autre.
   - *Expiration* : une date limite, par exemple un an.
   Puis dans l'application : **Réglages → Connexion à GitHub**, coller le jeton, **Enregistrer et tester**.
3. **Clé TMDB** : créer un compte gratuit sur [themoviedb.org](https://www.themoviedb.org/signup), puis **Paramètres → API → Créer** (usage personnel). Copier la « Clé d'API » ou le « Jeton d'accès en lecture », puis dans l'application : **Réglages → Clé TMDB**, **Enregistrer et tester**.

## Tester sur l'ordinateur

```
powershell -ExecutionPolicy Bypass -File outils\serveur-local.ps1 -Port 8090
```

Puis ouvrir http://localhost:8090 (l'application) et http://localhost:8090/tests/test-films.html (les tests, sans réseau ni jeton).

## Organisation du code

| Fichier | Rôle |
|---|---|
| `index.html` | La page de l'application : en-tête, contenu, barre de navigation. |
| `css/app.css` | L'apparence « salle obscure », aux couleurs de l'icône. |
| `js/app.js` | L'interface : écrans, navigation, affichage. |
| `js/films.js` | Les fiches : identifiant, durée, recherche, filtres, classement, conversion depuis TMDB. |
| `js/tmdb.js` | Les échanges avec l'API TMDB (recherche, fiche, affiches). |
| `js/github.js` | Les échanges avec l'API GitHub. |
| `js/synchro.js` | La synchronisation, l'ajout, la modification et la suppression d'un film. |
| `js/stockage.js` | La copie locale sur le téléphone (IndexedDB). |
| `sw.js` | Le « service worker » qui garde l'application pour l'utiliser hors ligne. |
| `icones/` | L'icône (le N en bois et le hibou) et ses déclinaisons. |
| `tests/` | Les tests des fiches et de la synchronisation, avec un faux GitHub en mémoire. |

## Feuille de route

- [x] Architecture (PWA, deux dépôts, TMDB à l'ajout seulement)
- [x] Format d'une fiche film
- [x] Collection, recherche, filtre par durée, filtres, classements, « Au hasard »
- [x] Fiche d'un film, statut, critique, suppression
- [x] Ajout d'un film par recherche TMDB, avec choix de la jaquette
- [x] Saisie manuelle avec photo de la jaquette
- [ ] Modifications hors ligne (file d'attente)
- [ ] Modifier une fiche à la main (titre, format, jaquette)
- [ ] Scan du code-barres (en option)

---

Ce produit utilise l'API TMDB mais n'est ni approuvé ni certifié par TMDB.
