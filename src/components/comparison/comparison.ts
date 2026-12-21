import { bindCompanion } from "../companion/companion";
import { changeCollection, editSelection, readCollection, storageKey, type Edit } from "../companion/collection";
import { chartSelection, comparisonPath, comparisonSummary, count, readComparison, suggestElection, title,
  type Basis, type Entry } from "../../data/comparison";
import { bindPickers, createRemovalGuard } from "./controls";
import { drawFlow } from "./flow";

function fillPicker(select: HTMLSelectElement, available: Entry[], current?: Entry) {
  select.replaceChildren();
  if (!current) select.add(new Option("Wahl hinzufügen", ""));
  for (const item of available) {
    select.add(new Option(title(item) + (item.preliminary ? " · vorläufig" : ""), item.id));
  }
  select.value = current?.id ?? "";
  select.disabled = select.options.length <= 1;
}

// The page election stays first. A replacement can only use an election
// that is not already in the comparison.
function createRow(template: HTMLTemplateElement, item: Entry, choices: Entry[], basis: Basis, pinned: boolean, removable: boolean) {
  const row = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
  const name = title(item);
  row.dataset.id = item.id;
  const link = row.querySelector("a")!;
  if (pinned) {
    row.querySelector("h2")!.textContent = name;
    link.remove();
  } else {
    row.querySelector("[data-name]")!.textContent = name;
    const select = row.querySelector("select")!;
    select.setAttribute("aria-label", `${name} ersetzen`);
    fillPicker(select, choices, item);
    link.href = `/${item.id}/`;
    link.setAttribute("aria-label", `Zur Wahl · ${name}`);
  }
  row.querySelector("[data-meta]")!.textContent =
    (item.preliminary ? "Vorläufig · " : "") + `ab ${item.age} Jahren`;
  const remove = row.querySelector("button")!;
  remove.hidden = !removable;
  remove.title = `${name} aus dem Vergleich entfernen` + (pinned ? " und Einzelansicht öffnen" : "");
  remove.setAttribute("aria-label", remove.title);
  drawFlow(row.querySelector(".flow")!, item, basis);
  const group = basis === "residents" ? "Einwohner:innen" : "Wahlberechtigten";
  row.querySelector("[data-caption]")!.textContent =
    `${count.format(item.voters)} von ${count.format(item[basis])} ${group} haben gewählt.`;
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
    const current = entries.get(this.dataset.current!)!;
    const figure = this.closest("figure")!;
    const singleView = figure.querySelectorAll<HTMLElement>(".diagram-scroll, figcaption");
    const shelf = document.querySelector<HTMLElement>("election-companion")!;
    const get = <T extends HTMLElement = HTMLElement>(selector: string) => this.querySelector<T>(selector)!;
    const rows = get("[data-rows]");
    const template = get<HTMLTemplateElement>("[data-template]");
    const add = get<HTMLSelectElement>("[data-add-election]");
    const suggestion = get<HTMLButtonElement>("[data-suggestion]");
    const merge = get<HTMLButtonElement>("[data-merge]");
    const sharedNote = get("[data-shared-note]");
    const own = get<HTMLButtonElement>("[data-own]");
    const sources = get("[data-sources]");
    const facts = get<HTMLTemplateElement>("[data-evidence]").content;
    const evidence = new Map(Array.from(facts.querySelectorAll<HTMLElement>("[data-source-id]"),
      (section) => [section.dataset.sourceId!, section]));
    const feedback = get("[data-feedback]");
    const urlField = get<HTMLInputElement>("[data-url]");
    const disabled = figure.querySelector<HTMLElement>("[data-comparison-disabled]")!;
    let state = readComparison(new URL(location.href), allowed);
    let open = state.shared || location.hash === "#vergleich";
    let addedCurrent = false;

    function syncSaved() {
      const { ids, temporary } = readCollection(allowed);
      if (state.shared) {
        const savedCount = state.ids.filter((id) => ids.includes(id)).length;
        merge.hidden = savedCount === state.ids.length;
        const note = savedCount
          ? `Geteilter Vergleich · ${savedCount} von ${state.ids.length} in deiner Auswahl.`
          : "Geteilter Vergleich · Deine Auswahl bleibt unverändert.";
        if (sharedNote.textContent !== note) sharedNote.textContent = note;
      } else {
        state.ids = ids;
      }
      const saved = ids.includes(current.id);
      updateCompanion(saved, ids.length, temporary, state.shared);
      return !state.shared && saved;
    }

    const render = () => {
      cancelDraft();
      const saved = syncSaved();
      const enabled = !document.documentElement.hasAttribute("data-comparison-off");
      this.hidden = !enabled || !open;
      disabled.hidden = enabled || !open;
      const ids = chartSelection(current.id, state.ids);
      const comparing = !this.hidden && ids.length > 1;
      figure.toggleAttribute("data-comparing", comparing);
      // History navigation can restore this figure before its stylesheet.
      // Keep exactly one chart exposed, including during that first frame.
      for (const element of singleView) element.hidden = comparing;
      if (this.hidden) return;
      const { basis } = state;
      const items = ids.map((id) => entries.get(id)!);
      const choices = catalog.filter((item) => !ids.includes(item.id));
      feedback.textContent = "";
      get(".copy-fallback").hidden = true;
      get("[data-shared]").hidden = !state.shared;
      const notice = get("[data-missing]");
      notice.hidden = !state.missing && !addedCurrent;
      notice.textContent = [
        state.missing && "Einige Wahlen aus diesem Link sind nicht verfügbar.",
        addedCurrent && `Die aktuelle Wahl ${title(current)} wurde für diesen Vergleich ergänzt.`,
      ].filter(Boolean).join(" ");
      get("[data-chart]").hidden = get(".basis").hidden = !comparing;
      get("[data-unsave]").hidden = comparing || !saved;
      get<HTMLInputElement>(`[value="${basis}"]`).checked = true;
      get("[data-excluded]").setAttribute("aria-hidden", String(basis === "eligible"));
      const next = !comparing && suggestElection(current, catalog);
      suggestion.hidden = !next;
      if (next) {
        suggestion.value = next.id;
        suggestion.textContent = `Mit ${title(next)} vergleichen`;
      }
      const addLabel = next ? "Andere Wahl wählen" : choices.length ? "Wahl hinzufügen" : "Alle Wahlen ausgewählt";
      get("[data-add-label]").textContent = addLabel;
      add.setAttribute("aria-label", addLabel);
      fillPicker(add, choices);
      if (!comparing) return;
      rows.replaceChildren(...items.map((item, index) => createRow(template, item,
        catalog.filter((other) => !ids.includes(other.id) || item.id === other.id), basis,
        index === 0, index !== 0 || saved)));
      sources.replaceChildren(...ids.map((id) => evidence.get(id)!));
      const summary = comparisonSummary(items, basis)!;
      const strong = document.createElement("strong");
      strong.textContent = summary.gap;
      get("[data-takeaway]").replaceChildren(summary.before, strong, summary.after);
      get("[data-context]").textContent = basis === "eligible" ? summary.context : "";
      get("[data-ages]").textContent = summary.differentAges
        ? "Das Mindestwahlalter unterscheidet sich zwischen diesen Wahlen." : "";
      get("[data-population-note]").textContent = summary.populationNote;
    };

    function updateUrl() {
      const url = open ? comparisonPath(current.id, state.shared ? state.ids : null, state.basis) : location.pathname;
      history.replaceState(history.state, "", url);
      state.missing = false;
      addedCurrent = false;
    }

    function focusChart() {
      figure.scrollIntoView({ block: "start" });
      const target = open ? (suggestion.hidden ? get("input:checked") : suggestion) : figure.querySelector<SVGSVGElement>("#election-chart")!;
      target.focus({ preventScroll: true });
    }

    function close() {
      open = false;
      state.shared = false;
      updateUrl();
      render();
      focusChart();
    }

    function openSaved() {
      state.shared = false;
      open = true;
      updateUrl();
      render();
      focusChart();
    }

    async function edit(change: Edit, focusRow = -1) {
      if (state.shared) {
        state.ids = editSelection(state.ids, change, allowed);
        updateUrl();
      } else {
        // The current election can be a reference without being saved.
        await changeCollection(change, allowed);
      }
      if (signal.aborted) return;
      if (change.type === "remove" && change.id === current.id) return close();
      render();
      if (focusRow >= 0 || add.disabled) {
        const index = focusRow < 0 ? rows.children.length - 1 : Math.min(focusRow, rows.children.length - 1);
        const row = rows.children[index];
        const target = suggestion.hidden ? row?.querySelector<HTMLElement>("select:enabled, button:not([hidden])") : suggestion;
        (target ?? add).focus();
      }
    }

    const updateCompanion = bindCompanion(shelf, signal, async () => {
      const saved = await changeCollection({ type: "add", id: current.id }, allowed);
      if (signal.aborted) return false;
      open = true;
      updateUrl();
      render();
      return saved;
    }, openSaved);
    get("[data-close]").addEventListener("click", close, { signal });
    get("[data-unsave]").addEventListener("click", () => void edit({ type: "remove", id: current.id }), { signal });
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
        const row = select.closest<HTMLElement>("[data-id]")!;
        void edit({ type: "replace", id: row.dataset.id!, replacement: select.value }, [...rows.children].indexOf(row));
      }
    });
    const canRemove = createRemovalGuard();
    rows.addEventListener("click", (event) => {
      const button = (event.target as Element).closest("[data-remove]");
      if (!button || !canRemove(event)) return;
      const row = button.closest<HTMLElement>("[data-id]")!;
      void edit({ type: "remove", id: row.dataset.id! }, [...rows.children].indexOf(row));
    }, { signal });
    suggestion.addEventListener("click", () => {
      void edit({ type: "add", id: suggestion.value }, 1);
    }, { signal });
    merge.addEventListener("click", async () => {
      await changeCollection({ type: "merge", ids: state.ids }, allowed);
      if (signal.aborted) return;
      syncSaved();
      own.focus({ preventScroll: true });
    }, { signal });
    own.addEventListener("click", openSaved, { signal });

    const shareUrl = () => new URL(comparisonPath(current.id,
      chartSelection(current.id, state.ids), state.basis), location.origin).href;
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
      if (row && open) {
        const target = [...rows.children].find((item) => (item as HTMLElement).dataset.id === row.dataset.id);
        const selector = focused?.tagName === "SELECT" ? "select:enabled, button" : "button";
        (target?.querySelector<HTMLElement>(selector) ?? add).focus({ preventScroll: true });
      }
    }, { signal });

    // Astro replaces the body before updating location during navigation.
    const fromLocation = () => {
      state = readComparison(new URL(location.href), allowed);
      addedCurrent = state.shared && !state.ids.includes(current.id);
      if (state.shared) state.ids = chartSelection(current.id, state.ids);
      open = state.shared || location.hash === "#vergleich";
      render();
    };
    document.addEventListener("astro:after-swap", fromLocation, { signal });
    document.addEventListener("comparison-visibility", render, { signal });
    window.addEventListener("hashchange", fromLocation, { signal });
    window.addEventListener("pageshow", (event) => {
      if (event.persisted) fromLocation();
    }, { signal });
    fromLocation();
  }

  disconnectedCallback() {
    this.controller?.abort();
    this.controller = undefined;
  }
}

customElements.define("election-comparison", ElectionComparison);
