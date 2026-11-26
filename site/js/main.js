// EveryScreen website behaviour. Motion (motion.dev, MIT) does the animation.
(() => {
  const M = window.Motion;
  const root = document.documentElement;
  if (!M) {
    root.classList.remove("js");
    return;
  }
  window.__esReady = true;
  const { animate, inView, scroll, stagger } = M;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ease = [0.22, 1, 0.36, 1];
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ── colour swatches: CSS attr() where supported, otherwise set here ── */
  if (!CSS.supports("background", "attr(data-c type(<color>))")) {
    for (const sw of $$(".sw[data-c]")) sw.style.background = sw.dataset.c;
  }

  /* ── footer year ── */
  for (const el of $$("[data-year]")) el.textContent = String(new Date().getFullYear());

  /* ── nav gets a surface once you scroll ── */
  const nav = $("[data-nav]");
  const onScroll = () => nav?.classList.toggle("scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ── brand marquee: a second copy makes the loop seamless ── */
  const track = $(".marquee-track");
  if (track && !reduced) {
    for (const li of [...track.children]) {
      const copy = li.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      track.append(copy);
    }
  }

  /* ── device library tabs ── */
  const tabs = $$("[data-tabs] [role=tab]");
  const select = (tab) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute("aria-controls"));
      if (panel) panel.hidden = !on;
      if (on) syncMore();
      if (on && panel && !reduced) animate([...panel.children], { opacity: [0, 1], y: [8, 0] }, { duration: 0.4, delay: stagger(0.012), ease });
    }
  };
  // long lists start with 12 and a "Show all" button
  const more = $("[data-more]");
  const panels = $(".device-panels");
  const syncMore = () => {
    const panel = $(".device-list:not([hidden])");
    const n = panel ? panel.children.length : 0;
    if (!more || !panels) return;
    more.hidden = panels.classList.contains("open") || n <= 12;
    more.textContent = `Show all ${n}`;
  };
  more?.addEventListener("click", () => {
    panels.classList.add("open");
    syncMore();
  });
  syncMore();
  tabs.forEach((t, i) => {
    t.tabIndex = i === 0 ? 0 : -1;
    t.addEventListener("click", () => select(t));
    t.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!d) return;
      const next = tabs[(i + d + tabs.length) % tabs.length];
      next.focus();
      select(next);
    });
  });

  /* ── spotlight that follows the cursor on feature tiles ── */
  for (const tile of $$(".tile")) {
    tile.addEventListener("pointermove", (e) => {
      const r = tile.getBoundingClientRect();
      tile.style.setProperty("--mx", `${e.clientX - r.left}px`);
      tile.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  }

  /* ── "address bar" that follows clicks inside the device ── */
  const typer = $("[data-typer]");
  if (typer) {
    const urls = ["localhost:3000/pricing", "localhost:3000/account", "staging.myapp.dev/checkout", "myapp.dev/blog/launch"];
    let u = 0;
    const type = async () => {
      const next = urls[u++ % urls.length];
      if (reduced) {
        typer.textContent = next;
        return;
      }
      for (let n = typer.textContent.length; n >= 0; n--) {
        typer.textContent = typer.textContent.slice(0, n);
        await new Promise((r) => setTimeout(r, 18));
      }
      for (let n = 1; n <= next.length; n++) {
        typer.textContent = next.slice(0, n);
        await new Promise((r) => setTimeout(r, 45 + Math.random() * 40));
      }
    };
    let timer = 0;
    inView(typer, () => {
      timer = setInterval(type, 3200);
      return () => clearInterval(timer);
    });
  }

  /* ── recording timer ── */
  const rec = $("[data-rec]");
  if (rec) {
    let s = 0;
    inView(rec, () => {
      const t = setInterval(() => {
        s = (s + 1) % 3600;
        rec.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
      }, 1000);
      return () => clearInterval(t);
    });
  }

  /* ── stickers you can pick up and move ── */
  for (const el of $$("[data-sticker]")) {
    let start = null;
    let at = { x: 0, y: 0 };
    el.addEventListener("pointerdown", (e) => {
      start = { x: e.clientX - at.x, y: e.clientY - at.y };
      el.setPointerCapture(e.pointerId);
      el.classList.add("dragging");
      if (!reduced) animate(el, { scale: 1.15 }, { type: "spring", stiffness: 500, damping: 22 });
    });
    el.addEventListener("pointermove", (e) => {
      if (!start) return;
      at = { x: e.clientX - start.x, y: e.clientY - start.y };
      el.style.translate = `${at.x}px ${at.y}px`;
    });
    const drop = () => {
      if (!start) return;
      start = null;
      el.classList.remove("dragging");
      if (!reduced) animate(el, { scale: 1 }, { type: "spring", stiffness: 420, damping: 14 });
    };
    el.addEventListener("pointerup", drop);
    el.addEventListener("pointercancel", drop);
  }

  if (reduced) {
    root.classList.remove("js");
    return;
  }

  /* ── intro ── */
  animate("[data-intro]", { opacity: [0, 1], y: [28, 0], filter: ["blur(10px)", "blur(0px)"] }, { duration: 1, delay: stagger(0.09, { startDelay: 0.05 }), ease });

  const devs = $$("[data-dev]");
  const order = [".dev-mac", ".dev-ipad", ".dev-phone", ".dev-watch"].map((s) => $(s)).filter(Boolean);
  animate(order, { opacity: [0, 1], y: [90, 0], rotateX: [14, 0] }, { type: "spring", stiffness: 70, damping: 18, mass: 1, delay: stagger(0.12, { startDelay: 0.45 }) });

  $$("[data-sticker]").forEach((el, i) => {
    const hero = !!el.closest(".hero");
    const pop = () => animate(el, { opacity: [0, 1], scale: [0.2, 1] }, { type: "spring", stiffness: 260, damping: 13, delay: hero ? 0.9 + i * 0.12 : 0.15 });
    if (hero) pop();
    else inView(el, () => void pop(), { amount: 0.6 });
    // a slow idle float, different for each sticker
    animate(el, { y: [0, -8, 0] }, { duration: 4 + i * 0.7, repeat: Infinity, ease: "easeInOut", delay: 1.6 });
  });

  /* ── devices drift at different speeds as you scroll past ── */
  const stage = $("[data-stage]");
  if (stage) {
    const depth = { "dev-mac": -30, "dev-ipad": -70, "dev-phone": -130, "dev-watch": -170 };
    for (const el of devs) {
      const key = Object.keys(depth).find((k) => el.classList.contains(k));
      if (key) scroll(animate(el, { translate: ["0 0px", `0 ${depth[key]}px`] }, { ease: "linear" }), { target: stage, offset: ["start end", "end start"] });
    }
  }

  /* ── sections rise in as they come into view ── */
  inView("[data-reveal]:not(.tile, .steps > li)", (el) => void animate(el, { opacity: [0, 1], y: [36, 0] }, { duration: 0.9, ease }), { amount: 0.15 });
  // feature tiles and steps cascade instead of appearing all at once
  for (const group of [".bento", ".steps"]) {
    const g = $(group);
    if (!g) continue;
    inView(g, () => void animate([...g.children], { opacity: [0, 1], y: [40, 0], scale: [0.98, 1] }, { duration: 0.9, delay: stagger(0.08), ease }), { amount: 0.1 });
  }
})();
