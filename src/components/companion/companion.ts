import { changeCollection, readCollection, storageKey } from "./collection";
import { DogMotion } from "./motion";

class ElectionCompanion extends HTMLElement {
  private allowed = new Set<string>();
  private controller?: AbortController;
  private motion?: DogMotion;

  connectedCallback() {
    if (this.controller) return;
    this.controller = new AbortController();
    const { signal } = this.controller;
    this.allowed = new Set(JSON.parse(this.dataset.catalog!));
    this.motion = new DogMotion(this, signal);
    this.refresh();
    this.hidden = false;

    const add = this.querySelector<HTMLButtonElement>("[data-add]");
    let saving = false;
    add?.addEventListener("click", async () => {
      const current = this.dataset.current;
      if (!current || saving) return;
      saving = true;
      const changed = await changeCollection({ type: "add", id: current }, this.allowed);
      saving = false;
      if (!this.isConnected) return;
      this.refresh();
      if (!changed) return;
      const title = this.dataset.title!;
      this.querySelector("[data-announcement]")!.textContent = `${title} zum Vergleich hinzugefügt.`;
      this.motion?.catchCard(title);
    }, { signal });
    this.querySelector("[data-continue]")?.addEventListener("click", (event) => {
      // The same space held the save action on the first click.
      if ((event as MouseEvent).detail > 1) event.preventDefault();
    }, { signal });
    this.querySelector("[data-replay]")?.addEventListener("click", () => {
      this.motion?.catchCard(this.dataset.title!, true);
    }, { signal });
    window.addEventListener("storage", (event) => {
      if (event.key === storageKey || event.key === null) this.refresh();
    }, { signal });
    document.addEventListener("pico-visibility", () => this.motion?.stop(), { signal });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) this.refresh();
    }, { signal });
  }

  disconnectedCallback() {
    this.controller?.abort();
    this.controller = undefined;
  }

  private refresh = () => {
    const { ids, temporary } = readCollection(this.allowed);
    const active = ids.includes(this.dataset.current ?? "");
    this.querySelector("[data-count]")!.textContent = String(ids.length);
    this.querySelector("[data-open]")!.setAttribute("aria-label",
      `Vergleich, ${ids.length} ${ids.length === 1 ? "Wahl" : "Wahlen"} ausgewählt`);
    this.querySelector<HTMLElement>("[data-warning]")!.hidden = !temporary;
    this.motion?.showCount(ids.length);

    const add = this.querySelector<HTMLButtonElement>("[data-add]");
    if (!add) return;
    const next = this.querySelector<HTMLAnchorElement>("[data-continue]")!;
    const replay = this.querySelector<HTMLButtonElement>("[data-replay]")!;
    const focused = document.activeElement;
    add.hidden = active;
    next.hidden = !active;
    next.textContent = ids.length === 1 ? "Zweite Wahl wählen" : "Jetzt vergleichen";
    replay.hidden = !active;
    if (!active) this.motion?.stop();
    if (active && focused === add) next.focus({ preventScroll: true });
    if (!active && (focused === next || focused === replay)) add.focus({ preventScroll: true });
  };
}

customElements.define("election-companion", ElectionCompanion);
