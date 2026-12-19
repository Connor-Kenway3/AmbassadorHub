"use strict";

// AmbassadorHub redesign (v13, push-ready).
// Data arrives from FastAPI/Jinja as window.programsData = { programs: [...] },
// in programs.json order. Display order is A-Z. The NEW badge shows only
// for listings whose date_added is within the last 10 days; after that it
// disappears on its own. Entries without date_added never show NEW.
const SOURCE = (window.programsData && window.programsData.programs) || [];
const ACTIVE = SOURCE.filter(
  (p) => !p.status || String(p.status).toLowerCase() === "active"
);
const NEW_WINDOW_MS = 10 * 24 * 60 * 60 * 1000;
const isNew = (p) => {
  const t = Date.parse(p.date_added || "");
  return Number.isFinite(t) && Date.now() - t < NEW_WINDOW_MS && Date.now() >= t;
};
const P = [...ACTIVE].sort((a, b) =>
  String(a.name).toLowerCase().localeCompare(String(b.name).toLowerCase())
);

const PER = 12;
const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let cat = "All";
let page = 1;
let lastOpener = null;

const esc = (s) =>
  String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));

// Only http(s) links ever reach an href/src, whatever ends up in programs.json.
const safeUrl = (u) => {
  try {
    const url = new URL(String(u || ""));
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
};

const catsOf = (p) =>
  (Array.isArray(p.category) ? p.category : [p.category]).filter(Boolean);

const CATS = [
  "All",
  "New",
  ...[...new Set(P.flatMap(catsOf))].sort((a, b) => a.localeCompare(b)),
];

$("liveCount").textContent = P.length;
$("pills").innerHTML = CATS.map(
  (c) =>
    `<button type="button" class="pill${c === cat ? " on" : ""}" data-c="${esc(c)}" aria-pressed="${c === cat}">${esc(c)}</button>`
).join("");

$("pills").addEventListener("click", (e) => {
  const b = e.target.closest("[data-c]");
  if (!b) return;
  cat = b.dataset.c;
  page = 1;
  document.querySelectorAll(".pill").forEach((x) => {
    const on = x.dataset.c === cat;
    x.classList.toggle("on", on);
    x.setAttribute("aria-pressed", String(on));
  });
  render();
});

function rows() {
  const q = $("q").value.trim().toLowerCase();
  return P.filter(
    (p) =>
      (cat === "All" || (cat === "New" ? isNew(p) : catsOf(p).includes(cat))) &&
      (!q ||
        String(p.name).toLowerCase().includes(q) ||
        catsOf(p).some((c) => c.toLowerCase().includes(q)) ||
        (p.details && p.details.description || "").toLowerCase().includes(q))
  );
}

function render() {
  const r = rows();
  const pages = Math.max(1, Math.ceil(r.length / PER));
  page = Math.min(page, pages);
  $("shown").textContent = r.length + " program" + (r.length === 1 ? "" : "s");

  $("list").innerHTML = r.length
    ? r
        .slice((page - 1) * PER, page * PER)
        .map((p) => {
          const logo = safeUrl(p.logo);
          const apply = safeUrl(p.details && p.details.apply_url);
          return `
<article class="row" data-id="${esc(p.id)}">
<div class="avatar">${esc(String(p.name || "?")[0])}${
            logo
              ? `<img src="${esc(logo)}" alt="" width="46" height="46" loading="lazy" onerror="this.remove()">`
              : ""
          }</div>
<div style="min-width:0"><button type="button" class="name" data-open="${esc(p.id)}">${esc(p.name)}${
            isNew(p) ? '<span class="new">NEW</span>' : ""
          }</button>
<div class="desc">${esc((p.details && p.details.description) || "")}</div></div>
<span class="cat">${esc(catsOf(p).join(" · ") || "Web3")}</span>
${
  apply
    ? `<a class="apply" href="${esc(apply)}" target="_blank" rel="noreferrer">Apply</a>`
    : "<span></span>"
}</article>`;
        })
        .join("")
    : `<div class="empty">No programs match “${esc($("q").value)}”. Clear the search and try again.</div>`;

  $("pager").innerHTML =
    pages > 1
      ? Array.from(
          { length: pages },
          (_, i) =>
            `<button type="button" class="${i + 1 === page ? "on" : ""}" data-p="${i + 1}" aria-label="Page ${i + 1}"${
              i + 1 === page ? ' aria-current="page"' : ""
            }>${i + 1}</button>`
        ).join("")
      : "";
}

$("list").addEventListener("click", (e) => {
  if (e.target.closest("a.apply")) return;
  const row = e.target.closest(".row");
  if (row) openModal(row.dataset.id, e.target.closest("[data-open]") || row);
});

$("pager").addEventListener("click", (e) => {
  const b = e.target.closest("[data-p]");
  if (!b) return;
  page = Number(b.dataset.p);
  render();
  $("programs").scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
});

$("q").addEventListener("input", () => {
  page = 1;
  render();
});

function openModal(id, opener) {
  const p = P.find((x) => x.id === id);
  if (!p) return;
  lastOpener = opener || null;
  const logo = safeUrl(p.logo);
  $("mAvatar").innerHTML = `<div class="avatar" style="width:56px;height:56px">${
    logo
      ? `<img src="${esc(logo)}" alt="" width="56" height="56" onerror="this.remove()">`
      : esc(String(p.name || "?")[0])
  }</div>`;
  $("mName").textContent = p.name;
  $("mDesc").textContent = (p.details && p.details.description) || "";

  const links = [
    ["mApply", p.details && p.details.apply_url],
    ["mAnn", p.details && p.details.announcement_url],
    ["mX", p.socials && p.socials.twitter],
  ];
  for (const [el, raw] of links) {
    const url = safeUrl(raw);
    $(el).href = url || "#";
    $(el).style.display = url ? "" : "none";
  }

  $("modal").classList.add("open");
  $("close").focus();
}

function closeModal() {
  if (!$("modal").classList.contains("open")) return;
  $("modal").classList.remove("open");
  if (lastOpener && document.contains(lastOpener)) lastOpener.focus();
  lastOpener = null;
}

$("close").addEventListener("click", closeModal);
$("modal").addEventListener("click", (e) => {
  if (e.target.id === "modal") closeModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
  const t = e.target;
  const typing =
    t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
  if (e.key === "/" && !typing && !$("modal").classList.contains("open")) {
    e.preventDefault();
    $("q").focus();
  }
});

render();

// Dot field, tacit.finance behaviour with dots instead of ASCII:
// faint ambient field, cursor starburst with a blank centre that stays
// while the cursor is still, click disc burst on empty background only.
// The starburst fades out when the cursor leaves the window, so no
// static blob is left behind.
(function dotField() {
  const canvas = $("dots");
  const ctx = canvas.getContext("2d");
  const GAP = 20;
  let W = 0;
  let H = 0;
  let mx = -9999;
  let my = -9999;
  let sx = -9999;
  let sy = -9999;
  let inside = false;
  let glow = 0;
  const ripples = [];

  function size() {
    const d = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * d;
    canvas.height = H * d;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(d, 0, 0, d, 0, 0);
    if (reducedMotion) draw(4000);
  }

  function draw(now) {
    const t = now * 0.001;
    // Smooth follow; glow eases toward its target instead of snapping,
    // and the target is 0 once the cursor leaves the window.
    sx += (mx - sx) * 0.12;
    sy += (my - sy) * 0.12;
    const target = inside && !reducedMotion ? 0.55 : 0;
    glow += (target - glow) * 0.06;

    for (let i = ripples.length - 1; i >= 0; i--) {
      if (now - ripples[i].t0 > 1500) ripples.splice(i, 1);
    }

    ctx.clearRect(0, 0, W, H);
    for (let gy = GAP / 2; gy < H; gy += GAP) {
      for (let gx = GAP / 2; gx < W; gx += GAP) {
        const wave = (Math.sin(gx * 0.012 + t * 0.7) + Math.cos(gy * 0.014 - t * 0.55)) / 2;
        let a = 0.045 + Math.max(0, wave) * 0.035;
        let r = 0.8 + Math.max(0, wave) * 0.35;

        const d = Math.hypot(gx - sx, gy - sy);
        const star = Math.max(0, 1 - d / 150);
        const s2 = star * star * (3 - 2 * star);
        const blank = Math.min(1, Math.max(0, (d - 18) / 30));
        a *= blank;
        a += s2 * 0.55 * glow * blank;
        r += s2 * 1.5 * glow * blank;

        for (const rp of ripples) {
          const age = (now - rp.t0) / 1500;
          const front = Math.min(1, age * 1.7) * 275;
          const rd = Math.hypot(gx - rp.x, gy - rp.y);
          const insideDisc = Math.max(0, 1 - rd / front);
          const edge = Math.max(0, 1 - Math.abs(rd - front * 0.82) / 60);
          const fade = Math.sin(Math.min(1, age) * Math.PI);
          a += (insideDisc * 0.28 + edge * edge * 0.6) * fade;
          r += (insideDisc * 0.7 + edge * 1.6) * fade;
        }

        if (a < 0.012) continue;
        ctx.beginPath();
        ctx.arc(gx, gy, r, 0, 6.2832);
        ctx.fillStyle = `rgba(130,170,255,${Math.min(a, 0.92)})`;
        ctx.fill();
      }
    }
  }

  size();
  window.addEventListener("resize", size);

  if (reducedMotion) return; // static ambient field only

  window.addEventListener("pointermove", (e) => {
    if (!inside) {
      // First entry: snap, so the starburst does not streak in from a corner.
      sx = e.clientX;
      sy = e.clientY;
    }
    inside = true;
    mx = e.clientX;
    my = e.clientY;
    glow = Math.min(1, glow + 0.25);
  });

  const leave = () => {
    inside = false;
  };
  document.documentElement.addEventListener("pointerleave", leave);
  window.addEventListener("blur", leave);

  window.addEventListener("pointerdown", (e) => {
    // Background only, like tacit: no burst when clicking rows,
    // buttons, links, search, or the modal sheet.
    if (e.target.closest("a, button, input, textarea, select, .row, .sheet")) return;
    ripples.push({ x: e.clientX, y: e.clientY, t0: performance.now() });
  });

  requestAnimationFrame(function loop(now) {
    if (!document.hidden) draw(now);
    requestAnimationFrame(loop);
  });
})();
