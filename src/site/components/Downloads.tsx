import { Check, Download, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { StatLabel } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import { downloadPng, downloadSvg, heightFor, SIZES, type Size } from "../download";

type State = { key: string; phase: "busy" | "done" } | null;

function Choice({
  title,
  detail,
  hint,
  primary,
  state,
  onClick,
}: {
  title: string;
  detail: string;
  hint: string;
  primary?: boolean;
  state: "busy" | "done" | null;
  onClick: () => void;
}) {
  const Icon = state === "busy" ? LoaderCircle : state === "done" ? Check : Download;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={state === "busy"}
      aria-label={`Download ${title.toLowerCase()}, ${detail}`}
      className={cn(
        "group/dl flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-card border px-3.5 py-2.5 text-left shadow-input transition-[background-color,border-color,transform] duration-150 active:scale-[0.99] disabled:cursor-progress",
        primary ? "border-primary bg-primary text-primary-fg hover:opacity-90" : "border-border bg-surface text-fg hover:border-border-strong hover:bg-hover",
      )}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-field",
          primary ? "bg-white/15" : "border border-border bg-sunken text-muted group-hover/dl:text-fg",
          state === "done" && !primary && "border-ok/30 bg-ok-soft text-ok",
        )}
      >
        <Icon className={cn("size-4", state === "busy" && "animate-spin")} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-[14px] font-semibold">{title}</span>
          <span className={cn("num shrink-0 text-[12px]", primary ? "text-primary-fg/80" : "text-muted")}>{detail}</span>
        </span>
        <span className={cn("block text-[12px]", primary ? "text-primary-fg/75" : "text-subtle")}>{hint}</span>
      </span>
    </button>
  );
}

/** The design as an SVG, and as PNG images in three sizes. */
export function Downloads({ slug, svg }: { slug: string; svg: string }) {
  const [state, setState] = useState<State>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setState(null);
    setError(null);
  }, [slug]);
  useEffect(() => {
    if (state?.phase !== "done") return;
    const t = setTimeout(() => setState(null), 1600);
    return () => clearTimeout(t);
  }, [state]);

  const run = (key: string, job: () => Promise<void>) => async () => {
    setError(null);
    setState({ key, phase: "busy" });
    try {
      await job();
      setState({ key, phase: "done" });
    } catch (e) {
      setState(null);
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  const phase = (key: string) => (state?.key === key ? state.phase : null);

  return (
    <section aria-labelledby="downloads">
      <StatLabel className="mb-2.5"><span id="downloads">Download</span></StatLabel>
      <div className="flex flex-col gap-2">
        <Choice
          primary
          title="Design"
          detail="SVG"
          hint="Sharp at any size. Best for print and design tools"
          state={phase("svg")}
          onClick={run("svg", () => downloadSvg(svg, slug))}
        />
        <div className="grid gap-2 sm:grid-cols-3">
          {SIZES.map((s: Size) => (
            <Choice
              key={s.key}
              title={s.label}
              detail={`${s.width} × ${heightFor(s.width)} px`}
              hint={s.use}
              state={phase(s.key)}
              onClick={run(s.key, () => downloadPng(svg, slug, s))}
            />
          ))}
        </div>
      </div>
      <p className="mt-2 text-[12px] text-subtle">Images are PNGs with a see-through background.</p>
      {error && <p className="mt-2 rounded-field border border-danger/25 bg-danger-soft px-3 py-2 text-[13px] text-danger" role="alert">{error}</p>}
    </section>
  );
}
