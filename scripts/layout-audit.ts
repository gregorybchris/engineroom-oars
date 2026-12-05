// Finds layout glitches on whatever is on screen: anything cut off, pushed off screen, truncated,
// clamped or too small to tap. Shared by the screenshot scripts. Returns one line per problem.
import type { Page } from "playwright";

export interface AuditOptions {
  /** Minimum height of buttons, inputs and menus, in px. 40 on phones. */
  minTarget?: number;
  /** CSS selectors for the parts of the page to check. */
  roots?: string[];
}

export async function auditLayout(page: Page, opts: AuditOptions = {}): Promise<string[]> {
  // tsx wraps named functions in a __name() helper that doesn't exist in the page.
  await page.evaluate("globalThis.__name ??= (f) => f");
  return page.evaluate(({ minTarget, roots }) => {
    const problems: string[] = [];
    const vw = document.documentElement.clientWidth;
    const name = (el: Element) => {
      const text = (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
      return `<${el.tagName.toLowerCase()}${el.getAttribute("role") ? ` role=${el.getAttribute("role")}` : ""}> "${text}"`;
    };
    const shown = (el: Element) => {
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return false; // also skips screen-reader-only text
      for (let a: Element | null = el; a; a = a.parentElement) {
        const cs = getComputedStyle(a);
        if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) return false;
      }
      return true;
    };
    const isControl = (el: Element) => el.matches("button, a[href], input, select, textarea, [role=combobox], [role=tab], [role=option], [role=checkbox], [cmdk-item]");
    const isTextLink = (el: Element) => el.matches("a[href]") && !el.closest("button");

    const all = roots.flatMap((r) => [...document.querySelectorAll(r)]).flatMap((root) => [root, ...root.querySelectorAll("*")]);
    const seen = new Set<Element>();
    for (const el of all) {
      if (seen.has(el) || !shown(el)) continue;
      seen.add(el);
      if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());

      // 1. Off screen sideways.
      if ((isControl(el) || hasText) && (r.left < -0.5 || r.right > vw + 0.5)) problems.push(`off screen (${Math.round(r.left)}..${Math.round(r.right)} of ${vw}px): ${name(el)}`);

      // 2. Cut off by a parent that hides or scrolls its overflow sideways.
      if (isControl(el) || hasText)
        for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
          if (getComputedStyle(a).overflowX === "visible") continue;
          const ar = a.getBoundingClientRect();
          if (r.left < ar.left - 0.5 || r.right > ar.right + 0.5) {
            problems.push(`cut off by its container: ${name(el)}`);
            break;
          }
        }

      // 3. Text truncated with an ellipsis or hidden overflow, or clamped to a number of lines.
      if (!el.matches("input, textarea, select") && el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== "visible" && cs.overflowX !== "auto")
        problems.push(`text truncated (${el.scrollWidth}px in ${el.clientWidth}px): ${name(el)}`);
      if (cs.getPropertyValue("-webkit-line-clamp") !== "none" && cs.getPropertyValue("-webkit-line-clamp") !== "" && el.scrollHeight > el.clientHeight + 1)
        problems.push(`text clamped: ${name(el)}`);
      if (cs.overflowY === "hidden" && el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 0) problems.push(`content cut off at the bottom: ${name(el)}`);

      // 4. Too small to tap. Links inside running text are exempt.
      if (minTarget && isControl(el) && !isTextLink(el) && !el.matches("[role=option], [cmdk-item]") && r.height < minTarget - 0.5)
        problems.push(`tap target ${Math.round(r.width)}x${Math.round(r.height)}px, under ${minTarget}px: ${name(el)}`);
    }
    return [...new Set(problems)];
  }, { minTarget: opts.minTarget ?? 0, roots: opts.roots ?? ["main", "[role=dialog]", "[data-radix-popper-content-wrapper]"] });
}
