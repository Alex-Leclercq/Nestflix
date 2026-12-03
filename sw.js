// Nestflix – service worker : rend l'application utilisable hors ligne.
// Changer CACHE à chaque version pour que les téléphones récupèrent les nouveaux fichiers.

const CACHE = "nestflix-v0.4.40";

const FICHIERS_APPLICATION = [
  "./",
  "index.html",
  "css/app.css",
  "js/app.js",
  "js/films.js",
  "js/navigation.js",
  "js/github.js",
  "js/stockage.js",
  "js/synchro.js",
  "js/tmdb.js",
  "manifest.webmanifest",
  "icones/logo.svg",
  "icones/icone.svg",
  "icones/icone-192.png",
  "icones/icone-512.png",
  "icones/icone-maskable-512.png",
  "polices/fraunces.woff2",
  "polices/inter.woff2",
];

self.addEventListener("install", (evenement) => {
  // cache: "reload" : toujours télécharger depuis le serveur, pas depuis le cache du navigateur.
  const requetes = FICHIERS_APPLICATION.map((fichier) => new Request(fichier, { cache: "reload" }));
  evenement.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requetes)));
  self.skipWaiting();
});

self.addEventListener("activate", (evenement) => {
  evenement.waitUntil(
    caches.keys().then((noms) =>
      Promise.all(noms.filter((nom) => nom !== CACHE).map((nom) => caches.delete(nom)))
    )
  );
  self.clients.claim();
});

// Fichiers de l'application : d'abord le cache, sinon le réseau.
// GitHub et TMDB passent directement par le réseau.
self.addEventListener("fetch", (evenement) => {
  const requete = evenement.request;
  if (requete.method !== "GET" || new URL(requete.url).origin !== self.location.origin) return;
  evenement.respondWith(
    caches.match(requete, { ignoreSearch: true }).then((reponse) => reponse || fetch(requete))
  );
});
