(() => {
  const systemMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const toggle = document.querySelector(".motion-switch");
  const hero = document.querySelector(".hero");
  const pictures = document.querySelectorAll(".project-art");
  const storageKey = "kamran-portfolio-motion";
  let preference;
  let enabled = false;
  let heroVisible = true;
  let frame = 0;
  let reveals;

  try {
    preference = localStorage.getItem(storageKey);
  } catch {
    // The motion switch also works when browser storage is unavailable.
  }

  function drawParallax() {
    frame = 0;
    const offset = Math.min(Math.max(window.scrollY, 0) * .074, 34);
    hero.style.setProperty("--portrait-drift", offset.toFixed(2) + "px");
  }

  function requestParallax() {
    if (hero && heroVisible && enabled && !frame) {
      frame = requestAnimationFrame(drawParallax);
    }
  }

  if (hero && "IntersectionObserver" in window) {
    const heroObserver = new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
      requestParallax();
    });
    heroObserver.observe(hero);
  }

  if (pictures.length && "IntersectionObserver" in window) {
    reveals = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (isIntersecting && enabled) {
          target.classList.add("entering");
          reveals.unobserve(target);
        }
      }
    }, {threshold: .18});
  }

  function syncMotion() {
    enabled = !systemMotion.matches && preference !== "off";
    document.documentElement.dataset.motion = enabled ? "on" : "off";
    if (toggle) {
      toggle.hidden = systemMotion.matches;
      toggle.setAttribute("aria-pressed", String(enabled));
    }
    if (enabled) {
      if (hero) window.addEventListener("scroll", requestParallax, {passive: true});
      for (const picture of pictures) {
        if (!picture.classList.contains("entering")) reveals?.observe(picture);
      }
      requestParallax();
    } else {
      window.removeEventListener("scroll", requestParallax);
      cancelAnimationFrame(frame);
      frame = 0;
      reveals?.disconnect();
      hero?.style.removeProperty("--portrait-drift");
    }
  }

  toggle?.addEventListener("click", () => {
    preference = enabled ? "off" : "on";
    try {
      localStorage.setItem(storageKey, preference);
    } catch {
      // Keep the preference in memory for the current page.
    }
    syncMotion();
  });
  systemMotion.addEventListener("change", syncMotion);
  syncMotion();
})();
