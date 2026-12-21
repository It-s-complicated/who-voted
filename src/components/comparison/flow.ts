import { breakdown, count, share, title, type Basis, type Entry } from "../../data/comparison";

const svgNS = "http://www.w3.org/2000/svg";
const bands = {
  voters: { color: "#345b94", label: "Gewählt" },
  abstained: { color: "#ccdcf0", label: "Nicht gewählt" },
  excluded: { color: "#ebe8e3", label: "Nicht wahlberechtigt" },
};

// Compact version of the first two splits in the election Sankey. Keep the
// total width of the flows constant within each view, including the gaps.
export function drawFlow(root: HTMLElement, item: Entry, basis: Basis) {
  const parts = breakdown(item, basis);
  const svg = root.querySelector("svg")!;
  const bar = root.querySelector<HTMLElement>(".bar")!;
  const values = root.querySelector(".values")!;
  const gap = 18;
  const scale = (1000 - (parts.length - 1) * gap) / item[basis];
  const eligible = basis === "residents"
    ? `Wahlberechtigt · ${share(item.eligible, item.residents).text}`
    : `${count.format(item.eligible)} Wahlberechtigte`;
  root.querySelector("[data-group]")!.textContent = eligible;

  function shape(d: string, fill: string, opacity = 1) {
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", fill);
    path.setAttribute("fill-opacity", String(opacity));
    svg.append(path);
  }

  let start = gap / 2;
  let end = 0;
  const descriptions = parts.map((part) => {
    const width = part.value * scale;
    const { color, label } = bands[part.key];
    if (part.key === "excluded") start += gap;
    shape(`M${start} 9 C${start} 36 ${end} 34 ${end} 61 h${width} C${end + width} 34 ${start + width} 36 ${start + width} 9Z`, color, .58);
    shape(`M${start} 0 h${width} v8 h${-width}Z`, part.key === "excluded" ? "#918e8e" : "#5b84bb");
    shape(`M${end} 62 h${width} v38 h${-width}Z`, color);

    const segment = document.createElement("span");
    segment.style.left = `${end / 10}%`;
    segment.style.width = `${width / 10}%`;
    segment.className = part.key;
    segment.dataset.label = label;
    segment.textContent = part.text;
    segment.title = `${part.label} · ${count.format(part.value)} (${part.text})`;
    bar.append(segment);
    const key = document.createElement("i");
    key.className = part.key;
    const value = document.createElement("strong");
    value.textContent = part.text;
    values.append(key, part.label, value);
    start += width;
    end += width + gap;
    return segment.title;
  });
  const group = basis === "residents" ? "Alle Einwohner:innen" : "Nur Wahlberechtigte";
  root.setAttribute("aria-label", [title(item), group, eligible, ...descriptions].join(". "));
}

// Reuse the displayed ribbons, including their proportions and order, in
// the existing chart download menu. HTML controls stay on the page.
export function comparisonSvg(root: HTMLElement) {
  const rows = root.querySelectorAll<HTMLElement>("[data-rows] .row");
  const svg = document.createElementNS(svgNS, "svg");
  const basis = root.querySelector<HTMLInputElement>("input[name=basis]:checked")!;
  const showPopulation = basis.value === "residents";
  const rowHeight = showPopulation ? 218 : 196;
  svg.setAttribute("viewBox", `0 0 1064 ${92 + rows.length * rowHeight}`);
  svg.dataset.filename = root.dataset.current!.replace("/", "-");

  function label(x: number, y: number, text: string, size = 16, weight = 400, fill = "#1c1b1a") {
    const node = document.createElementNS(svgNS, "text");
    node.setAttribute("x", String(x));
    node.setAttribute("y", String(y));
    node.setAttribute("font-size", String(size));
    node.setAttribute("font-weight", String(weight));
    node.setAttribute("fill", fill);
    node.textContent = text;
    svg.append(node);
    return node;
  }

  label(32, 45, `Wahlvergleich · ${basis.closest("label")!.textContent!.trim()}`, 25, 700);
  const sources = root.querySelectorAll("[data-sources] [data-population-source]");
  rows.forEach((row, i) => {
    const top = 92 + i * rowHeight;
    const name = row.querySelector("[data-name]") ?? row.querySelector("h2")!;
    label(32, top, name.textContent!, 21, 700);
    label(1032, top, row.querySelector("[data-meta]")!.textContent!).setAttribute("text-anchor", "end");
    label(32, top + 26, row.querySelector("[data-group]")!.textContent!);
    const flow = row.querySelector(".flow > svg")!.cloneNode(true) as SVGSVGElement;
    flow.setAttribute("x", "32");
    flow.setAttribute("y", String(top + 37));
    flow.setAttribute("width", "1000");
    flow.setAttribute("height", "100");
    svg.append(flow);
    row.querySelectorAll<HTMLElement>(".bar span").forEach((part, index) => {
      const center = 32 + 10 * (parseFloat(part.style.left) + parseFloat(part.style.width) / 2);
      label(center, top + 85, part.dataset.label!, 15).setAttribute("text-anchor", "middle");
      label(center, top + 125, part.textContent!, 19, 700, index === 0 ? "#fff" : "#1c1b1a").setAttribute("text-anchor", "middle");
    });
    label(32, top + 164, row.querySelector("[data-caption]")!.textContent!);
    if (showPopulation) label(32, top + 185, sources[i].textContent!, 14, 400, "#55524d");
  });
  return svg;
}
