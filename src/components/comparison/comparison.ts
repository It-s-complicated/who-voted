import { bindPickers, createRemovalGuard } from "./controls";
import {
  breakdown, comparisonPath, comparisonSummary, count, readComparison, suggestElection, title,
  type Basis, type Entry,
} from "../../data/comparison";
import {
  changeCollection, editSelection, readCollection, storageKey, type Edit,
} from "../companion/collection";

function fillPicker(select: HTMLSelectElement, available: Entry[], current?: Entry) {
  select.replaceChildren();
  if (!current) select.add(new Option("Wahl hinzufügen", ""));
  for (const item of available) {
    const name = title(item) + (item.preliminary ? " · vorläufig" : "");
    select.add(new Option(name, item.id));
  }
  select.value = current?.id ?? "";
  select.disabled = select.options.length <= 1;
}

// The row order stays fixed when the basis changes. The options omit elections
// already used in other rows, so replacing a year can't create duplicates.
function createRow(template: HTMLTemplateElement, item: Entry, choices: Entry[], basis: Basis) {
  const row = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
  const name = title(item);
  row.dataset.id = item.id;
  row.querySelector("[data-name]")!.textContent = name;
  row.querySelector("[data-meta]")!.textContent =
    (item.preliminary ? "Vorläufig · " : "") + `ab ${item.age} Jahren`;
  const select = row.querySelector("select")!;
  select.setAttribute("aria-label", `${name} ersetzen`);
  fillPicker(select, choices, item);
  const remove = row.querySelector("button")!;
  remove.title = `${name} aus dem Vergleich entfernen`;
  remove.setAttribute("aria-label", remove.title);

  const bar = row.querySelector(".bar")!;
  const values = row.querySelector(".values")!;
  const descriptions = breakdown(item, basis).map((part) => {
    const segment = document.createElement("span");
    segment.className = part.key;
    segment.textContent = part.text;
    segment.style.width = part.width;
    segment.title = `${part.label} · ${count.format(part.value)} (${part.text})`;
    bar.append(segment);

    // In a narrow column the figures sit below the bar, with their own keys.
    const key = document.createElement("i");
    key.className = part.key;
    const value = document.createElement("strong");
    value.textContent = part.text;
    values.append(key, part.label, value);
    return segment.title;
  });
  bar.setAttribute("aria-label", [name, ...descriptions].join(". "));
  const group = basis === "residents" ? "Einwohner:innen" : "Wahlberechtigten";
  row.querySelector("[data-caption]")!.textContent =
    `${count.format(item.voters)} von ${count.format(item[basis])} ${group} haben gewählt.`;
  const link = row.querySelector("a")!;
  link.href = `/${item.id}/`;
  link.setAttribute("aria-label", `Zur Wahl · ${name}`);
  return row;
}

class ElectionComparison extends HTMLElement {
  private controller?: AbortController;

  connectedCallback() {
    if (this.controller) return;
    this.controller = new AbortController();
    const { signal } = this.controller;
    const catalog: Entry[] = JSON.parse(this.dataset.catalog!);
    const entries = new Map(catalog.map((item) => [item.id, item]));
    const allowed = new Set(entries.keys());
    const get = <T extends HTMLElement = HTMLElement>(selector: string) => this.querySelector<T>(selector)!;
    const rows = get("[data-rows]");
    const template = get<HTMLTemplateElement>("[data-template]");
    const add = get<HTMLSelectElement>("[data-add-election]");
    const suggestion = get<HTMLButtonElement>("[data-suggestion]");
    const merge = get<HTMLButtonElement>("[data-merge]");
    const sharedNote = get("[data-shared-note]");
    const own = get<HTMLAnchorElement>("[data-own]");
    const sources = get("[data-sources]");
    const evidence = new Map(Array.from(sources.querySelectorAll<HTMLElement>("[data-source-id]"),
      (section) => [section.dataset.sourceId!, section]));
    const feedback = get("[data-feedback]");
    const urlField = get<HTMLInputElement>("[data-url]");
    let state = readComparison(new URL(location.href), allowed);

    function renderSummary(items: Entry[]) {
      const summary = comparisonSummary(items, state.basis);
      const takeaway = get("[data-takeaway]");
      if (summary) {
        const strong = document.createElement("strong");
        strong.textContent = summary.gap;
        takeaway.replaceChildren(summary.before, strong, summary.after);
      } else {
        takeaway.textContent = items.length === 1 ? "Wähle eine zweite Wahl für den Vergleich." : "";
      }
      get("[data-context]").textContent = summary?.context ?? "";
      get("[data-ages]").textContent = summary?.differentAges
        ? "Das Mindestwahlalter unterscheidet sich zwischen diesen Wahlen." : "";
      get("[data-population-note]").textContent = summary?.populationNote ?? "";
      const next = items.length === 1 && suggestElection(items[0], catalog);
      suggestion.hidden = !next;
      if (next) {
        suggestion.value = next.id;
        suggestion.textContent = `Mit ${title(next)} vergleichen`;
      }
    }

    function syncSaved() {
      const { ids, temporary } = readCollection(allowed);
      if (state.shared) {
        merge.hidden = state.ids.every((id) => ids.includes(id));
        const note = merge.hidden && state.ids.length
          ? "Geteilter Vergleich · Alle gezeigten Wahlen sind in deiner Auswahl."
          : "Geteilter Vergleich · Deine Auswahl bleibt unverändert.";
        if (sharedNote.textContent !== note) sharedNote.textContent = note;
        own.href = comparisonPath(null, state.basis);
      } else {
        state.ids = ids;
      }
      get("[data-storage]").textContent = temporary
        ? "Die eigene Auswahl bleibt nur bis zum Neuladen erhalten."
        : state.shared ? "" : "Deine Auswahl wird in diesem Browser gespeichert.";
    }

    const render = () => {
      cancelDraft();
      syncSaved();
      const { ids, shared, missing, basis } = state;
      const items = ids.map((id) => entries.get(id)!);
      const empty = !items.length;
      const choices = catalog.filter((item) => !ids.includes(item.id));
      feedback.textContent = "";
      get(".copy-fallback").hidden = true;
      get("[data-shared]").hidden = !shared;
      get("[data-missing]").hidden = !missing;
      get("[data-empty]").hidden = get("[data-example]").hidden = !empty;
      get("[data-empty]").textContent = shared
        ? "Dieser Vergleich enthält keine Wahlen. Wähle hier zwei oder mehr Wahlen aus."
        : "Wähle zwei oder mehr Wahlen aus. Du kannst sie hier oder auf den Wahlseiten hinzufügen.";
      get(".legend").hidden = get(".basis").hidden = get(".insight").hidden = get("[data-more]").hidden = empty;
      get<HTMLInputElement>(`[value="${basis}"]`).checked = true;
      get("[data-excluded]").setAttribute("aria-hidden", String(basis === "eligible"));
      const addLabel = empty ? "Erste Wahl wählen" :
        !choices.length ? "Alle Wahlen ausgewählt" : "Wahl hinzufügen";
      get("[data-add-label]").textContent = addLabel;
      add.setAttribute("aria-label", addLabel);
      fillPicker(add, choices);
      rows.replaceChildren(...items.map((item) => createRow(template, item,
        catalog.filter((other) => !ids.includes(other.id) || item.id === other.id), basis)));
      for (const section of evidence.values()) section.hidden = true;
      for (const id of ids) {
        const section = evidence.get(id)!;
        section.hidden = false;
        sources.append(section);
      }
      document.querySelectorAll<SVGElement>("[data-pico] [data-slip]").forEach((slip, index) => {
        slip.style.display = index < items.length ? "inline" : "none";
      });
      renderSummary(items);
      this.hidden = false;
    };

    function updateUrl() {
      history.replaceState(history.state, "", comparisonPath(state.shared ? state.ids : null, state.basis));
      state.missing = false;
    }

    async function edit(change: Edit, focusRow = -1) {
      if (state.shared) {
        state.ids = editSelection(state.ids, change, allowed);
        updateUrl();
      } else {
        await changeCollection(change, allowed);
      }
      if (signal.aborted) return;
      render();
      if (focusRow >= 0 || add.disabled) {
        const row = rows.children[Math.min(focusRow < 0 ? rows.children.length - 1 : focusRow, rows.children.length - 1)];
        (row?.querySelector<HTMLElement>("select:enabled, button") ?? add).focus();
      }
    }

    this.addEventListener("change", (event) => {
      const input = event.target;
      if (input instanceof HTMLInputElement && input.name === "basis") {
        state.basis = input.value === "eligible" ? "eligible" : "residents";
        updateUrl();
        render();
      }
    }, { signal });
    const cancelDraft = bindPickers(this, signal, (select) => {
      if (select === add) {
        void edit({ type: "add", id: select.value });
      } else {
        const id = select.closest<HTMLElement>("[data-id]")!.dataset.id!;
        void edit({ type: "replace", id, replacement: select.value }, state.ids.indexOf(id));
      }
    });
    const canRemove = createRemovalGuard();
    rows.addEventListener("click", (event) => {
      const button = (event.target as Element).closest("[data-remove]");
      if (!button || !canRemove(event)) return;
      const id = button.closest<HTMLElement>("[data-id]")!.dataset.id!;
      void edit({ type: "remove", id }, state.ids.indexOf(id));
    }, { signal });
    suggestion.addEventListener("click", () => {
      void edit({ type: "add", id: suggestion.value }, state.ids.length);
    }, { signal });
    merge.addEventListener("click", async () => {
      await changeCollection({ type: "merge", ids: state.ids }, allowed);
      if (signal.aborted) return;
      syncSaved();
      own.focus({ preventScroll: true });
    }, { signal });

    const shareUrl = () => new URL(comparisonPath(state.ids, state.basis), location.origin).href;
    get("[data-copy]").addEventListener("click", async () => {
      const url = shareUrl();
      try {
        await navigator.clipboard.writeText(url);
        if (!signal.aborted && url === shareUrl()) feedback.textContent = "Link kopiert.";
      } catch {
        if (signal.aborted || url !== shareUrl()) return;
        get(".copy-fallback").hidden = false;
        urlField.value = url;
        urlField.focus();
        urlField.select();
        feedback.textContent = "Kopiere den markierten Link.";
      }
    }, { signal });

    window.addEventListener("storage", (event) => {
      if (event.key !== storageKey && event.key !== null) return;
      if (state.shared) return syncSaved();
      const focused = document.activeElement;
      const row = focused?.closest<HTMLElement>("[data-id]");
      render();
      if (row) {
        const index = state.ids.indexOf(row.dataset.id!);
        const selector = focused?.tagName === "SELECT" ? "select:enabled, button" : "button";
        (rows.children[index]?.querySelector<HTMLElement>(selector) ?? add).focus({ preventScroll: true });
      }
    }, { signal });

    // Astro swaps the body before updating location on client navigations.
    const fromLocation = () => {
      state = readComparison(new URL(location.href), allowed);
      render();
    };
    document.addEventListener("astro:after-swap", fromLocation, { signal });
    // The initial pageshow can arrive long after the controls are usable.
    // Rebuilding then would discard an open picker or a keyboard preview.
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) fromLocation();
    }, { signal });
    render();
  }

  disconnectedCallback() {
    this.controller?.abort();
    this.controller = undefined;
  }
}

customElements.define("election-comparison", ElectionComparison);
