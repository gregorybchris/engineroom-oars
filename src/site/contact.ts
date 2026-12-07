import { uploadPhotos } from "./photos";

/** Messages from the contact page go to this Formspree form, which emails them on. Photos go to Vercel Blob; the email links to them. */
export const FORMSPREE_URL = "https://formspree.io/f/xzegblor";

/** What the contact page sends. */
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

/** Formspree turned the message down. `message` is its reason, fit to show on the page. */
export class SendFailed extends Error {}

const SUBJECTS: Record<ContactMessage["kind"] | Topic, string> = {
  register: "Club registration",
  design: "A design is wrong",
  idea: "An idea for the site",
  other: "Something else",
  feedback: "Feedback",
};

/**
 * Uploads the photos, then sends the message, with links to the photos, through Formspree.
 * `onProgress` reports the photo upload, from 0 to 1. Throws `SendFailed` with a reason to show if either step is turned down.
 */
export async function sendContact(m: ContactMessage, onProgress?: (done: number) => void): Promise<void> {
  let photos: string[] = [];
  if (m.images.length) {
    try {
      photos = await uploadPhotos(m.images, onProgress);
    } catch (e) {
      console.error("photo upload failed", e);
      throw new SendFailed("The photos couldn't be uploaded. Please try again, or send fewer photos.");
    }
  }

  const data = new FormData();
  const subject = m.kind === "register" ? `${SUBJECTS.register}: ${m.clubName}` : `${SUBJECTS[m.topic]}${m.club ? `: ${m.club}` : ""}`;
  data.set("_subject", `EngineRoom Oars – ${subject}`);
  data.set("topic", m.kind === "register" ? "register" : m.topic);
  data.set("email", m.email); // Formspree uses "email" as the reply-to address
  if (m.kind === "register") {
    data.set("club_name", m.clubName);
    data.set("website", m.website);
    data.set("club_type", m.clubType);
    if (m.about) data.set("about", m.about);
  } else {
    if (m.club) data.set("club", m.club);
    data.set("message", m.message);
  }
  if (photos.length) data.set("photos", photos.join("\n"));

  const res = await fetch(FORMSPREE_URL, { method: "POST", body: data, headers: { Accept: "application/json" } });
  if (res.ok) return;
  const body = (await res.json().catch(() => null)) as { error?: string; errors?: { message?: string }[] } | null;
  const reason = body?.errors?.map((e) => e.message).filter(Boolean).join(" ") || body?.error;
  throw new SendFailed(reason || `The message couldn't be sent (error ${res.status}).`);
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
export const MAX_IMAGE_MB = 30;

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
