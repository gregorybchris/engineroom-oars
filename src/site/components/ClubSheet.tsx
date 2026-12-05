import * as Dialog from "@radix-ui/react-dialog";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { Blade } from "@/components/Blade";
import { Place, WebsiteLink } from "@/site/components/Place";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { StatLabel } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import type { SiteClub } from "../types";
import { Link } from "../router";
import { Downloads } from "./Downloads";

/**
 * One club: the blade large, its details and downloads. A sheet from the bottom on phones and a
 * centered dialog on larger screens. Arrow keys, the buttons or a sideways swipe step through the list.
 */
export function ClubSheet({ club, list, onOpen }: { club: SiteClub | null; list: SiteClub[]; onOpen: (slug: string | null) => void }) {
  const index = club ? list.indexOf(club) : -1;
  const prev = index > 0 ? list[index - 1]! : null;
  const next = index >= 0 && index < list.length - 1 ? list[index + 1]! : null;
  const body = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!club) return;
    body.current?.scrollTo({ top: 0 });
    const on = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const to = e.key === "ArrowLeft" ? prev : e.key === "ArrowRight" ? next : null;
      if (to) {
        e.preventDefault();
        onOpen(to.slug);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [club, prev, next, onOpen]);

  return (
    <Dialog.Root open={!!club} onOpenChange={(o) => !o && onOpen(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fade-in fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          className={cn(
            "sheet-in fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col overflow-hidden rounded-t-[20px] border border-b-0 border-border bg-surface shadow-pop outline-none",
            "sm:dialog-in sm:inset-x-4 sm:bottom-auto sm:top-1/2 sm:mx-auto sm:max-h-[calc(100dvh-32px)] sm:max-w-[760px] sm:-translate-y-1/2 sm:rounded-[18px] sm:border-b",
          )}
        >
          {club && (
            <>
              {/* Grab handle: a hint that this is a sheet. Tapping outside or the X closes it. */}
              <div className="flex justify-center pt-2 sm:hidden" aria-hidden>
                <span className="h-1 w-10 rounded-full bg-border-strong" />
              </div>
              <div className="dotted-b flex items-start justify-between gap-3 px-4 pb-3 pt-2 sm:px-5 sm:py-4">
                <div className="min-w-0">
                  <Dialog.Title className="text-[17px] font-semibold leading-6 tracking-tight">{club.name}</Dialog.Title>
                  <div className="mt-0.5 text-[13px] text-muted"><Place club={club} wrap /></div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button size="icon" className="hidden size-10 sm:inline-flex sm:size-8" aria-label="Previous club" disabled={!prev} onClick={() => prev && onOpen(prev.slug)}><ChevronLeft /></Button>
                  <Button size="icon" className="hidden size-10 sm:inline-flex sm:size-8" aria-label="Next club" disabled={!next} onClick={() => next && onOpen(next.slug)}><ChevronRight /></Button>
                  <Dialog.Close asChild>
                    <Button size="icon" variant="ghost" className="size-10 sm:size-8" aria-label="Close"><X /></Button>
                  </Dialog.Close>
                </div>
              </div>

              <div
                ref={body}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:p-5"
                onTouchStart={(e) => (touch.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY })}
                onTouchEnd={(e) => {
                  const start = touch.current;
                  touch.current = null;
                  if (!start) return;
                  const dx = e.changedTouches[0]!.clientX - start.x;
                  const dy = e.changedTouches[0]!.clientY - start.y;
                  if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
                  const to = dx < 0 ? next : prev;
                  if (to) onOpen(to.slug);
                }}
              >
                <div className={cn("rounded-card border p-4 sm:p-6", club.svg ? "border-border bg-sunken" : "border-dashed border-border")}>
                  <div className="relative mx-auto max-w-[560px]">
                    <Blade img={club.svg} />
                    {!club.svg && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[12.5px] font-medium text-muted">No design yet</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex flex-col gap-5">
                  {club.svg ? (
                    <Downloads slug={club.slug} svg={club.svg} />
                  ) : (
                    <p className="text-[13px] leading-5 text-muted">
                      There's no drawing of this club's blade yet.{" "}
                      <Link href={`/contact?topic=register&club=${club.slug}`} className="font-medium text-fg underline decoration-border-strong underline-offset-[3px] hover:decoration-fg">
                        Send a photo
                      </Link>
                    </p>
                  )}
                  <div className="dotted-t grid grid-cols-1 gap-4 pt-4 sm:grid-cols-2">
                    <div className="min-w-0">
                      <StatLabel>Club type</StatLabel>
                      <div className="mt-1 text-[13px]">{club.category || <span className="text-subtle">Not known</span>}</div>
                    </div>
                    {club.website && (
                      <div className="min-w-0">
                        <StatLabel>Website</StatLabel>
                        <div className="mt-1 text-[13px]"><WebsiteLink url={club.website} /></div>
                      </div>
                    )}
                    {club.svg && (
                      <div className="min-w-0 sm:col-span-2">
                        <Link href={`/contact?topic=design&club=${club.slug}`} className="inline-flex min-h-10 items-center text-[13px] font-medium text-muted underline decoration-border-strong underline-offset-[3px] hover:text-fg hover:decoration-fg sm:min-h-0">
                          Something wrong with this design? Report it
                        </Link>
                      </div>
                    )}
                    {club.aliases.length > 0 && (
                      <div className="min-w-0 sm:col-span-2">
                        <StatLabel>Also known as</StatLabel>
                        <div className="mt-1 text-[13px]">{club.aliases.join("; ")}</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="dotted-t flex items-center justify-between gap-2 px-2 py-2 pb-[max(8px,env(safe-area-inset-bottom))] text-[12px] text-muted sm:px-5 sm:py-3">
                <Button variant="ghost" className="h-10 sm:hidden" disabled={!prev} onClick={() => prev && onOpen(prev.slug)}><ChevronLeft /> Previous</Button>
                {index >= 0 && <span className="num">{(index + 1).toLocaleString()} of {list.length.toLocaleString()}</span>}
                <Button variant="ghost" className="h-10 sm:hidden" disabled={!next} onClick={() => next && onOpen(next.slug)}>Next <ChevronRight /></Button>
                <span className="hidden items-center gap-3 sm:flex">
                  <span className="flex items-center gap-1.5"><Kbd>←</Kbd><Kbd>→</Kbd> browse</span>
                  <span className="flex items-center gap-1.5"><Kbd className="px-1.5">esc</Kbd> close</span>
                </span>
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
