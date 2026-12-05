/**
 * What the contact page sends. Sending isn't connected yet: the site is static. To wire it up,
 * replace `sendContact` with a call to a form service or an API route; the page needs no other change.
 */
export interface FeedbackMessage {
  kind: "feedback";
  email: string;
  topic: Exclude<Topic, "register">;
  /** Slug of the club the message is about, if any. */
  club: string;
  message: string;
  /** Photos, for "A design is wrong". Empty for other topics. */
  images: File[];
}

export interface ClubRegistration {
  kind: "register";
  email: string;
  clubName: string;
  website: string;
  clubType: string;
  about: string;
  images: File[];
}

export type ContactMessage = FeedbackMessage | ClubRegistration;

export class NotConnected extends Error {
  constructor() {
    super("Sending isn't set up yet");
  }
}

export async function sendContact(_message: ContactMessage): Promise<void> {
  throw new NotConnected();
}

/** The contact form's topics. Each one shows its own fields. */
export const TOPICS = [
  { value: "register", label: "Register my club" },
  { value: "design", label: "A design is wrong" },
  { value: "idea", label: "An idea for the site" },
  { value: "other", label: "Something else" },
] as const;
export type Topic = (typeof TOPICS)[number]["value"];

export const MAX_IMAGES = 10;
export const MAX_IMAGE_MB = 15;

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

/** Accepts "club.org" as well as "https://club.org". Returns null if it can't be a web address. */
export function normalizeUrl(s: string): string | null {
  const t = s.trim();
  if (!t) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    return u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}
