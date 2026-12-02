// One marker follows the reading position down the page and into the contact illustration.
export function createScrollStory(main) {
  const projects = [...main.querySelectorAll(".project-panel")];
  const tools = main.querySelector(".tools-section");
  const about = main.querySelector(".about-section");
  const capabilities = main.querySelector(".capabilities");
  const contact = main.querySelector(".contact-shell");
  if (!projects.length || !tools || !about || !capabilities || !contact) return null;

  const skills = [...capabilities.querySelectorAll(".cap-card")];
  const sections = [main, ...projects, tools, about, capabilities, ...skills, contact];
  const signal = contact.querySelector(".contact-signal");
  const signalPath = signal?.querySelector("path[data-story-path]");
  const originalPath = signalPath?.getAttribute("d");
  const svgNamespace = "http://www.w3.org/2000/svg";
  const rail = document.createElement("div");
  rail.className = "story-rail";
  rail.setAttribute("aria-hidden", "true");
  rail.hidden = true;
  const svg = document.createElementNS(svgNamespace, "svg");
  svg.setAttribute("focusable", "false");
  const line = document.createElementNS(svgNamespace, "path");
  const stops = document.createElementNS(svgNamespace, "g");
  svg.append(line, stops);
  const bead = document.createElement("i");
  const orbit = document.createElement("span");
  orbit.className = "story-orbit";
  bead.append(orbit);
  rail.append(svg, bead);
  main.append(rail);

  let points = [];
  let signalSamples;
  let signalWidth = 0;
  let signalHeight = 0;
  let origin = 0;
  let limit = 0;
  let handoff = 0;
  let height = 0;
  let frame = 0;
  let dirty = true;
  let enabled = false;
  let previousA, previousB;
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(invalidate) : null;
  const clamp = value => Math.min(1, Math.max(0, value));

  function measure() {
    dirty = false;
    const mainBox = main.getBoundingClientRect();
    const first = projects[0].parentElement.getBoundingClientRect();
    const last = contact.getBoundingClientRect();
    const gutter = Math.max(8, Math.min(48, first.left - mainBox.left - 2));
    const railLeft = first.left - mainBox.left - gutter;
    const railTop = Math.max(0, first.top - mainBox.top);
    const railHeight = Math.max(1, last.bottom - mainBox.top - railTop);
    origin = railTop + mainBox.top + scrollY;
    height = document.documentElement.clientHeight;
    limit = Math.max(0, document.documentElement.scrollHeight - height);
    handoff = limit;
    rail.style.left = railLeft + "px";
    rail.style.top = railTop + "px";
    rail.style.width = gutter + "px";
    rail.style.height = railHeight + "px";
    svg.setAttribute("viewBox", "0 0 " + gutter + " " + railHeight);
    const compact = innerWidth <= 720;
    const route = [...projects, tools, about, ...(compact ? skills : [capabilities]), contact];
    points = [{x: gutter - 2, y: 0, node: projects[0]}];
    route.forEach((node, i) => {
      const box = node.getBoundingClientRect();
      points.push({
        node, x: gutter * (i % 2 === 0 ? .42 : .72),
        y: box.top - mainBox.top - railTop + box.height * .5
      });
    });

    const end = {node: contact, x: gutter, y: railHeight - 10};
    if (signalSamples?.length) {
      const box = signal.getBoundingClientRect();
      end.x = box.left - mainBox.left - railLeft;
      end.y = box.top - mainBox.top - railTop;
      signalWidth = box.width;
      signalHeight = box.height;
      // Keep the final sweep in view even on tall or very short viewports.
      const spaceBelow = document.documentElement.scrollHeight - (box.bottom + scrollY);
      handoff = Math.max(0, limit - Math.max(1, Math.min(height * .25, spaceBelow - 12)));
    }
    points.push(end);
    let curve = 'M' + points[0].x + ' 0';
    const dots = [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const third = (b.y - a.y) / 3;
      curve += ` C${a.x} ${a.y + third} ${b.x} ${b.y - third} ${b.x} ${b.y}`;
      const dot = document.createElementNS(svgNamespace, "circle");
      dot.setAttribute("cx", b.x);
      dot.setAttribute("cy", b.y);
      dot.setAttribute("r", compact ? 1.8 : 2.4);
      dots.push(dot);
    }
    line.setAttribute("d", curve);
    stops.replaceChildren(...dots);
  }

  function paint() {
    frame = 0;
    if (!enabled || document.hidden) return;
    if (dirty) measure();
    const end = points[points.length - 1];
    const approach = clamp(1 - (handoff - scrollY) / (height * .8));
    const extra = Math.max(0, end.y - (handoff + height * .55 - origin));
    const reading = scrollY + height * .55 - origin + extra * approach * approach;
    let i = 1;
    while (i < points.length - 1 && reading > points[i].y) i++;
    const a = points[i - 1], b = points[i];
    const t = clamp((reading - a.y) / Math.max(1, b.y - a.y));
    const blend = t * t * (3 - 2 * t);
    let x = a.x + (b.x - a.x) * blend;
    let y = a.y + (b.y - a.y) * t;
    let turn = (i - 1 + t) * 95;
    if (signalSamples?.length && scrollY >= handoff) {
      const progress = clamp((scrollY - handoff) / Math.max(1, limit - handoff));
      const eased = progress * progress * (3 - 2 * progress);
      const sample = eased * (signalSamples.length - 1);
      const n = Math.min(Math.floor(sample), signalSamples.length - 2);
      const u = sample - n;
      const from = signalSamples[n], to = signalSamples[n + 1];
      x = end.x + (from.x + (to.x - from.x) * u) * signalWidth;
      y = end.y + (from.y + (to.y - from.y) * u) * signalHeight;
      turn += eased * 160;
    }
    bead.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(1)}px,0)`;
    orbit.style.transform = `rotate(${turn.toFixed(1)}deg)`;
    if (previousA && previousA !== a.node && previousA !== b.node) clearLight(previousA);
    if (previousB && previousB !== a.node && previousB !== b.node) clearLight(previousB);
    previousA = a.node;
    previousB = b.node;
    if (a.node === b.node) {
      a.node.style.setProperty("--story-light", "1");
      a.node.style.removeProperty("--story-arc");
    } else {
      const arc = Math.sin(blend * Math.PI).toFixed(3);
      a.node.style.setProperty("--story-light", (1 - blend).toFixed(3));
      b.node.style.setProperty("--story-light", blend.toFixed(3));
      a.node.style.setProperty("--story-arc", "-" + arc);
      b.node.style.setProperty("--story-arc", arc);
    }
  }

  function clearLight(node) {
    node?.style.removeProperty("--story-light");
    node?.style.removeProperty("--story-arc");
  }
  function queue() {
    if (enabled && !document.hidden && !frame) frame = requestAnimationFrame(paint);
  }
  function invalidate() { dirty = true; queue(); }
  function setEnabled(value) {
    if (enabled === value) return;
    enabled = value;
    rail.hidden = !value;
    main.classList.toggle("story-active", value);
    if (value) {
      if (signalPath) {
        signalPath.setAttribute("d", signalPath.dataset.storyPath);
        if (!signalSamples) {
          const length = signalPath.getTotalLength();
          const box = signalPath.ownerSVGElement.viewBox.baseVal;
          signalSamples = Array.from({length: 97}, (_, i) => {
            const p = signalPath.getPointAtLength(length * i / 96);
            return {x: p.x / box.width, y: p.y / box.height};
          });
        }
      }
      dirty = true;
      for (const node of sections) observer?.observe(node);
      window.addEventListener("scroll", queue, {passive: true});
      window.addEventListener("resize", invalidate, {passive: true});
      window.addEventListener("pageshow", invalidate);
      document.addEventListener("visibilitychange", queue);
      queue();
    } else {
      signalPath?.setAttribute("d", originalPath);
      observer?.disconnect();
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", invalidate);
      window.removeEventListener("pageshow", invalidate);
      document.removeEventListener("visibilitychange", queue);
      cancelAnimationFrame(frame);
      frame = 0;
      clearLight(previousA);
      clearLight(previousB);
      previousA = previousB = undefined;
    }
  }

  return {setEnabled};
}
