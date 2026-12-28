"use strict";
{
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const GROUPS = [["all", "All 70"], ["modern", "Modern 50"], ["early", "Modernists 20"]];
const ROUND = 20, CHOICES = 5;

for (const a of ARTISTS) {
  a.works = a.works.map(([title, year, img, page, w, h, size], i) => ({
    artist: a, i, title, year, ratio: w / h || 1,
    full: encodeURI("https://uploads1.wikiart.org/" + img),
    small: encodeURI("https://uploads1.wikiart.org/" + img + ["", "!Large.jpg", "!Blog.jpg"][size]),
    card: encodeURI("https://uploads1.wikiart.org/" + img + (size === 1 ? "!Large.jpg" : "")),
    page: "https://www.wikiart.org" + page
  }));
}
const byId = Object.fromEntries(ARTISTS.map(a => [a.id, a]));
const inGroup = g => ARTISTS.filter(a => g === "all" || a.group === g);
const life = a => a.born ? (a.died ? `${a.born}–${a.died}` : `born ${a.born}`) : "identity unknown";

/* Saved on this device only. It works without storage too. */
const KEY = "art-cards";
let saved = { group: "all", hard: false, stats: {} };
try { saved = { ...saved, ...JSON.parse(localStorage.getItem(KEY)) }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };
/* An artist counts as known after the two most recent answers were right. */
const known = a => (saved.stats[a.id] || "").endsWith("11");

/* If a small picture fails, try the full one once. After that, call onDead. */
function guard(img, work, onDead) {
  img.onerror = () => {
    if (img.src !== work.full) img.src = work.full;
    else { img.onerror = null; onDead(); }
  };
}

/* ---------- Gallery ---------- */
let showGroup = "all";
$("gallery-group").innerHTML = GROUPS.map(([g, t]) => `<button data-g="${g}" aria-pressed="${g === "all"}">${t}</button>`).join("");

const HEADINGS = { modern: "Modern artists, 1945 to today", early: "Modernists of the early 20th century" };
const rowHtml = a => `<section class="artist" id="${a.id}">
  <div class="head"><div><h3>${esc(a.name)}</h3>
  <p class="meta">${esc(life(a))}. ${esc(a.movement)}. ${esc(a.country)}.</p><p>${esc(a.tip)}</p></div>
  <div class="arrows"><button data-dir="-1" aria-label="Scroll back through ${esc(a.name)}">←</button><button data-dir="1" aria-label="Scroll on through ${esc(a.name)}">→</button></div></div>
  <div class="strip" tabindex="0" aria-label="Works by ${esc(a.name)}">${a.works.map(w => `<figure style="--r:${w.ratio.toFixed(3)}">
    <button data-a="${a.id}" data-i="${w.i}"><img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(w.small)}" alt="${esc(w.title)}"></button>
    <figcaption>${esc(w.title)}${w.year ? ` <span>${w.year}</span>` : ""}</figcaption></figure>`).join("")}</div></section>`;

$("rows").innerHTML = ["modern", "early"].map(g => `<div data-group="${g}"><h2>${HEADINGS[g]}</h2>${inGroup(g).map(rowHtml).join("")}</div>`).join("");
$("index").innerHTML = ARTISTS.map(a => `<li data-id="${a.id}"><a href="#${a.id}">${esc(a.name)}</a></li>`).join("");
$("jump").innerHTML = `<option value="">Jump to an artist</option>` + ["modern", "early"].map(g =>
  `<optgroup label="${HEADINGS[g]}">${inGroup(g).map(a => `<option value="${a.id}">${esc(a.name)}</option>`).join("")}</optgroup>`).join("");

/* Lower case, no accents, one space before each word, so a search matches from the start of a word. */
const plain = s => " " + s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const rows = ARTISTS.map(a => ({
  a, el: $(a.id), li: document.querySelector(`#index [data-id="${a.id}"]`), name: plain(`${a.name} ${a.movement}`),
  figs: [...$(a.id).querySelectorAll("figure")].map((el, i) => ({ el, title: plain(a.works[i].title) }))
}));
for (const r of rows) r.el.querySelectorAll("img").forEach((img, i) => guard(img, r.a.works[i], () => { r.figs[i].el.remove(); }));

function filter() {
  const q = plain($("search").value).trimEnd();
  let any = false;
  for (const r of rows) {
    const nameHit = !q || r.name.includes(q);
    let hits = 0;
    for (const f of r.figs) { const on = nameHit || f.title.includes(q); f.el.hidden = !on; hits += on; }
    const on = (showGroup === "all" || r.a.group === showGroup) && hits > 0;
    r.el.hidden = r.li.hidden = !on;
    any ||= on;
  }
  document.querySelectorAll("#rows > div").forEach(d => { d.hidden = !d.querySelector(".artist:not([hidden])"); });
  $("none").hidden = any;
}
$("search").addEventListener("input", filter);
$("gallery-group").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  showGroup = b.dataset.g;
  for (const x of $("gallery-group").children) x.setAttribute("aria-pressed", x === b);
  filter(); scrollTo(0, 0);
});
$("jump").addEventListener("change", e => { if (e.target.value) location.hash = e.target.value; e.target.value = ""; });
$("rows").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.dir) { const s = b.closest(".artist").querySelector(".strip"); s.scrollBy({ left: b.dataset.dir * s.clientWidth * .85 }); }
  else openViewer(byId[b.dataset.a].works, +b.dataset.i);
});

const spy = new IntersectionObserver(es => {
  for (const e of es) if (e.isIntersecting) {
    document.querySelector("#index [aria-current]")?.removeAttribute("aria-current");
    const link = document.querySelector(`#index [data-id="${e.target.id}"] a`);
    link.setAttribute("aria-current", "true");
    const box = document.querySelector("aside"), y = link.offsetTop;
    if (y < box.scrollTop + 40 || y > box.scrollTop + box.clientHeight - 80) box.scrollTop = y - box.clientHeight / 2;
  }
}, { rootMargin: "-20% 0px -70% 0px" });
rows.forEach(r => spy.observe(r.el));

/* ---------- Large view ---------- */
let vList = [], vAt = 0;
function openViewer(list, at) { vList = list; vAt = at; drawViewer(); if (!$("viewer").open) $("viewer").showModal(); }
function drawViewer() {
  const w = vList[vAt], img = $("v-img");
  img.referrerPolicy = "no-referrer"; img.alt = w.title; img.src = w.full;
  $("v-cap").innerHTML = `<strong>${esc(w.title)}</strong>${w.year ? `, ${w.year}` : ""}. ${esc(w.artist.name)}. <a href="${esc(w.page)}" target="_blank" rel="noopener">See it on WikiArt</a>`;
  $("v-prev").disabled = vAt === 0; $("v-next").disabled = vAt === vList.length - 1;
}
const step = d => { if (vList[vAt + d]) { vAt += d; drawViewer(); } };
$("v-prev").onclick = () => step(-1);
$("v-next").onclick = () => step(1);
$("v-close").onclick = () => $("viewer").close();
$("viewer").addEventListener("click", e => { if (e.target === $("viewer")) $("viewer").close(); });
$("viewer").addEventListener("keydown", e => { if (e.key === "ArrowLeft") step(-1); if (e.key === "ArrowRight") step(1); });

/* ---------- Memory cards ---------- */
let round = null; // { cards: [{ work, options, picked }], at }

/* Artists you miss come up more often than artists you know. */
function drawArtists(pool, n) {
  const weight = a => known(a) ? 1 : (saved.stats[a.id] || "").endsWith("0") ? 5 : 3;
  return pool.map(a => [a, Math.random() ** (1 / weight(a))]).sort((x, y) => y[1] - x[1]).slice(0, n).map(x => x[0]);
}
/* Normal: up to two artists from the same movement. Hard: as many as the movement has. */
function optionsFor(artist, pool) {
  const others = shuffle(pool.filter(a => a !== artist));
  const near = others.filter(a => a.movement === artist.movement).slice(0, saved.hard ? CHOICES - 1 : 2);
  const era = others.filter(a => !near.includes(a) && (!saved.hard || a.group === artist.group));
  return shuffle([artist, ...near, ...era].slice(0, CHOICES));
}
const makeCard = (work, pool) => ({ work, options: optionsFor(work.artist, pool), picked: null });
const pickWork = a => a.works[Math.floor(Math.random() * a.works.length)];

function start(works) {
  const pool = inGroup(saved.group);
  works ||= drawArtists(pool, ROUND).map(pickWork);
  const wide = works.every(w => pool.includes(w.artist)) ? pool : ARTISTS;
  round = { cards: shuffle(works).map(w => makeCard(w, wide)), at: 0 };
  drawCard();
}
function preload(card) { if (card) { const i = new Image(); i.referrerPolicy = "no-referrer"; i.src = card.work.card; } }

function drawSetup() {
  round = null;
  const samples = shuffle(ARTISTS).slice(0, 12).map(pickWork);
  $("wall").innerHTML = `<div class="mosaic">${samples.map(w => `<img referrerpolicy="no-referrer" src="${esc(w.small)}" alt="">`).join("")}</div>`;
  $("wall").querySelectorAll("img").forEach((img, i) => guard(img, samples[i], () => img.remove()));
  const n = ARTISTS.filter(known).length;
  $("panel").innerHTML = `<h1>Who made it?</h1>
    <p style="margin:0 0 20px">You see a work and pick its artist from five names. A round has ${ROUND} cards.</p>
    <fieldset id="deck"><legend>Artists</legend><div class="pick">${GROUPS.map(([g, t]) =>
      `<label><input type="radio" name="deck" value="${g}" ${saved.group === g ? "checked" : ""}>${t}</label>`).join("")}</div></fieldset>
    <fieldset><div class="pick"><label><input type="checkbox" id="hard" ${saved.hard ? "checked" : ""}>Hard: offer artists with a similar style</label></div></fieldset>
    <div><button class="go" id="start">Start</button></div>
    ${Object.keys(saved.stats).length ? `<p>You know ${n} of 70 artists. An artist counts once you get it right twice in a row. <button class="ghost" id="reset" style="min-height:44px;margin-top:10px">Reset progress</button></p>` : ""}`;
  $("deck").onchange = e => { saved.group = e.target.value; save(); };
  $("hard").onchange = e => { saved.hard = e.target.checked; save(); };
  $("start").onclick = () => start();
  if ($("reset")) $("reset").onclick = e => {
    if (e.target.dataset.sure) { saved.stats = {}; save(); drawSetup(); }
    else { e.target.dataset.sure = 1; e.target.textContent = "Press again to erase it"; }
  };
}

function drawCard() {
  const card = round.cards[round.at], { work } = card;
  const img = new Image();
  img.referrerPolicy = "no-referrer"; img.alt = "The artwork to identify";
  guard(img, work, () => { // The picture is gone: swap in another work by the same artist.
    if (card.picked || round?.cards[round.at] !== card) return;
    card.work = work.artist.works[(work.i + 1) % work.artist.works.length]; drawCard();
  });
  img.onclick = () => { if (card.picked) openViewer([card.work], 0); };
  img.src = work.card;
  $("wall").replaceChildren(img);
  drawPanel();
  scrollTo(0, 0);
  preload(round.cards[round.at + 1]);
}

function drawPanel() {
  const card = round.cards[round.at], { work, picked, options } = card, a = work.artist;
  const right = round.cards.filter(c => c.picked === c.work.artist).length;
  const last = round.at === round.cards.length - 1;
  $("panel").innerHTML = `<div class="score"><span>Card ${round.at + 1} of ${round.cards.length}, ${right} right</span><button id="over">Start over</button></div>
    <div class="bar" aria-hidden="true">${round.cards.map((c, i) => `<i class="${c.picked ? (c.picked === c.work.artist ? "ok" : "no") : i === round.at ? "now" : ""}"></i>`).join("")}</div>
    <h1>${picked ? (picked === a ? "Right" : `No, it’s ${esc(a.name)}`) : "Who made this?"}</h1>
    <div class="opts">${options.map((o, i) => {
      const cls = !picked ? "" : o === a ? "ok" : o === picked ? "no" : "dim";
      return `<button data-i="${i}" class="${cls}" ${picked ? "disabled" : ""}><kbd>${i + 1}</kbd>${esc(o.name)}${cls === "ok" ? "<b>✓ Correct</b>" : cls === "no" ? "<b>✕ Your pick</b>" : ""}</button>`;
    }).join("")}</div>
    ${picked ? `<div class="told"><p><strong>${esc(work.title)}</strong>${work.year ? `, ${work.year}` : ""}</p><p>${esc(a.tip)}</p>
      <div class="acts"><button class="go" id="next">${last ? "See your result" : "Next card"}</button><a href="#${a.id}">More by ${esc(a.name)}</a></div></div>` : ""}`;
  $("over").onclick = () => { drawSetup(); $("start").focus({ preventScroll: true }); scrollTo(0, 0); };
  if (picked) { $("next").onclick = next; $("next").focus({ preventScroll: true }); if (innerWidth <= 900) $("next").scrollIntoView({ block: "nearest" }); }
}
$("panel").addEventListener("click", e => { const b = e.target.closest(".opts button"); if (b) answer(+b.dataset.i); });

function answer(i) {
  const card = round?.cards[round.at];
  if (!card || card.picked || !card.options[i]) return;
  card.picked = card.options[i];
  const id = card.work.artist.id;
  saved.stats[id] = ((saved.stats[id] || "") + (card.picked === card.work.artist ? "1" : "0")).slice(-6);
  save(); drawPanel();
}
function next() { if (++round.at < round.cards.length) drawCard(); else drawResult(); }

function drawResult() {
  const missed = round.cards.filter(c => c.picked !== c.work.artist), total = round.cards.length;
  round.done = true;
  $("wall").innerHTML = missed.length ? `<div class="missed"><h2>Cards you missed</h2><div>${missed.map((c, i) =>
    `<figure><button data-m="${i}" aria-label="Enlarge ${esc(c.work.title)}"><img referrerpolicy="no-referrer" src="${esc(c.work.small)}" alt=""></button><figcaption><strong>${esc(c.work.artist.name)}</strong><br>${esc(c.work.title)}<br><span>You said ${esc(c.picked.name)}</span></figcaption></figure>`).join("")}</div></div>`
    : `<p>You got every card right.</p>`;
  $("wall").querySelectorAll("[data-m]").forEach(b => b.onclick = () => openViewer(missed.map(c => c.work), +b.dataset.m));
  $("panel").innerHTML = `<p class="big">${total - missed.length}/${total}</p>
    <p>You know ${ARTISTS.filter(known).length} of 70 artists so far.</p>
    <div class="acts">${missed.length ? `<button class="go" id="again">Repeat the missed cards</button>` : ""}
    <button class="${missed.length ? "ghost" : "go"}" id="fresh">New round</button><button class="ghost" id="setup">Change artists</button></div>`;
  if (missed.length) $("again").onclick = () => start(missed.map(c => c.work));
  $("fresh").onclick = () => start();
  $("setup").onclick = drawSetup;
  scrollTo(0, 0);
}

addEventListener("keydown", e => {
  if ($("cards").hidden || $("viewer").open || !round || round.done || e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^[1-5]$/.test(e.key)) answer(e.key - 1);
  else if (e.key === "ArrowRight" && round.cards[round.at].picked) next();
});

/* ---------- Views: #gallery, #cards or #artist-id ---------- */
function route() {
  const h = location.hash.slice(1), quiz = h === "cards", artist = byId[h];
  $("gallery").hidden = quiz; $("cards").hidden = !quiz;
  document.body.classList.toggle("quiz", quiz);
  for (const v of ["gallery", "cards"]) { if ((v === "cards") === quiz) $("nav-" + v).setAttribute("aria-current", "page"); else $("nav-" + v).removeAttribute("aria-current"); }
  if ($("viewer").open) $("viewer").close();
  if (quiz) { if (!round) drawSetup(); scrollTo(0, 0); }
  else if (artist) {
    if ($(artist.id).hidden) { $("search").value = ""; $("gallery-group").firstElementChild.click(); }
    $(artist.id).scrollIntoView();
  } else scrollTo(0, 0);
}
addEventListener("hashchange", route);
route();
}
