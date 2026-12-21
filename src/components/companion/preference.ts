export const preferenceKey = "who-voted:wahlhund:v1";

// Preserve the opt-out from the earlier picker. The comparison and Pico share one setting.
let enabled = true;
let temporary = false;

export function readPreference() {
  if (!temporary) {
    try {
      enabled = localStorage.getItem(preferenceKey) !== "none";
    } catch {
      temporary = true;
    }
  }
  return { enabled, temporary };
}

export function setComparisonEnabled(value: boolean) {
  enabled = value;
  if (!temporary) {
    try {
      localStorage.setItem(preferenceKey, enabled ? "pico" : "none");
    } catch {
      temporary = true;
    }
  }
}
