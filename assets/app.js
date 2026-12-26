/* ACA public site — copy buttons and lightweight SVG schematic player. */
(() => {
  "use strict";

  /* ---------------------------------------------------------------------
     Copy-to-clipboard controls
     --------------------------------------------------------------------- */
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

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => legacyCopy(text),
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  document.querySelectorAll("[data-copy]").forEach((button) => {
    button.addEventListener("click", () => {
      const label = button.querySelector(".copy-label");
      copyText(button.dataset.copy || "").then((ok) => {
        if (label) label.textContent = ok ? "Copied" : "Copy failed";
        button.classList.toggle("is-copied", ok);
        window.clearTimeout(button._copyTimer);
        button._copyTimer = window.setTimeout(() => {
          if (label) label.textContent = "Copy";
          button.classList.remove("is-copied");
        }, 1800);
      });
    });
  });

  /* ---------------------------------------------------------------------
     Install platform tabs (macOS / Windows / Linux)
     --------------------------------------------------------------------- */
  document.querySelectorAll(".install-tabs").forEach((tablist) => {
    const tabs = [...tablist.querySelectorAll('[role="tab"]')];
    const select = (tab, focus) => {
      tabs.forEach((item) => {
        const active = item === tab;
        item.setAttribute("aria-selected", active ? "true" : "false");
        item.tabIndex = active ? 0 : -1;
        const panel = document.getElementById(item.getAttribute("aria-controls"));
        if (panel) panel.hidden = !active;
      });
      if (focus) tab.focus();
    };
    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => select(tab, false));
      tab.addEventListener("keydown", (event) => {
        let next = null;
        if (event.key === "ArrowRight") next = tabs[(index + 1) % tabs.length];
        else if (event.key === "ArrowLeft") next = tabs[(index - 1 + tabs.length) % tabs.length];
        else if (event.key === "Home") next = tabs[0];
        else if (event.key === "End") next = tabs[tabs.length - 1];
        if (next) {
          event.preventDefault();
          select(next, true);
        }
      });
    });
  });

  /* ---------------------------------------------------------------------
     Schematic player

     Each `.schematic` contains one inline SVG with elements tagged
     `data-steps="0,1"` (nodes, chips, flow paths). Steps light up matching
     elements with CSS transitions; `path[data-flow]` paths carry small
     packets that glide along the path using requestAnimationFrame. No
     layout properties are animated: only transforms, opacity, and SVG
     paint (stroke/fill).
     --------------------------------------------------------------------- */
  const SVG_NS = "http://www.w3.org/2000/svg";
  const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const packetColors = {
    amber: "#a15c07",
    green: "#18794e",
    default: "#2563eb",
  };

  class Schematic {
    constructor(root) {
      this.root = root;
      this.svg = root.querySelector(".schematic-svg");
      if (!this.svg) return;

      this.stepButtons = [...root.querySelectorAll("[data-schematic-step]")];
      this.animated = [...this.svg.querySelectorAll("[data-steps]")];
      this.flowPaths = [...this.svg.querySelectorAll("path[data-flow]")];
      this.captionTitle = root.querySelector("[data-caption-title]");
      this.captionText = root.querySelector("[data-caption-text]");
      this.progress = root.querySelector("[data-schematic-progress]");
      this.toggle = root.querySelector("[data-schematic-toggle]");
      this.prev = root.querySelector("[data-schematic-prev]");
      this.next = root.querySelector("[data-schematic-next]");
      this.duration = Number.parseInt(root.dataset.duration || "5000", 10);

      this.active = 0;
      this.paused = reduceQuery.matches;
      this.reduceMotion = reduceQuery.matches;
      this.visible = false;
      this.rafId = 0;
      this.elapsed = 0;
      this.clock = 0;
      this.lastTime = 0;

      this.raf = this.raf.bind(this);
      this.packetLayer = document.createElementNS(SVG_NS, "g");
      this.packetLayer.setAttribute("class", "s-packets");
      this.svg.appendChild(this.packetLayer);

      this.flows = this.flowPaths.map((path, index) => {
        let length = 0;
        try {
          length = path.getTotalLength();
        } catch {
          length = 0;
        }
        const tone = path.classList.contains("tone-amber")
          ? "amber"
          : path.classList.contains("tone-green")
            ? "green"
            : "default";
        const dots = [0, 1].map(() => {
          const circle = document.createElementNS(SVG_NS, "circle");
          circle.setAttribute("r", "4.2");
          circle.setAttribute("fill", packetColors[tone]);
          circle.setAttribute("opacity", "0");
          this.packetLayer.appendChild(circle);
          return circle;
        });
        return {
          path,
          length,
          dots,
          steps: this.stepsOf(path),
          phase: (index * 0.173) % 1,
          travel: clamp(length * 8, 1500, 3000),
        };
      }).filter((flow) => flow.steps.length > 0);

      this.root.classList.toggle("is-reduced", this.reduceMotion);
      if (this.toggle) this.toggle.hidden = this.reduceMotion;

      this.bindControls();
      this.bindVisibility();
      this.bindReducedMotion();
      this.updateControls();
      this.applyStep(0);
      this.paintPackets(false);
    }

    stepsOf(el) {
      const raw = el.dataset.steps || "";
      return raw
        .split(",")
        .map((part) => Number.parseInt(part.trim(), 10))
        .filter((value) => Number.isFinite(value));
    }

    bindControls() {
      this.stepButtons.forEach((button, index) => {
        button.addEventListener("click", () => this.selectStep(index));
      });

      if (this.toggle) {
        this.toggle.addEventListener("click", () => {
          if (this.reduceMotion) return;
          this.paused = !this.paused;
          this.updateControls();
          if (this.paused) {
            this.stop();
            this.paintPackets(false);
          } else {
            this.lastTime = performance.now();
            this.start();
          }
        });
      }

      if (this.prev) {
        this.prev.addEventListener("click", () => {
          const count = this.stepButtons.length;
          this.selectStep((this.active - 1 + count) % count);
        });
      }

      if (this.next) {
        this.next.addEventListener("click", () => {
          const count = this.stepButtons.length;
          this.selectStep((this.active + 1) % count);
        });
      }
    }

    bindVisibility() {
      if (!("IntersectionObserver" in window)) {
        this.visible = true;
        this.start();
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            this.visible = entry.isIntersecting;
            if (this.visible) {
              this.lastTime = performance.now();
              this.start();
            } else {
              this.stop();
            }
          });
        },
        { threshold: 0.22, rootMargin: "0px 0px -8% 0px" },
      );
      observer.observe(this.root);
    }

    bindReducedMotion() {
      const onChange = () => {
        this.reduceMotion = reduceQuery.matches;
        this.root.classList.toggle("is-reduced", this.reduceMotion);
        if (this.toggle) this.toggle.hidden = this.reduceMotion;
        if (this.reduceMotion) {
          this.paused = true;
          this.stop();
        }
        this.updateControls();
        this.paintPackets(false);
      };
      if (reduceQuery.addEventListener) {
        reduceQuery.addEventListener("change", onChange);
      } else if (reduceQuery.addListener) {
        reduceQuery.addListener(onChange);
      }
    }

    isPlaying() {
      return !this.paused && !this.reduceMotion && this.visible;
    }

    start() {
      if (!this.isPlaying() || this.rafId) return;
      this.lastTime = performance.now();
      this.rafId = window.requestAnimationFrame(this.raf);
    }

    stop() {
      if (this.rafId) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    }

    raf(now) {
      this.rafId = 0;
      if (!this.isPlaying()) return;
      const dt = Math.min(64, Math.max(0, now - this.lastTime));
      this.lastTime = now;
      this.elapsed += dt;
      this.clock += dt;

      if (this.elapsed >= this.duration) {
        this.elapsed = 0;
        const count = this.stepButtons.length;
        this.applyStep((this.active + 1) % count);
      }

      if (this.progress) {
        const fraction = clamp(this.elapsed / this.duration, 0, 1);
        this.progress.style.transform = `scaleX(${fraction.toFixed(4)})`;
      }
      this.paintPackets(false);
      this.rafId = window.requestAnimationFrame(this.raf);
    }

    selectStep(index) {
      this.paused = true;
      this.stop();
      this.applyStep(index);
      this.updateControls();
      this.paintPackets(false);
    }

    applyStep(index) {
      const count = this.stepButtons.length;
      this.active = clamp(index, 0, Math.max(0, count - 1));
      this.root.dataset.step = String(this.active);

      this.animated.forEach((el) => {
        const steps = this.stepsOf(el);
        if (!steps.length) return;
        const active = steps.includes(this.active);
        const last = Math.max(...steps);
        el.classList.toggle("is-active", active);
        el.classList.toggle("is-done", !active && last < this.active);
      });

      this.stepButtons.forEach((button, i) => {
        const active = i === this.active;
        button.classList.toggle("is-active", active);
        if (active) button.setAttribute("aria-current", "step");
        else button.removeAttribute("aria-current");
      });

      const button = this.stepButtons[this.active];
      if (button) {
        if (this.captionTitle) {
          this.captionTitle.textContent =
            button.dataset.title || button.textContent.trim();
        }
        if (this.captionText) {
          this.captionText.textContent = button.dataset.caption || "";
        }
      }

      this.elapsed = 0;
      if (this.progress) this.progress.style.transform = "scaleX(0)";
    }

    updateControls() {
      if (!this.toggle) return;
      const playing = !this.paused && !this.reduceMotion;
      this.toggle.textContent = playing ? "Pause" : "Play";
      this.toggle.setAttribute(
        "aria-label",
        playing ? "Pause animation" : "Play animation",
      );
    }

    paintPackets(forceStatic) {
      const staticOnly = forceStatic || !this.isPlaying();
      this.flows.forEach((flow) => {
        const active = flow.steps.includes(this.active);
        flow.dots.forEach((dot, i) => {
          if (!active || this.reduceMotion || flow.length <= 0) {
            dot.setAttribute("opacity", "0");
            return;
          }
          let t;
          if (staticOnly) {
            t = [0.34, 0.7][i];
          } else {
            t =
              ((this.clock / flow.travel + flow.phase + i * 0.5) % 1 + 1) % 1;
          }
          const point = flow.path.getPointAtLength(flow.length * t);
          dot.setAttribute(
            "transform",
            `translate(${point.x.toFixed(1)} ${point.y.toFixed(1)})`,
          );
          const fade = Math.pow(Math.sin(Math.PI * t), 0.55);
          dot.setAttribute("opacity", (0.92 * fade).toFixed(3));
        });
      });
    }
  }

  const schematics = [...document.querySelectorAll("[data-schematic]")].map(
    (root) => new Schematic(root),
  );

  document.addEventListener("visibilitychange", () => {
    schematics.forEach((schematic) => {
      if (!schematic || !schematic.svg) return;
      if (document.hidden) {
        schematic.stop();
      } else if (schematic.visible) {
        schematic.lastTime = performance.now();
        schematic.start();
      }
    });
  });
})();
