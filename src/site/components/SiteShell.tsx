import { House, Info, Mail } from "lucide-react";
import { forwardRef } from "react";
import { Shell } from "@/components/Shell";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { Link, type Page } from "../router";

/** The public page's window: the logo goes home, and Home, Contact and About sit beside the theme switch.
 * On phones Home and About are icons and Contact keeps its word; from 640px up all three have words. */
export const SiteShell = forwardRef<HTMLDivElement, { page: Page; children: React.ReactNode }>(function SiteShell({ page, children }, ref) {
  const on = "border-border-strong bg-hover";
  // On phones an icon, 40px tall and 36px wide so four buttons fit beside the logo at 320px;
  // from 640px up a normal button with room for its word.
  const iconOnPhones = "h-10 w-9 px-0 sm:h-8 sm:w-auto sm:px-3";
  return (
    <Shell
      ref={ref}
      home={(logo) => (
        <Link href="/" aria-label="EngineRoom Oars: all clubs" className="-m-1 rounded-field p-1">
          {logo}
        </Link>
      )}
      top={
        <>
          <Tip label="All clubs">
            <Button asChild className={cn(iconOnPhones, page === "browse" && on)}>
              <Link href="/" aria-label="Home: all clubs" aria-current={page === "browse" ? "page" : undefined}>
                <House />
                <span className="hidden sm:inline">Home</span>
              </Link>
            </Button>
          </Tip>
          <Button asChild className={cn("h-10 px-2.5 sm:h-8 sm:px-3", page === "contact" && on)}>
            <Link href="/contact" aria-label="Contact" aria-current={page === "contact" ? "page" : undefined}>
              <Mail className="text-subtle" />
              {/* The word shows from 360px up; narrower phones get the icon alone. */}
              <span className="hidden min-[360px]:inline">Contact</span>
            </Link>
          </Button>
          <Tip label="About">
            <Button asChild className={cn(iconOnPhones, page === "about" && on)}>
              <Link href="/about" aria-label="About EngineRoom Oars" aria-current={page === "about" ? "page" : undefined}>
                <Info />
                <span className="hidden sm:inline">About</span>
              </Link>
            </Button>
          </Tip>
        </>
      }
    >
      {children}
    </Shell>
  );
});

/** Narrow, readable column for the About and Contact pages. */
export function PageColumn({ title, intro, children }: { title: string; intro?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[640px] px-4 pb-[max(32px,env(safe-area-inset-bottom))] pt-6 md:px-6 md:pt-10">
      <Link href="/" className="inline-flex h-10 items-center gap-1 text-[13px] font-medium text-muted hover:text-fg sm:h-8">
        ← All clubs
      </Link>
      <h1 className="mt-2 text-[24px] font-semibold leading-8 tracking-tight">{title}</h1>
      {intro && <div className="mt-2 text-[15px] leading-6 text-muted">{intro}</div>}
      <div className="mt-6">{children}</div>
    </div>
  );
}
