// Nestflix – client de l'API TMDB (The Movie Database), utilisé seulement au moment d'ajouter un film.
// La clé est saisie dans les Réglages et n'est envoyée qu'à api.themoviedb.org.
// Deux sortes de clés sont acceptées : la « clé d'API » (32 caractères) ou le « jeton d'accès en lecture » (long).

const API = "https://api.themoviedb.org/3";
const IMAGES = "https://image.tmdb.org/t/p/";

export class ErreurTmdb extends Error {
  constructor(message, statut) {
    super(message);
    this.name = "ErreurTmdb";
    this.statut = statut;
  }
}

export const estCleCourte = (cle) => /^[0-9a-f]{32}$/i.test(cle.trim());

// Adresse d'une image TMDB. Tailles utiles : w185 (vignette), w342 (liste), w780 (jaquette enregistrée).
export const urlImage = (chemin, taille = "w342") => `${IMAGES}${taille}${chemin}`;

export function creerClientTmdb({ cle, fetch: appeler = (...a) => fetch(...a) }) {
  const propre = cle.trim();

  async function requete(chemin, parametres = {}) {
    const url = new URL(API + chemin);
    for (const [nom, valeur] of Object.entries(parametres)) url.searchParams.set(nom, valeur);
    const entetes = { Accept: "application/json" };
    if (estCleCourte(propre)) url.searchParams.set("api_key", propre);
    else entetes.Authorization = `Bearer ${propre}`;
    let reponse;
    try {
      reponse = await appeler(url, { headers: entetes });
    } catch {
      throw new ErreurTmdb("Pas de connexion à TMDB.", 0);
    }
    if (reponse.status === 401) throw new ErreurTmdb("Clé TMDB invalide.", 401);
    if (reponse.status === 404) throw new ErreurTmdb("Film introuvable sur TMDB.", 404);
    if (reponse.status === 429) throw new ErreurTmdb("Trop de demandes à TMDB : réessayer dans un instant.", 429);
    if (!reponse.ok) throw new ErreurTmdb(`Erreur TMDB (${reponse.status}).`, reponse.status);
    return reponse.json();
  }

  return {
    // Vérifie la clé : une recherche minimale.
    async verifier() {
      await requete("/configuration");
      return true;
    },

    // Films dont le titre correspond, en français. annee : année de sortie, pour affiner (facultative).
    async rechercher(texte, annee = null) {
      const parametres = { query: texte, language: "fr-FR", include_adult: "false" };
      if (annee) parametres.primary_release_year = String(annee);
      const resultat = await requete("/search/movie", parametres);
      return resultat.results ?? [];
    },

    // Toutes les affiches d'un film (toutes langues), et celle retenue en France.
    async affiches(id) {
      const numero = encodeURIComponent(id);
      const [fiche, images] = await Promise.all([
        requete(`/movie/${numero}`, { language: "fr-FR" }),
        requete(`/movie/${numero}/images`),
      ]);
      return { poster_path: fiche.poster_path ?? null, images };
    },

    // Fiche complète, avec tout ce que TMDB sait du film : détails, générique complet, vidéos,
    // classifications par pays, traductions, mots-clés, identifiants (IMDb…), titres alternatifs,
    // plateformes. Les images sont demandées à part, sans filtre de langue : toutes les affiches.
    // La réponse est enregistrée telle quelle dans le dépôt (tmdb.json), à côté de la fiche.
    async details(id) {
      const numero = encodeURIComponent(id);
      const [fiche, images] = await Promise.all([
        requete(`/movie/${numero}`, {
          language: "fr-FR",
          append_to_response: "credits,videos,release_dates,translations,keywords,external_ids,alternative_titles,watch/providers",
          include_video_language: "fr,en,null",
        }),
        requete(`/movie/${numero}/images`),
      ]);
      return { ...fiche, images };
    },
  };
}

// Télécharge une affiche (octets JPEG) pour la copier dans le dépôt.
export async function telechargerAffiche(chemin, { fetch: appeler = (...a) => fetch(...a) } = {}) {
  let reponse;
  try {
    reponse = await appeler(urlImage(chemin, "w780"));
  } catch {
    throw new ErreurTmdb("Impossible de télécharger la jaquette.", 0);
  }
  if (!reponse.ok) throw new ErreurTmdb(`Impossible de télécharger la jaquette (${reponse.status}).`, reponse.status);
  return new Uint8Array(await reponse.arrayBuffer());
}
