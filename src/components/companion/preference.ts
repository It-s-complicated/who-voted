export const dogs = ["pico", "lotte", "juno", "fritz", "kalle"] as const;
export type Dog = typeof dogs[number];
export type Choice = Dog | "none";
export const preferenceKey = "who-voted:wahlhund:v1";
export const defaultDog: Dog = "pico";

export function parseChoice(value: string | null): Choice {
  return value === "none" ? value : dogs.find((dog) => dog === value) ?? defaultDog;
}

// Keep the choice across client navigation if storage is unavailable or full.
// The collection has its own key and can still be readable in this case.
let choice: Choice = defaultDog;
let temporary = false;

export function readPreference() {
  if (!temporary) {
    try {
      choice = parseChoice(localStorage.getItem(preferenceKey));
    } catch {
      temporary = true;
    }
  }
  return { choice, temporary };
}

export function savePreference(next: Choice) {
  choice = next;
  if (!temporary) {
    try {
      localStorage.setItem(preferenceKey, choice);
    } catch {
      temporary = true;
    }
  }
  return { choice, temporary };
}
