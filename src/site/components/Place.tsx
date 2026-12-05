import { Globe } from "lucide-react";
import { flag } from "@/lib/flag";
import { cn } from "@/lib/utils";

/** Names can carry a trailing country code, as in "Argentina - ARG", so the place may be empty. */
export function Place({ club, wrap }: { club: { country: string; location: string }; wrap?: boolean }) {
  return (
    <span className={cn("flex min-w-0 gap-1.5", wrap ? "items-start" : "items-center")}>
      <span aria-hidden>{flag(club.country)}</span>
      <span className={wrap ? "min-w-0 break-words" : "truncate"}>{[club.location, club.country].filter(Boolean).join(", ")}</span>
    </span>
  );
}

export function WebsiteLink({ url }: { url: string }) {
  let host = url;
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    // Keep the raw text for a malformed URL.
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="inline-flex min-w-0 max-w-full items-center gap-1.5 text-muted underline-offset-[3px] hover:text-fg hover:underline">
      <Globe className="size-3.5 shrink-0 text-subtle" />
      <span className="truncate">{host}</span>
    </a>
  );
}
