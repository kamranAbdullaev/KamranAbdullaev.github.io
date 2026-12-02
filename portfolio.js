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
  const toggle = document.querySelector(".motion-switch");
  const horizon = document.querySelector(".horizon");
  const opening = document.querySelector(".hero");
  const key = "kamran-portfolio-motion";
  let preference;
  let enabled = false;
  let visible = true;
  let frame = 0;
  let reveals;

  try { preference = localStorage.getItem(key); } catch { /* Private browsing can disable storage. */ }

  function requestDepth() {
    if (!enabled || !visible || !horizon || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const drift = Math.min(39, Math.max(0, window.scrollY) * .075);
      horizon.style.transform = 'translate3d(0,' + drift.toFixed(1) + 'px,0)';
    });
  }
  if ("IntersectionObserver" in window) {
    if (opening) {
      const visibility = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        requestDepth();
      });
      visibility.observe(opening);
    }
    reveals = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (enabled && entry.isIntersecting) {
          entry.target.classList.add("just-arrived");
          reveals.unobserve(entry.target);
        }
      }
    }, {threshold: .12});
  }
  function applyMotion() {
    enabled = !system.matches && preference !== "off";
    document.documentElement.dataset.motion = enabled ? "on" : "off";
    if (toggle) {
      toggle.hidden = system.matches;
      toggle.setAttribute("aria-pressed", String(enabled));
    }
    if (enabled) {
      if (horizon) window.addEventListener("scroll", requestDepth, {passive: true});
      for (const element of document.querySelectorAll("[data-enter]:not(.just-arrived)")) reveals?.observe(element);
      requestDepth();
    } else {
      window.removeEventListener("scroll", requestDepth);
      cancelAnimationFrame(frame);
      frame = 0;
      if (horizon) horizon.style.removeProperty("transform");
      reveals?.disconnect();
    }
  }
  toggle?.addEventListener("click", () => {
    preference = enabled ? "off" : "on";
    try { localStorage.setItem(key, preference); } catch { /* Use the in-memory preference. */ }
    applyMotion();
  });
  system.addEventListener("change", applyMotion);
  applyMotion();
})();
