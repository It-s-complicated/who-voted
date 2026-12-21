import { profiles, type Turn } from "./profiles";
import type { Dog } from "./preference";

const catchAt = .43;
const release = .69;
const filed = .82;
export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function rotate(art: SVGSVGElement, part: string, track: Turn[], ms: number) {
  const group = art.querySelector<SVGGElement>(`[data-${part}]`)!;
  const [x, y] = group.getAttribute(`data-${part}`)!.split(" ");
  group.style.transformOrigin = `${x}px ${y}px`;
  return group.animate(track.map(([offset, angle]) => ({ offset, transform: `rotate(${angle}deg)` })), ms);
}

// The footer portrait and full-size companion share the same small gesture.
export function greet(art: SVGSVGElement, dog: Dog): Animation[] {
  if (reducedMotion.matches || document.hidden || !art.animate) return [];
  const { nod, tilt, paw, wave } = profiles[dog].greeting;
  const eyes = art.querySelector<SVGGElement>("[data-eyes]")!;
  eyes.style.transformOrigin = `0 ${eyes.dataset.eyes}px`;
  return [
    rotate(art, "head", [[0, 0], [.28, nod], [.68, tilt], [1, 0]], 920),
    rotate(art, "ear", [[0, 0], [.32, -13], [.55, 6], [1, 0]], 960),
    rotate(art, "paw", [[0, 0], [.35, paw], [.62, wave], [1, 0]], 870),
    rotate(art, "tail", [[0, 0], [.22, -14], [.42, 9], [.65, -12], [.82, 5], [1, 0]], 980),
    eyes.animate(
      [{ transform: "scaleY(1)" }, { transform: "scaleY(.08)" }, { transform: "scaleY(1)" }],
      { delay: 530, duration: 130 },
    ),
  ];
}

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
    if (!item.getClientRects().length) continue;
    const rect = item.matches("h2, p, dt, dd") ? range.getBoundingClientRect() : item.getBoundingClientRect();
    if (rect.bottom > art.top) edge = Math.max(edge, rect.right);
  }
  return Math.max(0, art.left - edge - 12);
}

export class DogMotion {
  private root: HTMLElement;
  private art: SVGSVGElement;
  private flight: HTMLElement;
  private dog: Dog;
  private animations: Animation[] = [];
  private frame = 0;
  private count = 0;
  private carrying = false;
  private inDialog = false;

  constructor(root: HTMLElement, dog: Dog, signal: AbortSignal) {
    this.dog = dog;
    this.root = root;
    this.art = root.querySelector(".artwork svg")!;
    this.flight = root.querySelector("[data-flight]")!;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && !this.inView) this.stop();
    });
    observer.observe(this.art);
    const open = root.querySelector("[data-open]")!;
    const dialog = root.querySelector("dialog")!;
    this.inDialog = dialog.open;
    dialog.addEventListener("close", () => { this.inDialog = dialog.open; }, { signal });
    open.addEventListener("pointerenter", this.greet, { signal });
    open.addEventListener("focus", this.greet, { signal });
    document.addEventListener("pointerover", this.glance, { signal });
    document.addEventListener("focusin", this.glance, { signal });
    reducedMotion.addEventListener("change", this.stop, { signal });
    document.addEventListener("visibilitychange", this.stop, { signal });
    // Mobile browser chrome can change height while scrolling. Only a
    // change in available width invalidates the measured launch position.
    let width = root.clientWidth;
    const resize = new ResizeObserver(() => {
      if (root.clientWidth !== width) this.stop();
      width = root.clientWidth;
    });
    resize.observe(root);
    window.addEventListener("pagehide", this.stop, { signal });
    signal.addEventListener("abort", () => {
      observer.disconnect();
      resize.disconnect();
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
    return !this.inDialog && !document.hidden && !reducedMotion.matches && !!this.art.animate && this.inView;
  }

  // Notice crossing into the chart or a control, never track pointer movement.
  private glance = (event: Event) => {
    const target = (event.target as Element).closest("header select, #election-chart, .shelf a, [data-add]");
    if (!target || !this.flight.hidden || !this.canPlay) return;
    if (event instanceof MouseEvent && event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;
    if (this.animations.some((animation) => animation.playState === "running")) return;
    const angle = center(target).y < center(this.art).y ? 6 : -6;
    this.animations = [rotate(this.art, "head", [[0, 0], [.28, angle], [.7, angle], [1, 0]], 720)];
  };

  // A single greeting on intent. Nothing loops while the reader studies the chart.
  private greet = () => {
    if (!this.canPlay || !this.flight.hidden) return;
    this.stop();
    this.animations = greet(this.art, this.dog);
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
    const { poses, turns, pivot, duration } = profiles[this.dog];
    dog.style.transformOrigin = `${pivot}px 157px`;
    const master = dog.animate(poses.map(([offset, x, y, angle, height = 1, easing = "linear"]) => ({
      offset, easing, transform: `translate(${x}px, ${y}px) rotate(${angle}deg) scaleY(${height})`,
    })), duration);
    this.animations.push(master);
    for (const [part, track] of Object.entries(turns)) this.animations.push(rotate(this.art, part, track, duration));
    const beads = this.art.querySelector("[data-beads]");
    if (beads) this.animations.push(beads.animate([
      { offset: 0, transform: "translateX(0)" },
      { offset: .77, transform: "translateX(0)" },
      { offset: .85, transform: "translateX(13px)" },
      { offset: 1, transform: "translateX(0)" },
    ], duration));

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
