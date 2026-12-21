import { changeCollection, readCollection, storageKey } from "./collection";
import { DogMotion } from "./motion";
import { setupPicker } from "./picker";
import type { Choice, Dog } from "./preference";
import type { turnoutStats } from "../../data/comparison";

interface Entry { id: string; title: string; stats: ReturnType<typeof turnoutStats>; }

const regions: Record<Dog, string> = {
  pico: "Wahlbeteiligung vergleichen und Wahlen sammeln",
  lotte: "Diagramm lesen und Wahlen sammeln",
  juno: "Verwandte Wahlen entdecken und sammeln",
  fritz: "Quellen prüfen und Wahlen sammeln",
  kalle: "Wahlen sammeln",
};

const temporaryNote = "Speichern ist nicht möglich. Beim Neuladen gehen Änderungen verloren. Frühere Einträge können wieder erscheinen.";

class ElectionCompanion extends HTMLElement {
  private entries = new Map<string, Entry>();
  private allowed = new Set<string>();
  private controller?: AbortController;
  private footer!: HTMLElement;
  private motion?: DogMotion;
  private motionController?: AbortController;

  private get dialog() { return this.querySelector("dialog")!; }
  private get current() { return this.entries.get(this.dataset.current ?? ""); }

  connectedCallback() {
    if (this.controller) return;
    this.controller = new AbortController();
    const { signal } = this.controller;
    const catalog: Entry[] = JSON.parse(this.dataset.catalog!);
    this.entries = new Map(catalog.map((entry) => [entry.id, entry]));
    this.allowed = new Set(this.entries.keys());
    this.footer = this.closest("main")!.querySelector<HTMLElement>("[data-companion-footer]")!;
    setupPicker(this.footer, this.selectDog, signal);
    this.hidden = false;
    this.addEventListener("click", this.onClick, { signal });
    this.footer.addEventListener("click", this.onClick, { signal });
    this.querySelector("details")?.addEventListener("toggle", () => this.motion?.stop(), { signal });
    window.addEventListener("storage", (event) => {
      if (event.key === storageKey || event.key === null) this.refresh();
    }, { signal });
    window.addEventListener("pageshow", this.refresh, { signal });
    document.addEventListener("collection-change", this.refresh, { signal });
  }

  disconnectedCallback() {
    this.motionController?.abort();
    this.controller?.abort();
    this.controller = undefined;
    if (this.dialog.open) this.dialog.close();
  }

  private selectDog = (choice: Choice, portrait: SVGSVGElement | null) => {
    this.motionController?.abort();
    this.motion = undefined;
    const shelf = this.querySelector<HTMLElement>(".shelf")!;
    const hadFocus = shelf.contains(document.activeElement);
    const art = shelf.querySelector(".artwork")!;
    this.dataset.dog = choice;
    art.replaceChildren();
    if (choice !== "none" && portrait) {
      art.append(portrait.cloneNode(true));
      shelf.setAttribute("aria-label", this.current ? regions[choice] : "Wahlen sammeln");
      this.motionController = new AbortController();
      this.motion = new DogMotion(this, choice, this.motionController.signal);
    }
    this.refresh();
    if (hadFocus && !document.activeElement?.getClientRects().length) {
      const target = choice === "none"
        ? this.footer.querySelector<HTMLButtonElement>("[data-picker]")
        : shelf;
      target?.focus({ preventScroll: true });
    }
  };

  private refresh = () => {
    const { ids, temporary } = readCollection(this.allowed);
    const saved = ids.map((id) => this.entries.get(id)!);
    const current = this.current;
    const active = current && ids.includes(current.id);
    const dog = this.dataset.dog;
    const unit = saved.length === 1 ? "Wahl" : "Wahlen";
    const label = `Sammlung ${saved.length} ${unit} – öffnen`;
    this.querySelector("[data-count]")!.textContent = String(saved.length);
    this.querySelector("[data-open]")!.setAttribute("aria-label", label);
    this.footer.querySelector("[data-footer-count]")!.textContent = String(saved.length);
    this.footer.querySelector("[data-footer-open]")!.setAttribute("aria-label", label);
    this.motion?.showCount(saved.length);
    const warning = this.querySelector<HTMLElement>("[data-warning]")!;
    warning.hidden = !temporary || dog === "none";
    warning.textContent = temporary ? temporaryNote : "";
    const footerWarning = this.footer.querySelector<HTMLElement>("[data-footer-warning]")!;
    footerWarning.hidden = !temporary || dog !== "none";
    footerWarning.textContent = temporary ? temporaryNote : "";
    this.querySelector<HTMLElement>("[data-empty]")!.hidden = saved.length > 0;
    this.querySelector("[data-storage]")!.textContent = temporary
      ? temporaryNote : "Nur in diesem Browser gespeichert. Ohne Anmeldung.";
    const footerSave = this.footer.querySelector<HTMLButtonElement>("[data-footer-save]")!;
    footerSave.hidden = dog !== "none" || !current;
    footerSave.textContent = active ? "Gesammelt" : "Wahl sammeln";
    footerSave.dataset.saved = String(!!active);
    const savedLabel = active ? `Gesammelt – ${current.title} in der Sammlung öffnen` : null;
    if (savedLabel) footerSave.setAttribute("aria-label", savedLabel);
    else footerSave.removeAttribute("aria-label");
    const add = this.querySelector<HTMLButtonElement>("[data-add]");
    if (add) {
      add.dataset.saved = String(active);
      const removable = active && dog === "kalle";
      add.querySelector("span")!.textContent = removable ? "Entfernen" : active ? "Gesammelt" : "Wahl sammeln";
      if (removable) add.setAttribute("aria-label", "Entfernen – diese Wahl aus der Sammlung nehmen");
      else if (savedLabel) add.setAttribute("aria-label", savedLabel);
      else add.removeAttribute("aria-label");
      const replay = this.querySelector<HTMLButtonElement>("[data-replay]")!;
      if (!active && document.activeElement === replay) add.focus();
      replay.hidden = !active;
      if (!active) this.motion?.stop();
    }

    const recent = this.querySelector("[data-recent]");
    if (recent && dog === "kalle") {
      const other = saved.findLast((entry) => entry !== this.current);
      if (other) {
        const link = document.createElement("a");
        link.href = `/${other.id}/`;
        link.textContent = other.title;
        recent.replaceChildren(link, " liegt schon in Kalles Korb.");
      } else {
        recent.textContent = active ? "Diese Wahl ist in deiner Sammlung." : "Mit Kalle findest du deine Wahlen später wieder.";
      }
    }
    this.renderComparison(saved);
  };

  private renderComparison(saved: Entry[]) {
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
      const same = saved.findIndex((entry) => entry.id === oldId);
      const index = same >= 0 ? same : Math.min(oldIndex, saved.length - 1);
      const selector = focus instanceof HTMLButtonElement ? "button" : "a";
      (list.children[index]?.querySelector<HTMLElement>(selector) ?? this.dialog.querySelector("h2"))?.focus();
    }
    this.querySelector<HTMLElement>("[data-compare]")!.hidden = saved.length === 0;
  }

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
    const save = button.matches("[data-add], [data-footer-save]");
    if (save && event.detail > 1) return;
    const current = this.current;
    const add = save && button.dataset.saved !== "true";
    if (button.matches("[data-open], [data-footer-open]") || (save && !add && this.dataset.dog !== "kalle")) {
      this.motion?.pauseForDialog();
      this.dialog.showModal();
      return;
    }
    if (button.hasAttribute("data-replay") && current) {
      this.motion?.catchCard(current.title, true);
      return;
    }
    if (button.matches("[data-prev], [data-next], [data-trail-next]")) {
      this.motion?.stop();
      const trail = button.hasAttribute("data-trail-next");
      const items = Array.from(this.querySelectorAll<HTMLElement>(trail ? "[data-trail]" : "[data-step]"));
      const active = items.findIndex((item) => item.getAttribute("aria-hidden") === "false");
      const next = (active + (button.hasAttribute("data-prev") ? -1 : 1) + items.length) % items.length;
      items[active].setAttribute("aria-hidden", "true");
      items[next].setAttribute("aria-hidden", "false");
      if (trail) {
        this.announce(items[next].innerText);
      } else {
        const [position, question, answer] = items[next].children;
        this.announce(`${position.textContent}. ${question.textContent} ${answer.textContent}`);
        this.querySelector("[data-page]")!.textContent = `${next + 1} / ${items.length}`;
      }
      return;
    }
    const entry = save ? current : this.entries.get(button.dataset.remove ?? "");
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
