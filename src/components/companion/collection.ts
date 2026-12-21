import { parseCollection } from "../../data/comparison.ts";

export const storageKey = "who-voted:collection:v1";

// Keep the fallback through Astro client navigations even if storage is blocked.
let ids: string[] = [];
let temporary = false;

export function readCollection(allowed: ReadonlySet<string>) {
  if (!temporary) {
    let raw: string | null;
    try {
      raw = localStorage.getItem(storageKey);
    } catch {
      temporary = true;
      return { ids: ids.filter((id) => allowed.has(id)), temporary };
    }
    try {
      ids = parseCollection(raw, allowed);
    } catch {
      // The next successful save replaces malformed data.
      ids = [];
    }
  }
  ids = ids.filter((id) => allowed.has(id));
  return { ids, temporary };
}

export async function changeCollection(id: string, add: boolean, allowed: ReadonlySet<string>) {
  if (!allowed.has(id)) return false;
  function update() {
    const current = readCollection(allowed).ids;
    if (add === current.includes(id)) return false;
    ids = add ? [...current, id] : current.filter((entry) => entry !== id);
    if (!temporary) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(ids));
      } catch {
        temporary = true;
      }
    }
    return true;
  }
  // Serialize read-modify-write across tabs and re-read storage instead of applying stale events.
  try {
    if (navigator.locks) return await navigator.locks.request(storageKey, update);
  } catch {
    // Browsers that deny storage access can also deny Web Locks.
  }
  return update();
}
