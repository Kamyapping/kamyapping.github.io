// Kamyapping portfolio behaviour. Content lives in content.json (edited through Pages CMS).
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const src = p => (p || "").replace(/^\//, "");  // the editor saves "/assets/..."; relative paths work on any host

CONTENT.then(start)  // fetched in index.html
  .catch(err => console.error("content.json could not be read", err));

function start(C) {
const SITE = C.site, VIDEOS = C.videos || [], VIDEOS_SHOWN_FIRST = C.videos_shown_first || 8;
const CATEGORIES = C.categories || [], PHOTOS = C.photos || [], HEADSHOTS = C.headshots || [], SERVICES = C.services || [];

// ---------- links ----------
const mail = (subject) => `mailto:${SITE.email}?subject=${encodeURIComponent(subject)}`;
const LINKS = {
  email: mail("Collab with Kamyapping"),
  "email-rates": mail("Rates for a UGC collab"),
  instagram: SITE.instagram,
  tiktok: SITE.tiktok,
};
$$("[data-link]").forEach(a => { a.href = LINKS[a.dataset.link]; });
$$("[data-text=email]").forEach(el => { el.textContent = SITE.email; });

// ---------- phone menu ----------
const head = $(".site-head"), menuBtn = $(".menu-btn");
const setMenu = open => {
  head.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", open);
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
};
menuBtn.addEventListener("click", () => setMenu(!head.classList.contains("open")));
$$(".nav a").forEach(a => a.addEventListener("click", () => setMenu(false)));
addEventListener("keydown", e => { if (e.key === "Escape") setMenu(false); });
document.addEventListener("click", e => { if (!head.contains(e.target)) setMenu(false); });

// ---------- logo letters bounce ----------
const BOUNCE = [[0, -6], [-.06, 4], [.03, -3], [-.04, 6], [.05, -5], [-.03, 3], [.04, -6], [-.05, 5], [.02, -3], [-.03, 5]];
$$(".logo, .logo-big, .tabname, .logo-tiny").forEach(el => {
  const word = el.textContent;
  el.innerHTML = [...word].map((c, i) => `<span class="lt" aria-hidden="true" style="--ty:${BOUNCE[i % 10][0]};--r:${BOUNCE[i % 10][1]}deg">${c}</span>`).join("")
    + `<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">${word}</span>`;
});

// ---------- big logo: shrink to fit its column on small screens ----------
const big = $(".logo-big");
function fitLogo() {
  big.style.fontSize = "";
  const max = big.clientWidth, w = big.scrollWidth;
  if (w > max) big.style.fontSize = parseFloat(getComputedStyle(big).fontSize) * (max / w) * 0.97 + "px";
}
document.fonts.ready.then(fitLogo);
document.fonts.addEventListener("loadingdone", fitLogo);
addEventListener("resize", fitLogo);

// ---------- hero: headshots take turns in the frame ----------
const shuffle = $(".shuffle");
shuffle.innerHTML = HEADSHOTS.map((h, i) => `<img ${i ? "data-src" : "src"}="${src(h)}" alt="${i ? "" : "Kamya smiling"}"${i ? "" : ' class="on" fetchpriority="high"'}>`).join("");
if (!reduce) {
  const imgs = [...shuffle.children];
  let i = 0;
  // download one headshot ahead, starting once the page itself has loaded
  const loadNext = () => { const im = imgs[(i + 1) % imgs.length]; if (im.dataset.src) { im.src = im.dataset.src; delete im.dataset.src; } };
  document.readyState === "complete" ? loadNext() : addEventListener("load", loadNext);
  setInterval(() => {
    if (document.hidden) return;
    const was = imgs[i], next = imgs[(i + 1) % imgs.length];
    if (!next.complete || !next.naturalWidth) return;  // still downloading: keep the current photo
    was.classList.remove("on"); was.classList.add("out");
    setTimeout(() => was.classList.remove("out"), 1100);
    i = (i + 1) % imgs.length;
    imgs[i].classList.add("on");
    loadNext();
  }, 2800);
}

// ---------- my work: categories, 8 videos first, "Show more" ----------
const cats = $(".cats"), vids = $(".vids"), moreBtn = $(".more"), moreRow = $(".more-row");
const used = new Set(VIDEOS.map(v => v.category));
const catKey = c => String(CATEGORIES.indexOf(c));
cats.innerHTML = `<button class="cat" type="button" data-c="all" aria-pressed="true">All</button>`
  + CATEGORIES.filter(c => used.has(c)).map(c => `<button class="cat" type="button" data-c="${catKey(c)}" aria-pressed="false">${esc(c)}</button>`).join("");
vids.innerHTML = VIDEOS.map(v => {
  const ig = v.platform !== "tiktok", label = v.category || "";
  // no still picture? load just enough to show the first frame instead
  const media = v.poster ? `src="${src(v.video)}" data-poster="${src(v.poster)}" preload="none"` : `src="${src(v.video)}#t=0.1" preload="metadata"`;
  return `<article class="vid" data-c="${catKey(label)}"><div class="frame">
    <video ${media} muted loop playsinline aria-label="${esc(label)} video by Kamya"></video>
    <button class="snd" type="button" aria-label="Sound on" aria-pressed="false"><svg class="s-off" aria-hidden="true"><use href="#i-muted"/></svg><svg class="s-on" aria-hidden="true"><use href="#i-sound"/></svg></button></div>
    <div class="meta">${label ? `<b>${esc(label)}</b>` : ""}<a href="${esc(v.post || (ig ? SITE.instagram : SITE.tiktok))}" target="_blank" rel="noopener">View post <img src="assets/stk/${ig ? "ig" : "tt"}-red.webp" alt="on ${ig ? "Instagram" : "TikTok"}"></a></div></article>`;
}).join("");

// videos play only while on screen (saves battery and data on phones)
const onScreen = new Set();
const playIfReady = v => { if (onScreen.has(v) && !v.closest(".vid").hidden && !reduce) v.play().catch(e => { if (e.name === "NotAllowedError") v.parentElement.classList.add("blocked"); }); else v.pause(); };
$$(".vid video").forEach(v => v.addEventListener("playing", () => v.parentElement.classList.remove("blocked")));
// iPhones in Low Power Mode refuse autoplay until the visitor taps: the first tap anywhere starts every video
document.addEventListener("click", () => {
  if (!$(".frame.blocked")) return;
  $$(".vid video").forEach(v => { if (v.paused && !onScreen.has(v)) v.load(); });  // load() inside a tap lifts the block; preload="none" keeps it from downloading
  onScreen.forEach(playIfReady);
});
const vio = new IntersectionObserver(es => es.forEach(e => { e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target); playIfReady(e.target); }), { rootMargin: "100px" });
$$(".vid video").forEach(v => vio.observe(v));
// cover pictures download shortly before they scroll into view
const pio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.poster = e.target.dataset.poster; pio.unobserve(e.target); } }), { rootMargin: "800px" });
$$("video[data-poster]").forEach(v => pio.observe(v));

vids.addEventListener("click", e => {
  const f = e.target.closest(".frame"); if (!f) return;  // a tap anywhere on the video turns its sound on or off
  const b = f.querySelector(".snd"), v = f.querySelector("video");
  if (v.muted) $$(".vid video").forEach(o => { if (o !== v && !o.muted) { o.muted = true; o.closest(".frame").querySelector(".snd").setAttribute("aria-pressed", "false"); } }); // one sound at a time
  v.muted = !v.muted;
  if (!v.muted) { v.currentTime = 0; v.play().catch(() => {}); }  // heard from the beginning, not mid-sentence
  b.setAttribute("aria-pressed", String(!v.muted));
  b.setAttribute("aria-label", v.muted ? "Sound on" : "Sound off");
});

let cat = "all", open = false;
function paintVideos() {
  let n = 0;
  $$(".vid").forEach(el => {
    const match = cat === "all" || el.dataset.c === cat;
    el.hidden = !(match && (open || cat !== "all" || n < VIDEOS_SHOWN_FIRST));
    if (match) n++;
    playIfReady(el.querySelector("video"));
  });
  moreRow.hidden = cat !== "all" || VIDEOS.length <= VIDEOS_SHOWN_FIRST;
  moreBtn.textContent = open ? "Show fewer videos" : `Show more videos (${VIDEOS.length - VIDEOS_SHOWN_FIRST})`;
  moreBtn.setAttribute("aria-expanded", open);
}
moreBtn.addEventListener("click", () => {
  open = !open; paintVideos();
  if (!open) $("#videos").scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
});
cats.addEventListener("click", e => {
  const b = e.target.closest(".cat"); if (!b) return;
  $$(".cat").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  cat = b.dataset.c; paintVideos();
});
paintVideos();

// ---------- brands: a logo picture, or the brand's name until there is one ----------
$(".logos").innerHTML = (C.brands || []).map(b => `<div class="logo-tile${b.shape === "circle" ? " circle" : ""}"${b.background ? ` style="background:${esc(b.background)}"` : ""}>${b.logo ? `<img src="${src(b.logo)}" alt="${esc(b.name)}" loading="lazy">` : `<span>${esc(b.name)}</span>`}</div>`).join("");

// ---------- numbers: TikTok on one side, Instagram on the other; a screenshot or typed-in figures ----------
// not lazy: their height sets the section's height, so loading late would make the page jump
$$(".strips").forEach(col => {
  const ig = col.dataset.p === "instagram", mine = (C.numbers || []).filter(n => (n.platform !== "tiktok") === ig);
  col.innerHTML = `<h3><img src="assets/stk/${ig ? "ig" : "tt"}-red.webp" alt="" width="26" height="26">${ig ? "Instagram" : "TikTok"}</h3>` + mine.map(n => `<figure class="strip">${n.screenshot
    ? `<img class="shot" src="${src(n.screenshot)}" alt="${esc([n.label, n.value].filter(Boolean).join(": "))}" fetchpriority="low">`
    : `<div class="ig-line"><span class="lbl">${esc(n.label)}<small>${esc(n.detail)}</small></span><b>${esc(n.value)}</b></div>`}${n.caption ? `<figcaption>${esc(n.caption)}</figcaption>` : ""}</figure>`).join("");
});

// ---------- about: alphabet beads ----------
$(".beads").innerHTML = [..."KAMYA"].map(c => `<span class="bead" aria-hidden="true">${c}</span>`).join("") + '<span class="bead h" aria-hidden="true">♥</span>';

// ---------- photo wall: a strip that drifts, drag or use the arrows ----------
{
  const track = $(".track"), holder = track.querySelector(".track-cards");
  holder.innerHTML = PHOTOS.map(p => `<div class="card"><div class="polaroid"><img data-src="${src(p)}" alt="" decoding="async"></div></div>`).join("");
  const cards = [...holder.children], n = cards.length, pics = cards.map(c => c.querySelector("img"));
  let offset = 0, target = null, paused = false, drag = null, last = performance.now(), spacing = 230, visible = false;
  const measure = () => { spacing = cards[0].offsetWidth * 0.92; };
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (visible) {
      if (target !== null) {
        offset += (target - offset) * Math.min(1, dt * 7);
        if (Math.abs(target - offset) < 0.5) { offset = target; target = null; }
      } else if (!paused && !drag && !reduce) offset += 42 * dt;
      const total = n * spacing, half = track.clientWidth / 2;
      cards.forEach((el, i) => {
        let pos = ((i * spacing - offset) % total + total) % total;
        if (pos > total / 2) pos -= total;
        const ad = Math.abs(pos) / spacing;
        // each photo downloads just before it drifts into view
        if (Math.abs(pos) < half + spacing * 2 && pics[i].dataset.src) { pics[i].src = pics[i].dataset.src; delete pics[i].dataset.src; }
        const tilt = (ad > 0.3 ? ((i * 5) % 9) - 4 : 0) * Math.min(1, ad);
        el.style.transform = `translateX(${pos}px) scale(${Math.max(0.55, 1 - ad * 0.14)}) rotate(${tilt}deg)`;
        el.style.zIndex = 400 - Math.round(ad * 10);
        el.style.visibility = Math.abs(pos) > half + spacing ? "hidden" : "visible";
      });
    }
    requestAnimationFrame(frame);
  };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { rootMargin: "800px" }).observe(track);
  measure(); requestAnimationFrame(frame);
  addEventListener("resize", measure);
  // mouse only: a finger never "leaves", which would stop the wall for good
  track.addEventListener("pointerenter", e => { paused = e.pointerType === "mouse"; });
  track.addEventListener("pointerleave", () => { paused = false; });
  $$(".arr").forEach(b => b.addEventListener("click", () => {
    const base = target ?? Math.round(offset / spacing) * spacing;
    target = base + Number(b.dataset.d) * spacing;
  }));
  track.addEventListener("pointerdown", e => { drag = { x: e.clientX, o: offset }; target = null; track.setPointerCapture(e.pointerId); });
  track.addEventListener("pointermove", e => { if (drag) offset = drag.o - (e.clientX - drag.x); });
  const end = () => { if (drag) { target = Math.round(offset / spacing) * spacing; drag = null; } };
  track.addEventListener("pointerup", end); track.addEventListener("pointercancel", end);
}

// ---------- services in a circle around "What can I do for you?" ----------
{
  const cando = $(".cando"), phone = matchMedia("(max-width:760px)");
  const place = () => {
    cando.querySelectorAll(".sv").forEach(e => e.remove());
    const rx = phone.matches ? 25 : 27, ry = phone.matches ? 39 : 38, step = 360 / SERVICES.length;
    cando.insertAdjacentHTML("beforeend", SERVICES.map((s, i) => {
      const a = (-90 + i * step) * Math.PI / 180, c = Math.cos(a);
      // side labels grow outward from their point so they never cover the heading
      const align = c > 0.3 ? "left" : c < -0.3 ? "right" : "center";
      return `<span class="sv" style="--x:${(50 + rx * c).toFixed(1)}%;--y:${(50 + ry * Math.sin(a)).toFixed(1)}%;--tx:${(-50 * (1 - c)).toFixed(0)}%;--rot:${((i * 7) % 9) - 4}deg;text-align:${align}"${Math.abs(c) > 0.8 ? "" : " data-nw"}>${esc(s)}</span>`;
    }).join(""));
  };
  place(); phone.addEventListener("change", place);
}

// ---------- badge swings more when touched ----------
{
  const badge = $(".badge");
  const wiggle = () => { badge.classList.remove("wiggle"); void badge.offsetWidth; badge.classList.add("wiggle"); };
  badge.addEventListener("mouseenter", wiggle); badge.addEventListener("click", wiggle);
  badge.addEventListener("animationend", e => { if (e.animationName === "wiggle") badge.classList.remove("wiggle"); });
}

// ---------- moving strip: every service ----------
{ const one = ["Skincare", "Makeup", ...SERVICES].map(s => `<span>${esc(s)}</span><em>✦</em>`).join(""); $(".marquee div").innerHTML = one + one; }

// ---------- below the footer phones show the page colour: match the footer there ----------
new IntersectionObserver(es => document.documentElement.classList.toggle("at-end", es[0].isIntersecting)).observe($(".foot"));
} // start
