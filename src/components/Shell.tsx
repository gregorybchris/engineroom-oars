import "@fontsource-variable/space-grotesk/wght.css";
import * as RT from "@radix-ui/react-tooltip";
import { Moon, Sun } from "lucide-react";
import { LazyMotion, MotionConfig } from "motion/react";
import { forwardRef } from "react";
import { Button } from "@/components/ui/button";
import { Tip } from "@/components/ui/tooltip";
import { ThemeProvider, useTheme } from "@/lib/theme";

const loadFeatures = () => import("@/features").then((r) => r.default);

/** Theme, motion and tooltips, shared by every page. */
export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
        <LazyMotion features={loadFeatures} strict>
          <RT.Provider>{children}</RT.Provider>
        </LazyMotion>
      </MotionConfig>
    </ThemeProvider>
  );
}

/** Logo and name, buttons passed in, and the theme switch. `home` wraps the logo, for example in a link. */
export function TopBar({ children, home }: { children?: React.ReactNode; home?: (logo: React.ReactElement) => React.ReactNode }) {
  const { theme, toggle } = useTheme();
  const logo = (
      <div className="flex items-center gap-2.5">
        {/* The logo is a square with empty space above and below, which this crops.
            In dark mode, a thin light edge keeps its dark parts visible. */}
        <img
          src="/og-image.png"
          alt=""
          width={36}
          height={24}
          className="h-6 w-9 object-cover dark:[filter:drop-shadow(0_0_1px_rgb(229_229_229/0.75))]"
        />
        {/* The wordmark is our logo: Space Grotesk at regular weight, like engineroom-club.vercel.app. */}
        <span className="font-brand text-[19px] font-normal leading-none">
          Engine<span className="text-accent">Room</span>
        </span>
      </div>
  );
  return (
    <header className="dotted-b flex h-14 shrink-0 items-center justify-between gap-2 px-3 sm:h-12 sm:gap-3 sm:px-4 md:px-6">
      {home ? home(logo) : logo}
      <div className="flex items-center gap-1 sm:gap-1.5">
        {children}
        <Tip label={theme === "dark" ? "Light theme" : "Dark theme"}>
          <Button size="icon" className="h-10 w-9 sm:size-8" onClick={toggle} aria-label={theme === "dark" ? "Use light theme" : "Use dark theme"}>
            {theme === "dark" ? <Sun /> : <Moon />}
          </Button>
        </Tip>
      </div>
    </header>
  );
}

/** The floating window with its top bar. Children go in the scrolling area, which the ref points to. */
export const Shell = forwardRef<
  HTMLDivElement,
  { top?: React.ReactNode; home?: (logo: React.ReactElement) => React.ReactNode; children: React.ReactNode }
>(function Shell({ top, home, children }, ref) {
  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden bg-window md:inset-5 md:rounded-[24px] md:border md:border-white/60 md:p-2 md:shadow-[var(--shadow-window)] md:dark:border-white/10 xl:inset-8">
      <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-surface md:rounded-[16px] md:border md:border-border">
        <TopBar home={home}>{top}</TopBar>
        <div ref={ref} className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden [overflow-anchor:none]">
          {children}
        </div>
      </main>
    </div>
  );
});
