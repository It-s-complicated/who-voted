import { changeCollection, readCollection, storageKey } from "./collection";
import { DogMotion } from "./motion";
import type { turnoutStats } from "../../data/comparison";

interface Entry { id: string; title: string; stats: ReturnType<typeof turnoutStats>; }

const temporaryNote = "Speichern ist nicht möglich. Beim Neuladen gehen Änderungen verloren. Frühere Einträge können wieder erscheinen.";

class ElectionCompanion extends HTMLElement {
  private entries = new Map<string, Entry>();
  private allowed = new Set<string>();
  private controller?: AbortController;
  private motion?: DogMotion;

  private get dialog() { return this.querySelector("dialog")!; }
  private get current() { return this.entries.get(this.dataset.current ?? ""); }

  connectedCallback() {
    if (this.controller) return;
    this.controller = new AbortController();
    const { signal } = this.controller;
    const catalog: Entry[] = JSON.parse(this.dataset.catalog!);
    this.entries = new Map(catalog.map((entry) => [entry.id, entry]));
    this.allowed = new Set(this.entries.keys());
    this.motion = new DogMotion(this, signal);
    this.refresh();
    this.hidden = false;
    this.addEventListener("click", this.onClick, { signal });
    window.addEventListener("storage", (event) => {
      if (event.key === storageKey || event.key === null) this.refresh();
    }, { signal });
    window.addEventListener("pageshow", this.refresh, { signal });
    document.addEventListener("collection-change", this.refresh, { signal });
  }

  disconnectedCallback() {
    this.controller?.abort();
    this.controller = undefined;
    if (this.dialog.open) this.dialog.close();
  }

  private refresh = () => {
    const { ids, temporary } = readCollection(this.allowed);
    const saved = ids.map((id) => this.entries.get(id)!);
    const active = this.current && ids.includes(this.current.id);
    this.querySelector("[data-count]")!.textContent = String(saved.length);
    const unit = saved.length === 1 ? "Wahl" : "Wahlen";
    this.querySelector("[data-open]")!.setAttribute("aria-label", `Sammlung ${saved.length} ${unit} – öffnen`);
    this.motion?.showCount(saved.length);
    const warning = this.querySelector<HTMLElement>("[data-warning]")!;
    warning.hidden = !temporary;
    warning.textContent = temporary ? temporaryNote : "";
    this.querySelector<HTMLElement>("[data-empty]")!.hidden = saved.length > 0;
    this.querySelector("[data-storage]")!.textContent = temporary
      ? temporaryNote : "Nur in diesem Browser gespeichert. Ohne Anmeldung.";
    const add = this.querySelector<HTMLButtonElement>("[data-add]");
    if (add) {
      add.dataset.saved = String(active);
      add.querySelector("span")!.textContent = active ? "Gesammelt" : "Wahl sammeln";
      if (active) add.setAttribute("aria-label", "Gesammelt – Sammlung öffnen");
      else add.removeAttribute("aria-label");
      const replay = this.querySelector<HTMLButtonElement>("[data-replay]")!;
      if (!active && document.activeElement === replay) add.focus();
      replay.hidden = !active;
      if (!active) this.motion?.stop();
    }

    const list = this.querySelector("ul[data-list]")!;
    const template = this.querySelector("template")!;
    const focus = this.dialog.open ? document.activeElement : null;
    const oldIndex = Array.from(list.children).findIndex((item) => item.contains(focus));
    const oldId = focus?.closest("li")?.querySelector<HTMLButtonElement>("[data-remove]")?.dataset.remove;
    list.replaceChildren(...saved.map((entry) => {
      const row = template.content.firstElementChild!.cloneNode(true) as HTMLLIElement;
      const link = row.querySelector("a")!;
      link.href = `/${entry.id}/`;
      link.textContent = entry.title;
      if (entry === this.current) link.setAttribute("aria-current", "page");
      const remove = row.querySelector("button")!;
      remove.dataset.remove = entry.id;
      remove.setAttribute("aria-label", `${entry.title} aus der Sammlung entfernen`);
      const { voters, context, eligible, residents } = entry.stats;
      row.querySelector("[data-meta]")!.textContent = `${context} · ${voters} Wähler:innen`;
      row.querySelector<HTMLElement>("[data-eligible] .meter span")!.style.width = eligible.width;
      row.querySelector<HTMLElement>("[data-residents] .meter span")!.style.width = residents.width;
      row.querySelector("[data-eligible] strong")!.textContent = eligible.share;
      row.querySelector("[data-eligible] span")!.textContent = `der ${eligible.total} Wahlberechtigten`;
      row.querySelector("[data-residents] strong")!.textContent = residents.share;
      row.querySelector("[data-residents] span")!.textContent = `der ${residents.total} Einwohner:innen`;
      return row;
    }));
    if (oldIndex >= 0) {
      const same = ids.indexOf(oldId ?? "");
      const index = same >= 0 ? same : Math.min(oldIndex, ids.length - 1);
      const selector = focus instanceof HTMLButtonElement ? "button" : "a";
      (list.children[index]?.querySelector<HTMLElement>(selector) ?? this.dialog.querySelector("h2"))?.focus();
    }
    this.querySelector<HTMLElement>("[data-compare]")!.hidden = saved.length === 0;
  };

  private announce(message: string) {
    // The rest of the document is inert while a modal is open.
    const host = this.dialog.open ? this.dialog : this;
    host.querySelector(":scope > [data-announcement]")!.textContent = message;
  }

  private onClick = async (event: MouseEvent) => {
    const target = event.target as Element;
    const button = target.closest("button");
    const link = target.closest("dialog a");
    if (link && (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0)) return;
    if (link?.hasAttribute("aria-current")) event.preventDefault();
    if (link || button?.hasAttribute("data-close")) {
      this.dialog.close();
      return;
    }
    if (!button) return;
    // The label changes in place. Only act on the first click of a double-click.
    if (button.hasAttribute("data-add") && event.detail > 1) return;
    const current = this.current;
    const add = button.hasAttribute("data-add");
    if (button.hasAttribute("data-open") || (add && button.dataset.saved === "true")) {
      this.motion?.pauseForDialog();
      this.dialog.showModal();
      return;
    }
    if (button.hasAttribute("data-replay") && current) {
      this.motion?.catchCard(current.title, true);
      return;
    }
    const entry = add ? current : this.entries.get(button.dataset.remove ?? "");
    if (!entry) return;
    const changed = await changeCollection(entry.id, add, this.allowed);
    document.dispatchEvent(new Event("collection-change"));
    if (!this.isConnected || !changed) return;
    const feedback = add ? "zur Sammlung hinzugefügt." : "aus der Sammlung entfernt.";
    const { temporary } = readCollection(this.allowed);
    this.announce(`${entry.title} ${feedback}${temporary ? " " + temporaryNote : ""}`);
    if (add && !this.dialog.open) this.motion?.catchCard(entry.title);
  };
}

customElements.define("election-companion", ElectionCompanion);
