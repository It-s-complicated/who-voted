export const preferenceKey = "who-voted:wahlhund:v1";

// Preserve the opt-out from the earlier picker. Any old dog name means Pico.
let hidden = false;
let temporary = false;

export function readPreference() {
  if (!temporary) {
    try {
      hidden = localStorage.getItem(preferenceKey) === "none";
    } catch {
      temporary = true;
    }
  }
  return { hidden, temporary };
}

export function setPicoHidden(value: boolean) {
  hidden = value;
  if (!temporary) {
    try {
      localStorage.setItem(preferenceKey, hidden ? "none" : "pico");
    } catch {
      temporary = true;
    }
  }
}
