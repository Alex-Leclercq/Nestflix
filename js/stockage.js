// Nestflix – stockage local dans le navigateur (IndexedDB), pour afficher la collection sans attendre.
// Trois « magasins » :
// - films     : copie locale des fiches { id, film, sha, jaquetteSha } (sha = empreinte du fichier sur GitHub) ;
// - meta      : réglages (dépôt, jetons) et état de la synchronisation ;
// - jaquettes : images des jaquettes, rangées par empreinte, pour rester disponibles hors ligne.

const VERSION_BASE = 1;

export function ouvrirStockage(nom = "nestflix", { version = VERSION_BASE } = {}) {
  return new Promise((resoudre, rejeter) => {
    const demande = indexedDB.open(nom, version);
    demande.onupgradeneeded = () => {
      const base = demande.result;
      const existe = (magasin) => base.objectStoreNames.contains(magasin);
      if (!existe("films")) base.createObjectStore("films", { keyPath: "id" });
      if (!existe("meta")) base.createObjectStore("meta");
      if (!existe("jaquettes")) base.createObjectStore("jaquettes");
    };
    demande.onsuccess = () => {
      const base = demande.result;
      // Une version plus récente de l'application a besoin de la base : on la libère.
      base.onversionchange = () => base.close();
      resoudre(creerStockage(base));
    };
    demande.onerror = () => rejeter(demande.error);
  });
}

function creerStockage(base) {
  function executer(magasin, mode, action) {
    return new Promise((resoudre, rejeter) => {
      const transaction = base.transaction(magasin, mode);
      const demande = action(transaction.objectStore(magasin));
      transaction.oncomplete = () => resoudre(demande?.result);
      transaction.onerror = () => rejeter(transaction.error);
      transaction.onabort = () => rejeter(transaction.error);
    });
  }

  const lire = (magasin, cle) => executer(magasin, "readonly", (m) => m.get(cle));
  const lireTout = (magasin) => executer(magasin, "readonly", (m) => m.getAll());
  const ecrire = (magasin, valeur, cle) => executer(magasin, "readwrite", (m) => m.put(valeur, cle));
  const supprimer = (magasin, cle) => executer(magasin, "readwrite", (m) => m.delete(cle));
  const vider = (magasin) => executer(magasin, "readwrite", (m) => m.clear());

  return {
    lireFilms: () => lireTout("films"),
    lireFilm: (id) => lire("films", id),
    ecrireFilm: (entree) => ecrire("films", entree),
    supprimerFilm: (id) => supprimer("films", id),
    viderFilms: () => vider("films"),

    lireMeta: (cle) => lire("meta", cle),
    ecrireMeta: (cle, valeur) => ecrire("meta", valeur, cle),
    supprimerMeta: (cle) => supprimer("meta", cle),

    lireJaquette: (sha) => lire("jaquettes", sha),
    ecrireJaquette: (sha, octets) => ecrire("jaquettes", octets, sha),
    // Toutes les jaquettes en une seule lecture (bien plus rapide que de les lire une par une) :
    // Map sha → octets.
    lireToutesJaquettes: () => new Promise((resoudre, rejeter) => {
      const transaction = base.transaction("jaquettes", "readonly");
      const magasin = transaction.objectStore("jaquettes");
      const cles = magasin.getAllKeys();
      const valeurs = magasin.getAll();
      transaction.oncomplete = () => resoudre(new Map(cles.result.map((cle, i) => [cle, valeurs.result[i]])));
      transaction.onerror = () => rejeter(transaction.error);
      transaction.onabort = () => rejeter(transaction.error);
    }),

    fermer: () => base.close(),
  };
}
