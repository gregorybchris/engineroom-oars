import { useState } from "react";
import { Link } from "../router";
import { PageColumn } from "../components/SiteShell";

const ext = "font-medium text-fg underline decoration-border-strong underline-offset-[3px] hover:decoration-fg";

/** Chris's handwritten name from public/signature.svg (black ink, flipped to light ink in dark mode), or the typed name until that file exists. */
function Signature() {
  const [missing, setMissing] = useState(false);
  return (
    <div className="dotted-t pt-5" data-signature>
      {missing ? (
        <p className="text-[15px] font-medium text-fg">Chris Gregory</p>
      ) : (
        <img src="/signature.svg" alt="Chris Gregory" onError={() => setMissing(true)} className="h-14 w-auto dark:invert" />
      )}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="dotted-t py-5">
      <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
      <div className="mt-1.5 flex flex-col gap-3 text-[15px] leading-6 text-muted">{children}</div>
    </section>
  );
}

export function About() {
  return (
    <PageColumn
      title="About EngineRoom Oars"
      intro="EngineRoom Oars is a library of rowing blade designs. You can look up a club, see its colors, and download its blade for a website, a regatta program, or anywhere else it's useful."
    >
      <Section title="Thanks to OarSpotter">
        <p>
          This project would not be possible without{" "}
          <a href="https://www.oarspotter.com" target="_blank" rel="noreferrer" className={ext}>OarSpotter</a>, created by Doug Rathburn,
          and{" "}
          <a href="https://www.oarspotter.com/thanks.html" target="_blank" rel="noreferrer" className={ext}>everyone who has contributed designs</a>{" "}
          to it over the years. Their collection is the foundation this one is built on, and I'm grateful for it.
        </p>
      </Section>

      <Section title="Free, always">
        <p>The designs here are free to download and use, and they always will be.</p>
      </Section>

      <Section title="Checked by a person">
        <p>
          I reviewed every design on this site carefully, by hand, before adding it. I try hard to get each one right, but I can't
          promise they're all perfect. Clubs update their colors, and sources don't always agree.
        </p>
      </Section>

      <Section title="Something wrong or missing?">
        <p>
          If a design is wrong, or you'd like to send one in, please get in touch on the{" "}
          <Link href="/contact" className={ext}>contact page</Link>. Corrections and new clubs are always welcome, and they make the
          library better for everyone.
        </p>
      </Section>

      {/* Signed, so it's clear one person made this. */}
      <Signature />
    </PageColumn>
  );
}
