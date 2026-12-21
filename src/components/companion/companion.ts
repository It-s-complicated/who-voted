import { DogMotion } from "./motion";

// The chart owns the selection. Pico only responds to an explicit save here.
export function bindCompanion(
  root: HTMLElement, signal: AbortSignal, save: () => Promise<boolean>, open: () => void,
) {
  const motion = new DogMotion(root, signal);
  const add = root.querySelector<HTMLButtonElement>("[data-add]")!;
  const next = root.querySelector<HTMLAnchorElement>("[data-continue]")!;
  const collection = root.querySelector<HTMLAnchorElement>("[data-open]")!;
  let saving = false;
  add.addEventListener("click", async () => {
    if (saving) return;
    saving = true;
    const changed = await save();
    saving = false;
    if (signal.aborted || !changed) return;
    const title = root.dataset.title!;
    root.querySelector("[data-announcement]")!.textContent = `${title} zum Vergleich hinzugefügt.`;
    motion.catchCard(title);
  }, { signal });
  for (const link of [next, collection]) {
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (event.detail <= 1) open();
    }, { signal });
  }
  document.addEventListener("comparison-visibility", motion.stop, { signal });

  return (selected: boolean, count: number, temporary: boolean, shared: boolean) => {
    root.hidden = false;
    const label = shared ? "Auswahl" : "Vergleich";
    root.querySelector("[data-collection-label]")!.textContent = label;
    root.querySelector("[data-count]")!.textContent = String(count);
    collection.setAttribute("aria-label", `${label}, ${count} ${count === 1 ? "Wahl" : "Wahlen"} gespeichert`);
    add.querySelector("[data-save-label]")!.textContent = shared ? "Diese Wahl merken" : "Zum Vergleich";
    collection.href = next.href = shared ? location.pathname + "#vergleich" : "#vergleich";
    root.querySelector<HTMLElement>("[data-warning]")!.hidden = !temporary;
    motion.showCount(count);
    const focused = document.activeElement;
    add.hidden = selected;
    next.hidden = !selected;
    next.textContent = shared ? "Eigene Auswahl" : count === 1 ? "Zweite Wahl wählen" : "Vergleich ansehen";
    if (!selected) motion.stop();
    if (selected && focused === add) next.focus({ preventScroll: true });
    if (!selected && focused === next) add.focus({ preventScroll: true });
  };
}
