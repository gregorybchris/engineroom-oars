import { useId, useState } from "react";
import { cn } from "@/lib/utils";

// Every EngineRoom SVG uses this frame.
const VIEW = "1.5 1.6 75.4 39.7";
const PATH = "M2.321 12.776C22.784 4.504 53.2 2.445 76 2.432V40.408H9.571L2.425 19.824Z";

/** One blade. A missing or broken drawing shows the outline instead. */
export function Blade({ img, className }: { img: string | null; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const cls = cn("block aspect-[75.4/39.7] w-full", className);
  if (!img || failed === img) return <GhostBlade className={cls} />;
  return <img src={img} alt="" decoding="async" draggable={false} onError={() => setFailed(img)} className={cls} />;
}

/** Stands in for a missing design: the blade outline, dashed and lightly hatched. */
function GhostBlade({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg viewBox={VIEW} className={className} aria-hidden>
      <defs>
        <pattern id={`${id}h`} width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line className="ghost-hatch" x1="0" y1="0" x2="0" y2="3.2" strokeWidth=".5" />
        </pattern>
      </defs>
      <path d={PATH} className="ghost-fill" />
      <path d={PATH} fill={`url(#${id}h)`} />
      <path d={PATH} className="ghost-line" strokeWidth=".55" strokeDasharray="1.8 1.4" strokeLinejoin="round" />
    </svg>
  );
}
