export const storageKey = "who-voted:collection:v1";

export type Edit =
  | { type: "add"; id: string }
  | { type: "remove"; id: string }
  | { type: "replace"; id: string; replacement: string }
  | { type: "merge"; ids: string[] };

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

export function editSelection(ids: string[], edit: Edit, allowed: ReadonlySet<string>) {
  if (edit.type === "merge") {
    return [...new Set([...ids, ...edit.ids.filter((id) => allowed.has(id))])];
  }
  if (!allowed.has(edit.id)) return ids;
  switch (edit.type) {
    case "add":
      return ids.includes(edit.id) ? ids : [...ids, edit.id];
    case "remove":
      return ids.filter((id) => id !== edit.id);
    case "replace":
      if (!allowed.has(edit.replacement) || ids.includes(edit.replacement)) return ids;
      return ids.map((id) => id === edit.id ? edit.replacement : id);
  }
}

// Keep a fallback through Astro client navigations if storage is blocked.
let saved: string[] = [];
let temporary = false;

function storedIds() {
  if (!temporary) {
    let raw: string | null;
    try {
      raw = localStorage.getItem(storageKey);
    } catch {
      temporary = true;
      return saved;
    }
    try {
      saved = parseCollection(raw);
    } catch {
      saved = [];
    }
  }
  return saved;
}

export function readCollection(allowed: ReadonlySet<string>) {
  return { ids: storedIds().filter((id) => allowed.has(id)), temporary };
}

export async function changeCollection(edit: Edit, allowed: ReadonlySet<string>) {
  function update() {
    const current = storedIds();
    const next = editSelection(current, edit, allowed);
    if (next.length === current.length && next.every((id, i) => id === current[i])) return false;
    saved = next;
    if (!temporary) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(saved));
      } catch {
        temporary = true;
      }
    }
    return true;
  }
  // Serialize the entire edit, including replacing an election in place.
  try {
    if (navigator.locks) return await navigator.locks.request(storageKey, update);
  } catch {
    // Browsers that deny storage access can also deny Web Locks.
  }
  return update();
}
