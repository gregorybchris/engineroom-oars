import { useEffect, useState } from "react";

/** Pages with their own address. Any other single word is a club slug. */
export const PAGES = ["about", "contact"] as const;
export type Page = "browse" | (typeof PAGES)[number];

const EVENT = "oars:navigate";

function pageOf(pathname: string): Page {
  const first = pathname.replace(/^\/+|\/+$/g, "");
  return (PAGES as readonly string[]).includes(first) ? (first as Page) : "browse";
}

/** The current page. Changes with links, Back and Forward. */
export function usePage(): Page {
  const [page, setPage] = useState(() => pageOf(location.pathname));
  useEffect(() => {
    const on = () => setPage(pageOf(location.pathname));
    window.addEventListener("popstate", on);
    window.addEventListener(EVENT, on);
    return () => {
      window.removeEventListener("popstate", on);
      window.removeEventListener(EVENT, on);
    };
  }, []);
  return page;
}

export function navigate(to: string) {
  history.pushState(null, "", to);
  window.dispatchEvent(new Event(EVENT));
}

/** A normal link that changes page without reloading. Cmd-click and the like still open a new tab. */
export function Link({ href, onClick, ...p }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return (
    <a
      href={href}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(href);
      }}
      {...p}
    />
  );
}
