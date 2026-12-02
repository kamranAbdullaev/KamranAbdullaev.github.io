(() => {
  const tabsBar = document.querySelector(".project-tabs");
  if (tabsBar) {
    const tabs = Array.from(tabsBar.querySelectorAll("[data-project]"));
    const panels = Array.from(document.querySelectorAll("[data-panel]"));

    function selectProject(index, moveFocus = false) {
      tabs.forEach((tab, i) => {
        const active = i === index;
        tab.tabIndex = active ? 0 : -1;
        tab.setAttribute("aria-selected", String(active));
        const panel = panels[i];
        panel.hidden = !active;
        panel.classList.toggle("switching", active && moveFocus);
      });
      if (moveFocus) tabs[index].focus({preventScroll: true});
    }

    tabsBar.setAttribute("role", "tablist");
    tabs.forEach((tab, i) => {
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-controls", panels[i].id);
      panels[i].setAttribute("role", "tabpanel");
      panels[i].setAttribute("aria-labelledby", tab.id);
      tab.addEventListener("click", () => selectProject(i, true));
      tab.addEventListener("keydown", event => {
        const target = {
          ArrowLeft: (i - 1 + tabs.length) % tabs.length,
          ArrowRight: (i + 1) % tabs.length,
          Home: 0,
          End: tabs.length - 1
        }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        selectProject(target, true);
      });
    });
    selectProject(0);
    tabsBar.hidden = false;
  }

  const system = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const toggle = document.querySelector(".motion-switch");
  const horizon = document.querySelector(".horizon");
  const opening = document.querySelector(".hero");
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
  let reveals;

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

  function drawScene() {
    frame = 0;
    const fraction = Math.max(0, Math.min(1, window.scrollY / heroHeight));
    const mobile = window.innerWidth <= 720;
    const distance = mobile ? 42 : 100;
    heroCopy.style.transform = 'translate3d(0,' + (fraction * distance).toFixed(1) + 'px,0)';
    heroCopy.style.opacity = String(1 - Math.min(1, Math.max(0, (fraction - .09) / .75)));
    horizon.style.transform = 'translate3d(0,' + (fraction * (mobile ? 64 : 118)).toFixed(1) + 'px,0) rotate(' + (fraction * 6).toFixed(2) + 'deg)';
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
      requestScene();
    }).observe(opening);
    if (belt) new IntersectionObserver(([entry]) => {
      beltVisible = entry.isIntersecting;
      syncBelt();
    }).observe(belt);
    reveals = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (enabled && entry.isIntersecting) {
          entry.target.classList.add("just-arrived");
          reveals.unobserve(entry.target);
        }
      }
    }, {threshold: .12});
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
    if (enabled) {
      if (opening) {
        window.addEventListener("scroll", onScroll, {passive: true});
        window.addEventListener("resize", measureScene, {passive: true});
        measureScene();
      }
      for (const element of document.querySelectorAll("[data-enter]:not(.just-arrived)")) reveals?.observe(element);
    } else {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measureScene);
      cancelAnimationFrame(frame);
      frame = 0;
      for (const element of [horizon,heroCopy,workFrame]) element?.style.removeProperty("transform");
      heroCopy?.style.removeProperty("opacity");
      reveals?.disconnect();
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
