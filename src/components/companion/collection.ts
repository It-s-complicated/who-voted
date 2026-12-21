export const storageKey = "who-voted:collection:v1";

// Keep the fallback through Astro client navigations even if storage is blocked.
let ids: string[] = [];
let temporary = false;

// A newer tab may have saved an election outside this build's catalog.
// Retain well-formed IDs on write, but only display entries we know.
export function parseCollection(raw: string | null): string[] {
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  if (!Array.isArray(value)) throw new TypeError("Collection must be an array");
  return [...new Set(value.filter((id): id is string =>
    typeof id === "string" && /^[a-z]+(?:-[a-z]+)*\/\d{4}$/.test(id)
  ))];
}

function storedIds() {
  if (!temporary) {
    let raw: string | null;
    try {
      raw = localStorage.getItem(storageKey);
    } catch {
      temporary = true;
      return ids;
    }
    try {
      ids = parseCollection(raw);
    } catch {
      // The next successful save replaces malformed data.
      ids = [];
    }
  }
  return ids;
}

export function readCollection(allowed: ReadonlySet<string>) {
  return { ids: storedIds().filter((id) => allowed.has(id)), temporary };
}

export async function changeCollection(id: string, add: boolean, allowed: ReadonlySet<string>) {
  if (!allowed.has(id)) return false;
  function update() {
    const current = storedIds();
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
