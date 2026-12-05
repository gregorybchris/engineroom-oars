/**
 * What the public page knows about a club. It holds only public facts and our own drawing:
 * no status, method, difficulty, notes or other sites' images.
 */
export interface SiteClub {
  slug: string;
  name: string;
  /** Other names the club goes by. Used for search. */
  aliases: string[];
  country: string;
  location: string;
  category: string;
  website: string | null;
  /** URL of the EngineRoom SVG, or null when we have no drawing yet. */
  svg: string | null;
}

export interface SiteData {
  clubs: SiteClub[];
}

/** Where the public page loads its data, in the dev server and in the built site. */
export const SITE_DATA_URL = "/site-data.json";
