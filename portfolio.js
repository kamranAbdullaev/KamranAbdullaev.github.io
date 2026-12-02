(() => {
  // Every project remains a regular, linkable article with or without JavaScript.
  const galleryLinks = Array.from(document.querySelectorAll(".project-tabs a"));
  const galleryPanels = galleryLinks.map(link => document.getElementById(link.hash.slice(1)));
  let galleryObserver;

  function markProject() {
    const readingLine = Math.min(innerHeight * .46, 270);
    let current = 0;
    for (let i = 1; i < galleryPanels.length; i++) {
      if (galleryPanels[i].getBoundingClientRect().top > readingLine + 1) break;
      current = i;
    }
    galleryLinks.forEach((link, i) => {
      if (i === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  }

  function watchGallery() {
    galleryObserver?.disconnect();
    // A narrow band under the sticky navigation catches arrivals from either direction.
    const line = Math.min(innerHeight * .46, 270);
    const lowerInset = Math.max(0, innerHeight - line - 2);
    galleryObserver = new IntersectionObserver(markProject, {
      rootMargin: '-' + line + 'px 0px -' + lowerInset + 'px 0px'
    });
    galleryPanels.forEach(panel => galleryObserver.observe(panel));
    markProject();
  }
  if (galleryLinks.length && "IntersectionObserver" in window) {
    watchGallery();
    for (const [i, link] of galleryLinks.entries()) {
      link.addEventListener("click", event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        const target = galleryPanels[i];
        if (location.hash !== link.hash) history.pushState(null, "", link.hash);
        if (event.detail === 0) target.focus({preventScroll: true});
        const inset = parseFloat(getComputedStyle(target).scrollMarginTop);
        const top = window.scrollY + target.getBoundingClientRect().top - inset;
        window.scrollTo({top, behavior: enabled ? "smooth" : "instant"});
      });
    }
    window.addEventListener("resize", watchGallery, {passive: true});
  }

  const scenes = Array.from(document.querySelectorAll("[data-scene]"));
  const sceneTimers = new Map();
  const completed = new WeakSet();
  const artSurfaces = document.querySelectorAll(".art-surface");
  let sceneObserver;
  let artObserver;

  function settleScene(scene) {
    clearTimeout(sceneTimers.get(scene));
    sceneTimers.delete(scene);
    scene.dataset.state = "settled";
    completed.add(scene);
    sceneObserver?.unobserve(scene);
  }

  function updateScene(entries) {
    for (const entry of entries) {
      const scene = entry.target;
      if (!enabled || completed.has(scene)) continue;
      if (!entry.isIntersecting) {
        if (scene.dataset.state === "playing") settleScene(scene);
        continue;
      }
      if (scene.dataset.state !== "waiting") continue;
      // Let a visible slice of the illustration enter before its movement starts.
      if (entry.intersectionRatio < .18 && entry.intersectionRect.height < Math.min(110, innerHeight * .2)) continue;
      scene.dataset.state = "playing";
      // The signal's moving tip and terminal glow are the longest entrance.
      const duration = scene.dataset.scene === "signal" ? 2100 : 1500;
      sceneTimers.set(scene, setTimeout(() => settleScene(scene), duration));
    }
  }

  async function prepareArtwork(surface) {
    // Each first-party cover has its own ID namespace and appears once per document.
    // The image supplies the accessible name and the intrinsic size in every state.
    const image = surface.querySelector("img");
    try {
      const response = await fetch(image.src, {mode: "same-origin"});
      if (!response.ok) return;
      const svg = new DOMParser().parseFromString(await response.text(), "image/svg+xml").documentElement;
      if (svg.localName !== "svg") return;
      svg.removeAttribute("role");
      svg.removeAttribute("aria-labelledby");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      svg.classList.add("kinetic-art");
      surface.append(document.importNode(svg, true));
      surface.setAttribute("data-enhanced", "");
    } catch {
      // The static cover stays in place when the enhanced artwork is unavailable.
    }
  }

  function watchScenes() {
    if (!("IntersectionObserver" in window)) return;
    if (!sceneObserver) {
      sceneObserver = new IntersectionObserver(updateScene, {threshold: [0, .06, .18]});
      artObserver = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting || !enabled) continue;
          artObserver.unobserve(entry.target);
          if (entry.target.dataset.requested) continue;
          entry.target.dataset.requested = "true";
          prepareArtwork(entry.target);
        }
      }, {rootMargin: "650px 0px"});
    }
    for (const scene of scenes) {
      if (completed.has(scene)) continue;
      scene.dataset.state = "waiting";
      sceneObserver.observe(scene);
    }
    for (const surface of artSurfaces) {
      if (!surface.dataset.requested) artObserver.observe(surface);
    }
  }

  function stopScenes() {
    sceneObserver?.disconnect();
    artObserver?.disconnect();
    for (const scene of scenes) {
      if (scene.dataset.state === "playing") settleScene(scene);
      else scene.removeAttribute("data-state");
    }
  }

  document.addEventListener("focusin", event => {
    const scene = event.target.closest("[data-scene]");
    if (scene) settleScene(scene);
  });

  const system = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const toggle = document.querySelector(".motion-switch");
  const opening = document.querySelector(".hero");
  const stage = document.querySelector(".horizon-stage");
  let story, storyLoad;
  let ring, ringLoad;
  let currentProgress = 0;
  let abandoned = false;
  const heroCopy = document.querySelector(".hero-inner");
  const workFrame = document.querySelector(".work-frame");
  const belt = document.querySelector(".tool-belt");
  const beltSwitch = document.querySelector(".belt-switch");
  const key = "kamran-portfolio-motion";
  let preference;
  let enabled = false;
  let frame = 0;
  let heroHeight = 1;
  let heroVisible = true;
  let beltVisible = false;
  let beltPaused = false;

  try { preference = localStorage.getItem(key); } catch { /* Storage is optional. */ }

  // The moving copy holds no links. Assistive technology reads the original list once.
  if (belt) {
    const duplicate = belt.firstElementChild.cloneNode(true);
    duplicate.setAttribute("aria-hidden", "true");
    belt.append(duplicate);
  }
  function syncBelt() {
    if (!belt) return;
    belt.dataset.playing = String(enabled && !beltPaused && beltVisible && !document.hidden);
    beltSwitch.hidden = !enabled;
    beltSwitch.setAttribute("aria-label", beltPaused ? "Play tools animation" : "Pause tools animation");
    beltSwitch.firstElementChild.textContent = beltPaused ? "▶" : "Ⅱ";
  }
  beltSwitch?.addEventListener("click", () => {
    beltPaused = !beltPaused;
    syncBelt();
  });
  document.addEventListener("visibilitychange", syncBelt);

  const light = document.createElement("div");
  light.className = "cursor-light";
  light.setAttribute("aria-hidden", "true");
  let pointerFrame = 0;
  let pointerX = 0;
  let pointerY = 0;
  function trackPointer(event) {
    if (event.pointerType === "touch") return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (pointerFrame) return;
    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = 0;
      light.style.transform = 'translate3d(' + pointerX + 'px,' + pointerY + 'px,0)';
      light.classList.add("visible");
    });
  }
  function hideLight() { light.classList.remove("visible"); }
  function syncPointer() {
    if (enabled && finePointer.matches) {
      if (!light.isConnected) document.body.append(light);
      window.addEventListener("pointermove", trackPointer, {passive:true});
      document.documentElement.addEventListener("pointerleave", hideLight);
      window.addEventListener("blur", hideLight);
    } else {
      window.removeEventListener("pointermove", trackPointer);
      document.documentElement.removeEventListener("pointerleave", hideLight);
      window.removeEventListener("blur", hideLight);
      cancelAnimationFrame(pointerFrame);
      pointerFrame = 0;
      hideLight();
      light.remove();
    }
  }

  function syncVisuals() {
    if (!stage || abandoned) return;
    if (enabled && !storyLoad) {
      storyLoad = import("./scroll-story.js").then(({createScrollStory}) => {
        if (abandoned) return;
        story = createScrollStory(document.querySelector("main"));
        story?.setEnabled(enabled);
      }).catch(() => { /* All sections remain in native document flow. */ });
    }
    story?.setEnabled(enabled);
    const running = enabled && heroVisible && !document.hidden;
    stage.classList.toggle("ring-in-view", running);
    if (!running) {
      ring?.pause();
      return;
    }
    if (ring) { ring.resume(); return; }
    if (!ringLoad && (window.WebGL2RenderingContext || window.WebGLRenderingContext)) {
      ringLoad = Promise.all([
        import("./assets/vendor/three-r134/three.module.min.js"),
        import("./hero-ring.js")
      ]).then(([THREE, {startRing}]) => {
        if (abandoned) return;
        ring = startRing(stage, THREE);
        ring?.setProgress(currentProgress);
        if (!enabled || !heroVisible || document.hidden) ring?.pause();
      }).catch(() => { /* The original copper horizon is the fallback. */ });
    }
  }
  document.addEventListener("visibilitychange", syncVisuals);
  window.addEventListener("pageshow", syncVisuals);
  window.addEventListener("pagehide", event => {
    ring?.pause();
    if (!event.persisted) {
      abandoned = true;
      ring?.dispose();
      story?.setEnabled(false);
    }
  });

  function drawScene() {
    frame = 0;
    const fraction = Math.max(0, Math.min(1, window.scrollY / heroHeight));
    currentProgress = fraction;
    ring?.setProgress(fraction);
    const mobile = window.innerWidth <= 720;
    const distance = mobile ? 42 : 100;
    heroCopy.style.transform = 'translate3d(0,' + (fraction * distance).toFixed(1) + 'px,0)';
    heroCopy.style.opacity = String(1 - Math.min(1, Math.max(0, (fraction - .09) / .75)));
    const displacement = (fraction * (mobile ? 64 : 118)).toFixed(1) + "px";
    stage.style.setProperty("--horizon-y", displacement);
    stage.style.setProperty("--horizon-roll", (fraction * 6).toFixed(2) + "deg");
    const tilt = (1 - fraction) * (mobile ? 3 : 9);
    workFrame.style.transform = 'perspective(1300px) rotateX(' + tilt.toFixed(2) + 'deg) scale(' + (.982 + fraction * .018).toFixed(4) + ')';
  }
  function requestScene() {
    if (!opening || !enabled || frame) return;
    frame = requestAnimationFrame(drawScene);
  }
  function onScroll() { if (heroVisible) requestScene(); }
  function measureScene() {
    if (opening) heroHeight = Math.max(1, opening.offsetHeight * .9);
    requestScene();
  }
  if ("IntersectionObserver" in window) {
    if (opening) new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      syncVisuals();
      requestScene();
    }).observe(opening);
    if (belt) new IntersectionObserver(([entry]) => {
      beltVisible = entry.isIntersecting;
      syncBelt();
    }).observe(belt);
  } else { beltVisible = true; }
  function applyMotion() {
    enabled = !system.matches && preference !== "off";
    document.documentElement.dataset.motion = enabled ? "on" : "off";
    if (toggle) {
      toggle.hidden = system.matches;
      toggle.setAttribute("aria-pressed", String(enabled));
    }
    syncPointer();
    syncBelt();
    syncVisuals();
    if (enabled) {
      if (opening) {
        window.addEventListener("scroll", onScroll, {passive: true});
        window.addEventListener("resize", measureScene, {passive: true});
        measureScene();
      }
      watchScenes();
    } else {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measureScene);
      cancelAnimationFrame(frame);
      frame = 0;
      for (const element of [heroCopy,workFrame]) element?.style.removeProperty("transform");
      heroCopy?.style.removeProperty("opacity");
      stage?.style.removeProperty("--horizon-y");
      stage?.style.removeProperty("--horizon-roll");
      currentProgress = 0;
      stopScenes();
    }
  }
  toggle?.addEventListener("click", () => {
    preference = enabled ? "off" : "on";
    try { localStorage.setItem(key, preference); } catch { /* Use the in-memory preference. */ }
    applyMotion();
  });
  system.addEventListener("change", applyMotion);
  finePointer.addEventListener("change", syncPointer);
  applyMotion();
})();
