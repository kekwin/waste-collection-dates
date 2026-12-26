// KOPI af summer-hub/design/nede/sommer-nede.js – ret den i hub'en og kør `node scripts/sync-shared.mjs` dér.
// Ikoner: Font Awesome Free 5.15.4 by @fontawesome, https://fontawesome.com, CC BY 4.0
// Beskeden, når appen er stoppet eller ikke kan nås (Kewins valg, 26. december 2026: skitse E med teksterne fra C).
// Samme fil bruges to steder: på appens sider, hvor den holder øje og viser et kort oven på siden, og på sommer-nede.html, som
// sommer-nede-sw.js viser, når appen åbnes, mens den er stoppet. scripts/sync-shared.mjs sætter APP ind.
(() => {
  const APP = {"name":"Skraldetømning","version":"Skifter skraldepose","backup":"Skraldebilen er parkeret","color":"#14a38b","wait":"Den er klar igen om lidt.","offline":"Er du på nettet?","icon":["0 0 448 512","M32 464a48 48 0 0 0 48 48h288a48 48 0 0 0 48-48V128H32zm272-256a16 16 0 0 1 32 0v224a16 16 0 0 1-32 0zm-96 0a16 16 0 0 1 32 0v224a16 16 0 0 1-32 0zm-96 0a16 16 0 0 1 32 0v224a16 16 0 0 1-32 0zM432 32H312l-9.4-18.7A24 24 0 0 0 281.1 0H166.8a23.72 23.72 0 0 0-21.4 13.3L136 32H16A16 16 0 0 0 0 48v32a16 16 0 0 0 16 16h416a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16z"],"offlineIcon":["0 0 512 512","M304.083 405.907c4.686 4.686 4.686 12.284 0 16.971l-44.674 44.674c-59.263 59.262-155.693 59.266-214.961 0-59.264-59.265-59.264-155.696 0-214.96l44.675-44.675c4.686-4.686 12.284-4.686 16.971 0l39.598 39.598c4.686 4.686 4.686 12.284 0 16.971l-44.675 44.674c-28.072 28.073-28.072 73.75 0 101.823 28.072 28.072 73.75 28.073 101.824 0l44.674-44.674c4.686-4.686 12.284-4.686 16.971 0l39.597 39.598zm-56.568-260.216c4.686 4.686 12.284 4.686 16.971 0l44.674-44.674c28.072-28.075 73.75-28.073 101.824 0 28.072 28.073 28.072 73.75 0 101.823l-44.675 44.674c-4.686 4.686-4.686 12.284 0 16.971l39.598 39.598c4.686 4.686 12.284 4.686 16.971 0l44.675-44.675c59.265-59.265 59.265-155.695 0-214.96-59.266-59.264-155.695-59.264-214.961 0l-44.674 44.674c-4.686 4.686-4.686 12.284 0 16.971l39.597 39.598zm234.828 359.28l22.627-22.627c9.373-9.373 9.373-24.569 0-33.941L63.598 7.029c-9.373-9.373-24.569-9.373-33.941 0L7.029 29.657c-9.373 9.373-9.373 24.569 0 33.941l441.373 441.373c9.373 9.372 24.569 9.372 33.941 0z"]};
  const PAGE = document.documentElement.hasAttribute("data-nede");
  const LONG_MS = 5 * 60_000;
  const STOPPED = [502, 503, 504]; // svarene fra proxyen foran, når appens container er stoppet
  const realFetch = window.fetch.bind(window);

  if (!PAGE) {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "/sommer-nede.css";
    document.head.append(css);
  }

  /** "up": appen svarer. "stopped": proxyen svarer, men appen er stoppet. "gone": der er ingen forbindelse. */
  const check = async () => {
    if (navigator.onLine === false) return "gone";
    try {
      const r = await realFetch("/health", { cache: "no-store", signal: AbortSignal.timeout(5000) });
      return STOPPED.includes(r.status) ? "stopped" : "up";
    } catch {
      return "gone";
    }
  };

  const danishHour = () => Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Copenhagen" }).format(new Date()));
  const message = (state, since) => {
    const wait = PAGE ? "Siden åbner af sig selv om lidt." : APP.wait;
    if (state === "gone") return { kind: "gone", title: "Ingen forbindelse", text: APP.offline };
    if (Date.now() - since > LONG_MS) return { kind: "long", title: "Det trækker ud", text: `${APP.name} har været stoppet i over fem minutter.` };
    // Den natlige backup af alle apps kører kl. 3.
    if (danishHour() === 3) return { kind: "backup", title: APP.backup, text: `Serveren tager backup. Det varer cirka et minut. ${PAGE ? "" : wait}`.trim() };
    return { kind: "version", title: APP.version, text: `${APP.name} får nok en ny version. ${wait}` };
  };

  const SVG = "http://www.w3.org/2000/svg";
  const icon = ([viewBox, d]) => {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", viewBox);
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", d);
    svg.append(path);
    return svg;
  };
  const el = (tag, className, ...children) => {
    const node = document.createElement(tag);
    node.className = className;
    node.append(...children);
    return node;
  };

  // Kortet dækker siden; "Ok" (eller Esc) gør det til en lille besked nederst, der bliver, til appen svarer igen.
  let box = null;
  let shown = "";
  let small = false;
  const remove = () => {
    const old = box;
    box = null;
    shown = "";
    if (old?.open) old.close();
    old?.remove();
  };
  const show = (state, since) => {
    const m = message(state, since);
    const key = `${m.kind} ${small}`;
    if (box?.isConnected && shown === key) return;
    remove();
    shown = key;
    const next = el(PAGE ? "main" : small ? "div" : "dialog", small ? "nede nede-small" : "nede");
    next.dataset.kind = m.kind;
    next.style.setProperty("--nede-c", APP.color);
    next.style.setProperty("--nede-delay", `${since - Date.now()}ms`); // ringen og bjælken fortsætter fra samme sted
    const pic = el("div", "nede-icon", icon(m.kind === "gone" ? APP.offlineIcon : APP.icon));
    const title = el("h2", "nede-title", m.title);
    const text = el("p", "nede-text", m.text);
    box = next;
    if (small) {
      next.setAttribute("role", "status");
      next.append(pic, el("div", "nede-words", title, text), el("div", "nede-bar"));
      document.body.append(next);
      return;
    }
    title.id = "nede-title";
    next.setAttribute("aria-labelledby", title.id);
    next.append(el("div", "nede-ring", pic), title, text);
    document.body.append(next);
    if (PAGE) return;
    const ok = el("button", "nede-ok", "Ok");
    ok.type = "button";
    ok.addEventListener("click", () => next.close());
    next.append(ok);
    next.addEventListener("close", () => {
      if (box !== next) return; // lukket, fordi appen svarer igen
      small = true;
      show(state, since);
    });
    next.showModal();
    next.tabIndex = -1;
    next.focus(); // ellers får "Ok" en fokuskant, før nogen har rørt tastaturet
  };
  const hide = () => {
    remove();
    small = false;
  };

  let timer = 0;
  let busy = false;
  let fails = 0;
  let since = 0;
  let asked = PAGE; // har siden selv prøvet at hente noget, der fejlede?
  const plan = (ms) => { clearTimeout(timer); timer = setTimeout(look, ms); };
  async function look() {
    if (busy) return;
    if (document.visibilityState === "hidden") return; // visibilitychange starter igen
    busy = true;
    const state = await check();
    busy = false;
    if (state === "up") {
      if (PAGE) return location.reload();
      fails = 0;
      since = 0;
      asked = false;
      hide();
      return plan(20_000);
    }
    fails++;
    since ||= Date.now();
    // En telefon, der lige er vågnet, mangler forbindelsen et øjeblik: først ved gentagne fejl vises noget. En åben side, der bare læses,
    // forstyrres ikke af manglende forbindelse, før den selv prøver at hente noget.
    if (PAGE || (state === "stopped" && fails >= 2) || (state === "gone" && fails >= 3 && asked)) show(state, since);
    const age = Date.now() - since;
    plan(age < 60_000 ? 1500 : age < LONG_MS ? 5000 : 30_000);
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") plan(300); });

  if (PAGE) return void look();

  // Et kald fra siden, der fejler, giver et tjek med det samme i stedet for ved næste runde. Svaret til siden er uændret.
  window.fetch = async (...args) => {
    const suspect = () => { asked = true; if (!fails) plan(0); };
    let own = false;
    try { own = new URL(args[0] instanceof Request ? args[0].url : String(args[0]), location.href).origin === location.origin; } catch { /* fetch selv melder fejlen */ }
    try {
      const r = await realFetch(...args);
      if (own && STOPPED.includes(r.status)) suspect();
      return r;
    } catch (err) {
      if (own && err?.name !== "AbortError") suspect();
      throw err;
    }
  };
  plan(20_000);

  // Ikke i udvikling (samme regel som "Test data" i sommer-apps.js): Vite-apps deler port 5173 og ville få hinandens besked.
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const port = Number(location.port);
  if ("serviceWorker" in navigator && (!local || (port >= 3000 && port <= 3099))) {
    addEventListener("load", () => void navigator.serviceWorker.register("/sommer-nede-sw.js").catch(() => { /* siden virker uden */ }));
  }
})();
