/* ACA site — motion, parallax, feature deck, and animated diagrams. */
(() => {
  "use strict";

  const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduceMotion = reduceQuery.matches;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  /* ----------------------------------------------------------------------
     Copy-to-clipboard
     ---------------------------------------------------------------------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => legacyCopy(text),
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    area.remove();
    return ok;
  }

  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", () => {
      const label = button.querySelector(".copy-label");
      copyText(button.dataset.copy || "").then((ok) => {
        if (label) {
          label.textContent = ok ? "Copied" : "Copy failed";
        }
        button.classList.toggle("is-copied", ok);
        window.clearTimeout(button._copyTimer);
        button._copyTimer = window.setTimeout(() => {
          if (label) label.textContent = "Copy";
          button.classList.remove("is-copied");
        }, 1800);
      });
    });
  });

  /* ----------------------------------------------------------------------
     Reveal on scroll
     ---------------------------------------------------------------------- */
  const revealEls = [...document.querySelectorAll(".reveal")];
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("in-view"));
  }

  /* ----------------------------------------------------------------------
     Animated steppers (HTN + Ledger)
     ---------------------------------------------------------------------- */
  function setupStepper(panel) {
    if (!panel) return;
    const kind = panel.dataset.anim;
    const stepButtons = [...panel.querySelectorAll(".step-btn")];
    const count = stepButtons.length;
    if (!count) return;

    const interval = Number.parseInt(panel.dataset.autoplay || "3000", 10);
    const toggle = panel.querySelector("[data-anim-toggle]");
    const ledgerCount = panel.querySelector("[data-ledger-count]");

    const htnNodeStep = {
      goal: 0,
      plan: 1,
      network: 2,
      investigate: 2,
      delegate: 2,
      ask: 2,
      guards: 3,
      verify: 4,
      recover: 5,
      synthesize: 6,
      answer: 6,
    };
    const htnEdgeStep = {
      "goal-plan": 0,
      "plan-network": 1,
      "investigate-verify": 2,
      "verify-synthesize": 4,
      "network-answer": 6,
    };
    const ledgerEntries = { e1: 0, e2: 0, e3: 0, e4: 2 };

    let index = reduceMotion ? count - 1 : 0;
    let paused = reduceMotion;
    let inView = false;
    let timer = null;

    function render() {
      panel.dataset.step = String(index);
      stepButtons.forEach((button, i) => {
        const active = i === index;
        button.classList.toggle("is-active", active);
        button.setAttribute("aria-current", active ? "step" : "false");
      });

      if (kind === "htn") {
        panel.querySelectorAll("[data-node]").forEach((node) => {
          const step = htnNodeStep[node.dataset.node];
          if (step === undefined) return;
          node.classList.toggle("is-active", index === step);
          node.classList.toggle("is-done", index > step);
        });
        panel.querySelectorAll("[data-edge]").forEach((edge) => {
          const step = htnEdgeStep[edge.dataset.edge];
          if (step === undefined) return;
          edge.classList.toggle("is-active", index === step);
          edge.classList.toggle("is-done", index > step);
        });
      }

      if (kind === "ledger") {
        if (ledgerCount) {
          ledgerCount.textContent = index >= 2 ? "E1–E4 · 1 stale" : "E1–E3";
        }
        const placeholder = panel.querySelector("[data-placeholder]");
        if (placeholder) {
          const showing = index < 2;
          placeholder.style.display = showing ? "" : "none";
        }
        panel.querySelectorAll("[data-entry]").forEach((entry) => {
          const step = ledgerEntries[entry.dataset.entry];
          if (step === undefined) return;
          const revealed = index >= step;
          entry.classList.toggle("is-revealed", revealed);
          entry.classList.toggle("is-waiting", !revealed);
        });
      }

      if (toggle) {
        toggle.textContent = paused ? "Play" : "Pause";
        toggle.setAttribute("aria-label", paused ? "Play animation" : "Pause animation");
      }
    }

    function clear() {
      if (timer) {
        window.clearInterval(timer);
        timer = null;
      }
    }

    function schedule() {
      clear();
      if (!inView || paused || count < 2) return;
      timer = window.setInterval(() => {
        index = (index + 1) % count;
        render();
      }, interval);
    }

    stepButtons.forEach((button, i) => {
      button.addEventListener("click", () => {
        index = i;
        paused = true;
        render();
        schedule();
      });
    });

    if (toggle) {
      toggle.addEventListener("click", () => {
        paused = !paused;
        render();
        schedule();
      });
    }

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            inView = entry.isIntersecting;
            schedule();
          });
        },
        { rootMargin: "-12% 0px -18% 0px", threshold: 0 },
      );
      observer.observe(panel);
    } else {
      inView = true;
      schedule();
    }

    render();
  }

  document.querySelectorAll("[data-anim]").forEach(setupStepper);

  /* ----------------------------------------------------------------------
     Feature deck: pinned horizontal scroll on desktop, stacked on mobile
     ---------------------------------------------------------------------- */
  const deck = document.querySelector("[data-deck]");
  const deckViewport = deck ? deck.querySelector("[data-deck-viewport]") : null;
  const deckTrack = deck ? deck.querySelector("[data-deck-track]") : null;
  const slides = deck ? [...deck.querySelectorAll(".feature-slide")] : [];
  const dotsContainer = deck ? deck.querySelector("[data-deck-dots]") : null;
  const deckBar = deck ? deck.querySelector("[data-deck-bar]") : null;
  const deckPrev = deck ? deck.querySelector("[data-deck-prev]") : null;
  const deckNext = deck ? deck.querySelector("[data-deck-next]") : null;
  const pinnedMedia = window.matchMedia("(min-width: 1041px)");

  let deckPinned = false;
  let activeSlide = -1;
  let stackedObserver = null;
  const dots = [];

  if (deck && deckTrack && deckViewport && dotsContainer && slides.length) {
    slides.forEach((slide, i) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "deck-dot";
      dot.setAttribute("aria-label", `Feature ${i + 1} of ${slides.length}`);
      dot.addEventListener("click", () => goToSlide(i));
      dotsContainer.appendChild(dot);
      dots.push(dot);
    });
  }

  function goToSlide(index) {
    if (!deck) return;
    const target = clamp(index, 0, slides.length - 1);
    const behavior = reduceMotion ? "auto" : "smooth";
    if (!deckPinned) {
      slides[target].scrollIntoView({ behavior, block: "center" });
      return;
    }
    const rect = deck.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    const maxScroll = Math.max(1, deck.offsetHeight - window.innerHeight);
    const y = top + (slides.length > 1 ? (target / (slides.length - 1)) * maxScroll : 0);
    window.scrollTo({ top: y, behavior });
  }

  if (deckPrev) deckPrev.addEventListener("click", () => goToSlide((activeSlide < 0 ? 0 : activeSlide) - 1));
  if (deckNext) deckNext.addEventListener("click", () => goToSlide((activeSlide < 0 ? 0 : activeSlide) + 1));

  function setStackedObserver() {
    if (deckPinned) {
      if (stackedObserver) {
        stackedObserver.disconnect();
        stackedObserver = null;
      }
      return;
    }
    if (stackedObserver || !("IntersectionObserver" in window) || !slides.length) return;
    stackedObserver = new IntersectionObserver(
      (entries) => {
        if (deckPinned) return;
        entries.forEach((entry) => {
          entry.target.classList.toggle("is-active", entry.isIntersecting);
        });
      },
      { rootMargin: "-18% 0px -18% 0px", threshold: 0.05 },
    );
    slides.forEach((slide) => stackedObserver.observe(slide));
  }

  function updateDeck() {
    if (!deck || !deckTrack || !deckViewport || !slides.length) return;

    if (!deckPinned) {
      setStackedObserver();
      return;
    }

    const rect = deck.getBoundingClientRect();
    const top = rect.top + window.scrollY;
    const height = deck.offsetHeight;
    const maxScroll = Math.max(1, height - window.innerHeight);
    const progress = clamp((window.scrollY - top) / maxScroll, 0, 1);
    const viewportWidth = deckViewport.clientWidth;
    const travel = (slides.length - 1) * viewportWidth;

    deckTrack.style.transform = `translate3d(${(-progress * travel).toFixed(2)}px, 0, 0)`;
    deck.style.setProperty("--progress", progress.toFixed(4));

    const barScale = clamp((progress * (slides.length - 1) + 1) / slides.length, 0, 1);
    if (deckBar) deckBar.style.transform = `scaleX(${barScale.toFixed(4)})`;

    const visible =
      window.scrollY + window.innerHeight > top + 1 && window.scrollY < top + height - 1;

    if (!visible) {
      if (activeSlide !== -1) {
        activeSlide = -1;
        slides.forEach((slide) => slide.classList.remove("is-active"));
        dots.forEach((dot) => {
          dot.classList.remove("is-active");
          dot.removeAttribute("aria-current");
        });
      }
      return;
    }

    const index = Math.round(progress * (slides.length - 1));
    if (index !== activeSlide) {
      activeSlide = index;
      slides.forEach((slide, i) => {
        slide.classList.toggle("is-active", i === index);
      });
      dots.forEach((dot, i) => {
        dot.classList.toggle("is-active", i === index);
        if (i === index) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
    }
  }

  function measureDeck() {
    if (!deck || !deckViewport || !deckTrack || !slides.length) return;
    const shouldPin = pinnedMedia.matches && !reduceMotion;
    if (shouldPin !== deckPinned) {
      deckPinned = shouldPin;
      deck.classList.toggle("is-pinned", deckPinned);
      if (deckPinned) {
        deck.style.height = `${slides.length * window.innerHeight}px`;
        activeSlide = -1;
        slides.forEach((slide) => slide.classList.remove("is-active"));
      } else {
        deck.style.height = "";
        deckTrack.style.transform = "";
        deck.style.removeProperty("--progress");
        deck.style.removeProperty("--deck-width");
        if (deckBar) deckBar.style.transform = "";
        activeSlide = -1;
        slides.forEach((slide) => slide.classList.remove("is-active"));
        dots.forEach((dot) => {
          dot.classList.remove("is-active");
          dot.removeAttribute("aria-current");
        });
      }
      setStackedObserver();
    }
    if (deckPinned) {
      deckViewport.style.setProperty("--deck-width", `${deckViewport.clientWidth}px`);
      deck.style.height = `${slides.length * window.innerHeight}px`;
    }
    updateDeck();
  }

  /* ----------------------------------------------------------------------
     Parallax, progress, nav and rail
     ---------------------------------------------------------------------- */
  const nav = document.getElementById("siteNav");
  const progressEl = document.getElementById("scrollProgress");
  const parallaxItems = [...document.querySelectorAll("[data-parallax]")];
  const railLinks = [...document.querySelectorAll(".side-rail a")];
  const sectionNodes = [
    { id: "top", el: document.getElementById("top") },
    { id: "htn", el: document.getElementById("htn") },
    { id: "ledger", el: document.getElementById("ledger") },
    { id: "features", el: document.getElementById("features") },
    { id: "install", el: document.getElementById("install") },
  ].filter((item) => item.el);

  function updateScrollUi() {
    const docHeight = document.documentElement.scrollHeight;
    const maxScroll = Math.max(1, docHeight - window.innerHeight);
    const progress = clamp(window.scrollY / maxScroll, 0, 1);
    if (progressEl) {
      progressEl.style.transform = `scaleX(${progress.toFixed(4)})`;
    }
    if (nav) {
      nav.classList.toggle("is-scrolled", window.scrollY > 24);
    }
  }

  function updateParallax() {
    if (reduceMotion) {
      parallaxItems.forEach((el) => el.style.removeProperty("--py"));
      return;
    }
    const centerScreen = window.innerHeight / 2;
    parallaxItems.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < -260 || rect.top > window.innerHeight + 260) return;
      const speed = Number.parseFloat(el.dataset.parallax || "0");
      const center = rect.top + rect.height / 2 - centerScreen;
      const py = -center * speed;
      el.style.setProperty("--py", `${py.toFixed(1)}px`);
    });
  }

  function updateActiveRail() {
    if (!railLinks.length) return;
    let active = "top";
    const marker = window.scrollY + window.innerHeight * 0.42;
    if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4) {
      active = "install";
    } else {
      for (const section of sectionNodes) {
        const top = section.el.getBoundingClientRect().top + window.scrollY;
        if (marker >= top) active = section.id;
      }
    }
    railLinks.forEach((link) => {
      link.classList.toggle("is-active", link.dataset.rail === active);
    });
  }

  let scrollScheduled = false;
  function onScroll() {
    if (scrollScheduled) return;
    scrollScheduled = true;
    window.requestAnimationFrame(() => {
      scrollScheduled = false;
      updateScrollUi();
      updateParallax();
      updateDeck();
      updateActiveRail();
    });
  }

  let resizeScheduled = false;
  function onResize() {
    if (resizeScheduled) return;
    resizeScheduled = true;
    window.requestAnimationFrame(() => {
      resizeScheduled = false;
      measureDeck();
      updateScrollUi();
      updateParallax();
      updateActiveRail();
    });
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });

  if (pinnedMedia.addEventListener) {
    pinnedMedia.addEventListener("change", measureDeck);
  } else if (pinnedMedia.addListener) {
    pinnedMedia.addListener(measureDeck);
  }

  reduceQuery.addEventListener("change", (event) => {
    reduceMotion = event.matches;
    measureDeck();
    updateScrollUi();
    updateParallax();
  });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      measureDeck();
      updateParallax();
    });
  }
  window.addEventListener("load", () => {
    measureDeck();
    updateScrollUi();
    updateParallax();
    updateActiveRail();
  });

  measureDeck();
  updateScrollUi();
  updateParallax();
  updateActiveRail();
})();
