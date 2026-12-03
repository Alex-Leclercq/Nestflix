// Nestflix – navigation : quel écran ramène où avec le bouton retour.
// L'historique de l'application reste toujours un chemin simple depuis un onglet de départ, la
// collection ou les incontournables (passer de l'un à l'autre remplace le départ) :
//   collection (ou incontournables) → fiche d'un film → changer la jaquette
//   collection (ou incontournables) → ajouter → film trouvé sur TMDB (ou import, ou saisie à la main)
//   fiche d'un film → page d'une saga ou d'une personne (réalisateur, acteur…) → fiche d'un autre film
// Retour depuis une fiche : la liste d'où elle a été ouverte, jamais une autre fiche ouverte avant.
// Retour depuis la collection ou les incontournables : l'application se ferme.

export const RACINE = "#/";
const LISTES = ["collection", "incontournables", "nom"];

export const normaliserAdresse = (adresse) => (!adresse || adresse === "#" || adresse === "#/" ? RACINE : adresse);

const morceaux = (adresse) => normaliserAdresse(adresse).replace(/^#\/?/, "").split("/");
const nomDe = (adresse) => morceaux(adresse)[0] || "collection";
// Onglet de départ de la pile : la collection ou les incontournables.
const ONGLETS = ["collection", "incontournables"];
const depart = (pile) => (pile.length && ONGLETS.includes(nomDe(pile[0])) ? normaliserAdresse(pile[0]) : RACINE);

// pile : adresses de l'historique de l'application, de la collection (pile[0]) à l'écran affiché.
// Renvoie le chemin d'écrans voulu pour arriver à « cible ».
export function chaineNavigation(pile, cible) {
  const adresse = normaliserAdresse(cible);
  const dejaLa = pile.indexOf(adresse);
  if (dejaLa >= 0) return pile.slice(0, dejaLa + 1);
  const [nom, parametre] = morceaux(adresse);
  switch (nom || "collection") {
    case "collection":
      return [RACINE];
    case "incontournables":
      return [adresse];
    case "film":
      // La fiche s'empile sur la dernière liste ouverte (collection ou incontournables).
      for (let i = pile.length - 1; i >= 0; i--) {
        if (LISTES.includes(nomDe(pile[i]))) return [...pile.slice(0, i + 1), adresse];
      }
      return [depart(pile), adresse];
    case "nom":
      // Page d'une saga ou d'une personne : au-dessus de l'écran d'où on l'ouvre (la fiche d'un film).
      return [...pile, adresse];
    case "jaquette":
      return [...chaineNavigation(pile, `#/film/${parametre}`), adresse];
    case "ajouter":
      return parametre ? [...chaineNavigation(pile, "#/ajouter"), adresse] : [depart(pile), adresse];
    case "import":
    case "saisie":
      return [...chaineNavigation(pile, "#/ajouter"), adresse];
    default:
      // Réglages : directement au-dessus de l'onglet de départ.
      return [depart(pile), adresse];
  }
}
