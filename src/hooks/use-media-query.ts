import { useEffect, useState } from "react";

const match = (query: string) =>
  typeof window !== "undefined" && window.matchMedia(query).matches;

/** Reads the media query synchronously on first render, so effects never start with a wrong value. */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(() => match(query));

  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}
