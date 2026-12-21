import { greet, reducedMotion } from "./motion";
import { parseChoice, preferenceKey, readPreference, savePreference, type Choice } from "./preference";

type Select = (choice: Choice, portrait: SVGSVGElement | null) => void;

export function setupPicker(footer: HTMLElement, select: Select, signal: AbortSignal) {
  const button = footer.querySelector<HTMLButtonElement>("[data-picker]")!;
  const options = footer.querySelector<HTMLElement>("#dog-options")!;
  const preview = button.querySelector<HTMLElement>("[data-preview]")!;
  const jump = footer.querySelector<HTMLAnchorElement>("[data-jump]")!;
  const status = footer.querySelector("[data-selection-status]")!;
  const note = footer.querySelector("[data-preference-note]")!;
  const storedNote = note.textContent;
  const fragment = `#${footer.id}`;
  let current: Choice | undefined;
  let introduction: Animation[] = [];
  const stop = () => {
    for (const animation of introduction) animation.cancel();
    introduction = [];
  };
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) stop();
  });

  function expand(open: boolean) {
    options.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    if (open) {
      footer.scrollIntoView({ block: "nearest" });
      return;
    }
    stop();
    // Let the same link reopen the picker without adding a history entry.
    if (location.hash === fragment) {
      const url = new URL(location.href);
      url.hash = "";
      history.replaceState(history.state, "", url);
    }
  }

  function apply({ choice, temporary }: ReturnType<typeof readPreference>, announce = false) {
    const label = options.querySelector<HTMLLabelElement>(`[data-choice="${choice}"]`)!;
    label.querySelector("input")!.checked = true;
    if (choice === current) return;
    const position = announce ? label.getBoundingClientRect().top : 0;
    current = choice;
    stop();
    observer.disconnect();

    const name = label.querySelector("strong")!.textContent!;
    const art = choice === "none" ? null : label.querySelector("svg")!;
    button.querySelector("[data-name]")!.textContent = choice === "none" ? "Aus" : name;
    preview.hidden = !art;
    preview.replaceChildren(...(art ? [art.cloneNode(true)] : []));
    jump.hidden = !art;
    jump.textContent = art ? `Zu ${name}` : "";
    note.textContent = temporary
      ? "Die Auswahl lässt sich nicht speichern. Sie gilt bis zum Neuladen."
      : storedNote;
    select(choice, art);
    if (!announce) return;

    // The full-size dog may be several viewports away. Greet where the
    // selection happened, without moving focus out of the radio group.
    // Keep the option under the pointer when the panel above changes height.
    const shift = label.getBoundingClientRect().top - position;
    if (Math.abs(shift) >= 1) window.scrollBy(0, shift);
    label.scrollIntoView({ block: "nearest" });
    const text = choice === "none" ? "Wahlhund ausgeblendet." : `${name} ist jetzt dein Wahlhund.`;
    status.textContent = temporary ? `${text} ${note.textContent}` : text;
    if (choice !== "none" && art) {
      observer.observe(art);
      introduction = greet(art, choice);
    }
  }

  button.addEventListener("click", () => {
    expand(options.hasAttribute("hidden"));
    if (!options.hidden) options.querySelector<HTMLInputElement>(":checked")?.focus();
  }, { signal });
  footer.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !options.hidden) {
      expand(false);
      button.focus();
    }
  }, { signal });
  options.addEventListener("change", (event) => {
    if (event.target instanceof HTMLInputElement && event.target.checked) {
      apply(savePreference(parseChoice(event.target.value)), true);
    }
  }, { signal });
  window.addEventListener("storage", (event) => {
    if (event.key === preferenceKey || event.key === null) apply(readPreference());
  }, { signal });
  window.addEventListener("pageshow", () => apply(readPreference()), { signal });
  document.addEventListener("visibilitychange", stop, { signal });
  reducedMotion.addEventListener("change", stop, { signal });
  signal.addEventListener("abort", () => {
    observer.disconnect();
    stop();
  }, { once: true });

  // Astro connects the replacement elements before updating location.
  const openFromLink = () => {
    if (location.hash === fragment) expand(true);
  };
  document.addEventListener("astro:page-load", openFromLink, { signal });
  window.addEventListener("hashchange", openFromLink, { signal });
  apply(readPreference());
  footer.hidden = false;
}
