import { useEffect, useState } from "react";

/** Loads JSON from `url`, and reloads it when the dev server says the project's files changed. */
export function useData<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let latest = 0;
    const load = async () => {
      const id = ++latest;
      try {
        const res = await fetch(url);
        const body = await res.json();
        if (id !== latest) return;
        if (!res.ok) throw new Error(body.error ?? res.statusText);
        setData(body);
        setError(null);
      } catch (e) {
        if (id === latest) setError(e instanceof Error ? e.message : String(e));
      }
    };
    void load();
    import.meta.hot?.on("oars:data", load);
    return () => import.meta.hot?.off("oars:data", load);
  }, [url]);

  return { data, error };
}
