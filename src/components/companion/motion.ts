type Turn = [offset: number, degrees: number];
type Pose = [offset: number, x: number, y: number, angle: number, height?: number, easing?: string];

const duration = 2080;
const catchAt = .43;
const release = .69;
const filed = .82;
const lift = "cubic-bezier(.25,.55,.55,1)";
const fall = "cubic-bezier(.45,0,.75,.45)";

// Each pose moves the whole dog, with the paws on the ground at y=157.
// The other tracks rotate around fixed joints marked in the artwork.
const poses: Pose[] = [
  [0, 0, 0, 0], [.08, 7, 0, 0, .92], [.15, 3, -9, 2, 1], [.21, -6, 0, 0, .87],
  [.26, -10, -2, 0, .94, lift], [.43, -49, -55, 7, 1, fall],
  [.54, -40, -7, -3], [.57, -29, 0, 0, .8, lift], [.63, -16, -6, 3, 1, fall],
  [.7, -8, 0, 0, .94], [.77, -6, 0, 0, .92], [.89, 0, 0, 0], [1, 0, 0, 0]
];
const turns: Record<string, Turn[]> = {
  head: [[0, 0], [.08, -6], [.23, 12], [.43, 16], [.55, 6], [.71, -9], [.86, 7], [1, 0]],
  ear: [[0, 0], [.15, -12], [.22, 8], [.43, -54], [.55, -28], [.6, 16], [.73, -13], [1, 0]],
  jaw: [[0, 0], [.28, 0], [.4, -26], [.44, 1], [.68, 0], [.75, -11], [.8, 0], [1, 0]],
  paw: [[0, 0], [.1, 14], [.16, -26], [.22, 0], [.38, 37], [.43, 41], [.55, -14], [.57, 0], [.64, 13], [.69, 0], [1, 0]],
  fore: [[0, 0], [.1, -12], [.16, 29], [.22, 0], [.43, 19], [.55, 0], [.63, -16], [.7, 0], [1, 0]],
  back: [[0, 0], [.1, -10], [.16, 19], [.22, 0], [.43, -27], [.56, 0], [.64, -6], [.72, 0], [1, 0]],
  hind: [[0, 0], [.1, 21], [.16, -16], [.22, 0], [.43, -68], [.58, 0], [.64, 16], [.7, 0], [1, 0]],
  trim: [[0, 0], [.12, 12], [.23, -10], [.44, -15], [.58, 12], [.72, -10], [.86, 9], [1, 0]],
  tail: [[0, 0], [.08, -7], [.16, 13], [.22, 4], [.43, 39], [.55, -10], [.67, 15], [.8, -9], [.9, 11], [1, 0]],
  store: [[0, 0], [.78, 0], [.825, -7], [.91, 4], [1, 0]],
};

function center(element: Element) {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

// Measure the occupied text and controls once per throw. A heading can span
// the whole grid column even when its text only fills half of it.
function spaceBesideDog(root: HTMLElement, art: DOMRect) {
  const range = document.createRange();
  let edge = root.getBoundingClientRect().left;
  for (const item of root.querySelectorAll(".message :is(h2, p, dt, dd, summary, button), .actions > *")) {
    if (item.closest('[aria-hidden="true"]') || item.closest("details:not([open]) > :not(summary)")) continue;
    range.selectNodeContents(item);
    const rect = item.matches("h2, p, dt, dd") ? range.getBoundingClientRect() : item.getBoundingClientRect();
    if (rect.bottom > art.top) edge = Math.max(edge, rect.right);
  }
  return Math.max(0, art.left - edge - 12);
}

export class DogMotion {
  private root: HTMLElement;
  private art: SVGSVGElement;
  private flight: HTMLElement;
  private reduced = matchMedia("(prefers-reduced-motion: reduce)");
  private animations: Animation[] = [];
  private frame = 0;
  private count = 0;
  private carrying = false;
  private inDialog = false;

  constructor(root: HTMLElement, signal: AbortSignal) {
    this.root = root;
    this.art = root.querySelector(".artwork svg")!;
    this.flight = root.querySelector("[data-flight]")!;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && !this.inView) this.stop();
    });
    observer.observe(this.art);
    const open = root.querySelector("[data-open]")!;
    root.querySelector("dialog")!.addEventListener("close", () => { this.inDialog = false; }, { signal });
    open.addEventListener("pointerenter", this.greet, { signal });
    open.addEventListener("focus", this.greet, { signal });
    document.addEventListener("pointerover", this.glance, { signal });
    document.addEventListener("focusin", this.glance, { signal });
    this.reduced.addEventListener("change", this.stop, { signal });
    document.addEventListener("visibilitychange", this.stop, { signal });
    window.addEventListener("resize", this.stop, { signal });
    window.addEventListener("pagehide", this.stop, { signal });
    signal.addEventListener("abort", () => {
      observer.disconnect();
      this.stop();
    }, { once: true });
  }

  showCount(count: number) {
    this.count = count;
    const visible = count - Number(this.carrying);
    this.art.querySelectorAll<SVGElement>("[data-slip]").forEach((slip, index) => {
      slip.style.display = index < visible ? "" : "none";
    });
  }

  pauseForDialog() {
    // Native dialogs restore focus before firing close. Skip that greeting.
    this.inDialog = true;
    this.stop();
  }

  stop = () => {
    cancelAnimationFrame(this.frame);
    this.animations.forEach((animation) => animation.cancel());
    this.animations = [];
    this.flight.hidden = true;
    this.flight.querySelector("div")!.replaceChildren();
    this.carrying = false;
    this.showCount(this.count);
  };

  // A keyboard jump can scroll the dog into view before the observer fires.
  private get inView() {
    const rect = this.art.getBoundingClientRect();
    return rect.bottom > 0 && rect.top < innerHeight;
  }

  private get canPlay() {
    return !this.inDialog && !document.hidden && !this.reduced.matches && !!this.art.animate && this.inView;
  }

  private rotate(part: string, track: Turn[], ms = duration) {
    const group = this.art.querySelector<SVGGElement>(`[data-${part}]`)!;
    const pivot = group.getAttribute(`data-${part}`)!.split(" ");
    group.style.transformOrigin = `${pivot[0]}px ${pivot[1]}px`;
    const frames = track.map(([offset, angle]) => ({ offset, transform: `rotate(${angle}deg)` }));
    this.animations.push(group.animate(frames, ms));
  }

  // Notice crossing into the chart or a control, never track pointer movement.
  private glance = (event: Event) => {
    const target = (event.target as Element).closest("header select, #election-chart, .shelf a, [data-add]");
    if (!target || !this.flight.hidden || !this.canPlay) return;
    if (event instanceof MouseEvent && event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;
    if (this.animations.some((animation) => animation.playState === "running")) return;
    const angle = center(target).y < center(this.art).y ? 6 : -6;
    this.animations = [];
    this.rotate("head", [[0, 0], [.28, angle], [.7, angle], [1, 0]], 720);
  };

  // A single greeting on intent. Nothing loops while the reader studies the chart.
  private greet = () => {
    if (!this.canPlay || !this.flight.hidden) return;
    this.stop();
    this.rotate("head", [[0, 0], [.28, -8], [.68, 7], [1, 0]], 920);
    this.rotate("ear", [[0, 0], [.32, -13], [.55, 6], [1, 0]], 960);
    this.rotate("paw", [[0, 0], [.35, 31], [.62, 17], [1, 0]], 870);
    this.rotate("tail", [[0, 0], [.22, -14], [.42, 9], [.65, -12], [.82, 5], [1, 0]], 980);
    const eyes = this.art.querySelector<SVGGElement>("[data-eyes]")!;
    eyes.style.transformOrigin = `0 ${eyes.dataset.eyes}px`;
    this.animations.push(eyes.animate(
      [{ transform: "scaleY(1)" }, { transform: "scaleY(.08)" }, { transform: "scaleY(1)" }],
      { delay: 530, duration: 130 },
    ));
  };

  catchCard(title: string, replay = false) {
    this.stop();
    const chart = document.querySelector<SVGSVGElement>("#election-chart");
    if (!chart || !this.canPlay) return;
    // The miniature is inert, keeps the actual bands, and never duplicates IDs or focus stops.
    const copy = chart.cloneNode(true) as SVGSVGElement;
    copy.querySelectorAll("title, desc, text").forEach((node) => node.remove());
    copy.removeAttribute("id");
    copy.removeAttribute("tabindex");
    copy.removeAttribute("data-filename");
    copy.querySelectorAll("[id], [tabindex]").forEach((node) => {
      node.removeAttribute("id");
      node.removeAttribute("tabindex");
    });
    this.flight.querySelector("span")!.textContent = title;
    this.flight.querySelector("div")!.replaceChildren(copy);
    this.carrying = !replay;
    this.showCount(this.count);
    this.flight.hidden = false;

    const dog = this.art.querySelector<SVGGElement>("[data-pup]")!;
    dog.style.transformOrigin = "177px 157px";
    const master = dog.animate(poses.map(([offset, x, y, angle, height = 1, easing = "linear"]) => ({
      offset, easing, transform: `translate(${x}px, ${y}px) rotate(${angle}deg) scaleY(${height})`,
    })), duration);
    this.animations.push(master);
    for (const [part, track] of Object.entries(turns)) this.rotate(part, track);

    // In the same animation frame all tracks share the timeline start. Read the
    // mouth and slot in screen coordinates so scrolling and layout changes cancel out.
    const room = spaceBesideDog(this.root, this.art.getBoundingClientRect());
    const cardWidth = this.flight.offsetWidth;
    const cardHeight = this.flight.offsetHeight;
    // Leave room for the lower corner when the paper tilts by up to 13°.
    const tiltedHeight = cardHeight + cardWidth * .23;
    const mouth = this.art.querySelector("[data-mouth]")!;
    const slot = this.art.querySelector("[data-slot]")!;
    const draw = () => {
      const t = Number(master.currentTime) / duration;
      if (t >= 1 || master.playState === "finished") {
        this.stop();
        return;
      }
      if (t >= filed && !this.flight.hidden) {
        this.flight.hidden = true;
        this.carrying = false;
        this.showCount(this.count);
      } else if (t < filed) {
        const box = this.root.getBoundingClientRect();
        const bite = center(mouth);
        const to = center(slot);
        const art = this.art.getBoundingClientRect();
        const size = Math.min(art.width / 505, Math.max(.12, (art.bottom - bite.y - 5) / tiltedHeight));
        let { x, y } = bite;
        let scale = size, angle = -10 + 16 * Math.min(1, (t - catchAt) / .16);
        if (t < catchAt) {
          const u = t / catchAt;
          const rise = 4 * u * (1 - u);
          // On narrow layouts toss from the edge of the receptacle. Never fly
          // across the chart explanation, the saved state or the replay button.
          const local = room < cardWidth;
          const start = local ? art.left + art.width * .14 : art.left - room + 12;
          x = start + (bite.x - start) * u;
          const launch = art.top + art.height * .66;
          y = launch + (bite.y - launch) * u - art.height * (local ? .29 : .49) * rise;
          angle = -13 + 3 * u + 20 * rise;
          const growth = local ? .13 : .57;
          // The transform pivots at the top-right corner of the tilted paper.
          const width = cardWidth + cardHeight * Math.max(0, Math.sin(angle * Math.PI / 180));
          scale = Math.min(.09 + (size - .09) * u + growth * rise, (x - art.left + room) / width);
          y = Math.max(art.top + cardWidth * scale * .16, y);
          scale = Math.min(scale, (art.bottom - y - 5) / tiltedHeight);
        } else if (t > release) {
          const u = (t - release) / (filed - release);
          x += (to.x - x) * u;
          y += (to.y - y) * u * u;
          angle -= 15 * u;
          scale *= 1 - u;
        }
        this.flight.style.transform = `translate(${x - box.left}px, ${y - box.top}px) translateX(-100%) rotate(${angle}deg) scale(${scale})`;
      }
      this.frame = requestAnimationFrame(draw);
    };
    draw();
  }
}
