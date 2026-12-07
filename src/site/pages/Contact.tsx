import { CircleCheck, ImagePlus, LoaderCircle, Send, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/misc";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { PageColumn } from "../components/SiteShell";
import { isEmail, MAX_IMAGE_MB, MAX_IMAGES, normalizeUrl, SendFailed, sendContact, TOPICS, type ContactMessage, type Topic } from "../contact";
import type { SiteClub } from "../types";

type Errors = Record<string, string>;

/** Bigger fields on phones: 44px tall with 16px text, so iOS doesn't zoom in. */
const FIELD = "h-11 text-[16px] sm:h-10 sm:text-[14px]";

function readTopic(): Topic | "" {
  const t = new URLSearchParams(location.search).get("topic");
  return TOPICS.find((x) => x.value === t)?.value ?? "";
}

function Field({ id, label, optional, hint, error, children }: { id: string; label: string; optional?: boolean; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium text-fg">
        {label}
        {optional && <span className="font-normal text-subtle"> (optional)</span>}
      </label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-[12.5px] leading-5 text-subtle">{hint}</p>}
      {error && <p id={`${id}-error`} className="text-[12.5px] leading-5 text-danger">{error}</p>}
    </div>
  );
}

/** Props that link a field to its hint or error, for screen readers. */
const described = (id: string, errors: Errors, hint?: boolean) => ({
  id,
  "aria-invalid": errors[id] ? true : undefined,
  "aria-describedby": errors[id] ? `${id}-error` : hint ? `${id}-hint` : undefined,
});

/** Photo picker: tap to choose, or drop files on it. Shows a thumbnail of each photo with a remove button. */
function ImagePicker({ id, files, onChange, error }: { id: string; files: File[]; onChange: (f: File[]) => void; error?: string }) {
  const [over, setOver] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const add = (list: FileList | null) => {
    const picked = [...(list ?? [])];
    const images = picked.filter((f) => f.type.startsWith("image/"));
    const small = images.filter((f) => f.size <= MAX_IMAGE_MB * 1024 * 1024);
    const next = [...files, ...small].slice(0, MAX_IMAGES);
    const dropped = picked.length - (next.length - files.length);
    setNote(dropped > 0 ? `${dropped} ${dropped === 1 ? "file was" : "files were"} left out: only images up to ${MAX_IMAGE_MB} MB, and ${MAX_IMAGES} at most.` : null);
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={id}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          add(e.dataTransfer.files);
        }}
        className={cn(
          "flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-card border border-dashed px-4 py-5 text-center transition-colors",
          over ? "border-accent bg-accent-soft" : "border-border-strong bg-sunken hover:bg-hover",
          error && "border-danger",
          "has-[:focus-visible]:border-accent has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-accent/15",
        )}
      >
        <ImagePlus className="size-5 text-muted" />
        <span className="text-[14px] font-medium text-fg">{files.length ? "Add more photos" : "Add photos"}</span>
        <span className="text-[12.5px] leading-5 text-subtle">Tap to choose, or drop them here. Up to {MAX_IMAGES}, {MAX_IMAGE_MB} MB each.</span>
        <input
          id={id}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : `${id}-hint`}
          onChange={(e) => {
            add(e.currentTarget.files);
            e.currentTarget.value = ""; // so the same photo can be chosen again after removing it
          }}
        />
      </label>
      {files.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-label="Chosen photos">
          {files.map((f, i) => (
            <li key={`${f.name}-${f.size}-${f.lastModified}`} className="relative aspect-square overflow-hidden rounded-field border border-border bg-sunken">
              <img src={urls[i]} alt={f.name} className="size-full object-cover" />
              <button
                type="button"
                aria-label={`Remove ${f.name}`}
                onClick={() => onChange(files.filter((_, j) => j !== i))}
                className="absolute right-1 top-1 flex size-10 cursor-pointer items-center justify-center rounded-full sm:size-8"
              >
                <span className="flex size-7 items-center justify-center rounded-full border border-border bg-surface/95 text-fg shadow-input sm:size-6">
                  <X className="size-3.5" />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {note && <p className="text-[12.5px] leading-5 text-warn">{note}</p>}
    </div>
  );
}

export function Contact({ clubs }: { clubs: SiteClub[] }) {
  const uid = useId();
  const f = (name: string) => `${uid}-${name}`;
  const params = new URLSearchParams(location.search);
  const about = clubs.find((c) => c.slug === params.get("club")) ?? null;

  // The topic decides which fields show. It can come from the link, as in /contact?topic=design&club=<slug>.
  const [topic, setTopicState] = useState<Topic | "">(() => readTopic());
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [failure, setFailure] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const form = useRef<HTMLFormElement>(null);

  const [email, setEmail] = useState("");
  const [club, setClub] = useState(about?.name ?? "");
  const [message, setMessage] = useState("");
  // Registering a club. Opened from a club with no design, these start with what the site already knows.
  const [clubName, setClubName] = useState(about?.name ?? "");
  const [website, setWebsite] = useState(about?.website ?? "");
  const [clubType, setClubType] = useState(about?.category ?? "");
  const [info, setInfo] = useState("");
  const [images, setImages] = useState<File[]>([]);

  // Club types as in the list's filter, most common first.
  const types = useMemo(() => {
    const n = new Map<string, number>();
    for (const c of clubs) if (c.category) n.set(c.category, (n.get(c.category) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([t]) => ({ value: t, label: t }));
  }, [clubs]);

  const setTopic = (t: string) => {
    setTopicState(t as Topic);
    setErrors({});
    setState("idle");
    const p = new URLSearchParams(location.search);
    p.set("topic", t);
    history.replaceState(history.state, "", `/contact?${p}`);
  };

  const validate = (): Errors => {
    const e: Errors = {};
    if (!topic) {
      e[f("topic")] = "Please choose a topic.";
      return e;
    }
    if (topic === "register") {
      if (!clubName.trim()) e[f("club-name")] = "Please add the club's name.";
      if (!normalizeUrl(website)) e[f("website")] = website.trim() ? "That doesn't look like a web address." : "Please add the club's website.";
      if (!clubType) e[f("club-type")] = "Please choose the kind of club.";
      if (images.length === 0) e[f("images")] = "Please add at least one photo of the blades.";
    } else {
      if (topic === "design" && !club.trim()) e[f("club")] = "Please say which club's design is wrong.";
      if (!message.trim()) e[f("message")] = topic === "design" ? "Please say what's wrong with it." : "Please write a message.";
    }
    if (!isEmail(email)) e[f("email")] = email.trim() ? "That doesn't look like an email address." : "Please add your email, so I can reply.";
    return e;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) {
      form.current?.querySelector<HTMLElement>(`[id="${first}"]`)?.focus();
      return;
    }
    const msg: ContactMessage =
      topic === "register"
        ? { kind: "register", email: email.trim(), clubName: clubName.trim(), website: normalizeUrl(website)!, clubType, about: info.trim(), images }
        : { kind: "feedback", email: email.trim(), topic: topic as Exclude<Topic, "register">, club: about && club === about.name ? about.slug : club.trim(), message: message.trim(), images: topic === "design" ? images : [] };
    setState("sending");
    setProgress(null);
    try {
      await sendContact(msg, setProgress);
      setState("sent");
      window.scrollTo({ top: 0 });
    } catch (err) {
      setFailure(err instanceof SendFailed ? err.message : "It couldn't be sent. Please check your connection and try again.");
      setState("failed");
    }
  };

  /** After a message is sent: clear what was written, keep the email and topic. */
  const another = () => {
    setMessage("");
    setInfo("");
    setImages([]);
    setState("idle");
  };

  if (state === "sent") {
    return (
      <PageColumn title="Contact">
        <div role="status" className="flex flex-col items-start gap-4 rounded-card border border-border bg-sunken px-4 py-5">
          <div className="flex gap-2.5">
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-accent" />
            <div className="flex flex-col gap-1">
              <p className="text-[15px] font-medium text-fg">Thanks, your message was sent.</p>
              <p className="text-[14px] leading-6 text-muted">{topic === "register" ? "I'll look at the photos and reply to you by email." : "If it needs a reply, I'll write back by email."}</p>
            </div>
          </div>
          <Button type="button" variant="secondary" onClick={another} className="h-11 w-full text-[14px] sm:h-10 sm:w-auto sm:px-5">
            Send another message
          </Button>
        </div>
      </PageColumn>
    );
  }

  return (
    <PageColumn title="Contact" intro="Share what you think, point out a mistake, or send in your club's blades.">
      <form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-5">
        <Field id={f("topic")} label="Topic" error={errors[f("topic")]}>
          <Select {...described(f("topic"), errors)} aria-label="Topic" value={topic} onChange={setTopic} options={[...TOPICS]} placeholder="Choose a topic" className={cn(FIELD, "w-full")} />
        </Field>

        {topic === "register" && (
          <>
            <Field id={f("club-name")} label="Club name" error={errors[f("club-name")]}>
              <Input {...described(f("club-name"), errors)} autoComplete="organization" value={clubName} onChange={(e) => setClubName(e.target.value)} className={FIELD} />
            </Field>
            <Field id={f("website")} label="Club website" error={errors[f("website")]}>
              <Input {...described(f("website"), errors)} type="url" inputMode="url" autoComplete="url" placeholder="clubname.org" value={website} onChange={(e) => setWebsite(e.target.value)} className={FIELD} />
            </Field>
            <Field id={f("club-type")} label="Kind of club" error={errors[f("club-type")]}>
              <Select {...described(f("club-type"), errors)} aria-label="Kind of club" value={clubType} onChange={setClubType} options={types} placeholder="Choose one" className={cn(FIELD, "w-full")} />
            </Field>
            <Field id={f("images")} label="Photos of the blades" hint="A clear photo of an oar, or a picture of the design. More than one angle helps." error={errors[f("images")]}>
              <ImagePicker id={f("images")} files={images} onChange={setImages} error={errors[f("images")]} />
            </Field>
            <Field id={f("about")} label="About the club" optional hint="Where you row, anything about the colors, or who to ask.">
              <Textarea {...described(f("about"), errors, true)} value={info} onChange={(e) => setInfo(e.target.value)} rows={5} />
            </Field>
          </>
        )}

        {topic && topic !== "register" && (
          <>
            {topic === "design" && (
              <Field id={f("club")} label="Which club?" error={errors[f("club")]}>
                <Input {...described(f("club"), errors)} value={club} onChange={(e) => setClub(e.target.value)} placeholder="Club name" className={FIELD} />
              </Field>
            )}
            <Field
              id={f("message")}
              label={topic === "design" ? "What's wrong with it?" : "Message"}
              hint={topic === "design" ? "For example, which color or shape is off, and what it should be." : undefined}
              error={errors[f("message")]}
            >
              <Textarea {...described(f("message"), errors, topic === "design")} value={message} onChange={(e) => setMessage(e.target.value)} rows={6} />
            </Field>
            {topic === "design" && (
              <Field id={f("images")} label="Photos" optional hint="A photo of the oar, or the club's logo, makes it much easier to fix.">
                <ImagePicker id={f("images")} files={images} onChange={setImages} />
              </Field>
            )}
          </>
        )}

        {topic && (
          <Field id={f("email")} label="Your email" hint="Only used to reply to you." error={errors[f("email")]}>
            <Input {...described(f("email"), errors, true)} type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
          </Field>
        )}

        {state === "failed" && (
          <p role="alert" className="rounded-field border border-danger/25 bg-danger-soft px-3 py-2.5 text-[13px] leading-5 text-danger">
            {failure} Your answers are still here.
          </p>
        )}
        <Button type="submit" variant="primary" disabled={state === "sending"} className="h-11 w-full text-[14px] sm:h-10 sm:w-auto sm:self-start sm:px-5">
          {state === "sending" ? <LoaderCircle className="animate-spin" /> : <Send />}
          {state === "sending" && progress !== null && progress < 1 ? `Uploading photos… ${Math.round(progress * 100)}%` : topic === "register" ? "Register club" : "Send"}
        </Button>
      </form>
    </PageColumn>
  );
}
