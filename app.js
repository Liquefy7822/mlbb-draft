import { build, suggest, threats, score, lanesTaken, LANES } from "./score.js";

const [rows, meta] = await Promise.all([fetch("data/heroes.json").then(r => r.json()), fetch("data/synergy.json").then(r => r.json())]);
const H = build(rows, meta);
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"})[c]);
const ROLES = ["Tank", "Fighter", "Assassin", "Mage", "Marksman", "Support"];
const MAX = {ally: 5, enemy: 5, ban: 10};

const S = {ally: [], enemy: [], ban: [], target: "ally", q: "", role: "", lane: "", pickLane: ""};
// Draft lives in the URL so a link reproduces it: #a=1,2&e=3&b=4
(function load() {
  const p = new URLSearchParams(location.hash.slice(1));
  for (const [k, side] of [["a", "ally"], ["e", "enemy"], ["b", "ban"]])
    S[side] = (p.get(k) || "").split(",").filter(Boolean).map(Number).filter((n, i, a) => Number.isInteger(n) && H[n] && a.indexOf(n) === i).slice(0, MAX[side]);
})();
const save = () => history.replaceState(null, "", "#" + new URLSearchParams({a: S.ally, e: S.enemy, b: S.ban}).toString().replace(/%2C/g, ","));

// Hero art from the MLBB Wiki (Fandom); paths are MediaWiki's md5 folders, worked out in data/heroes.json.
const WIKI = "https://static.wikia.nocookie.net/mobile-legends/images/";
const img = (h, kind = "icon") => {
  const [ih, ph, n] = h.icon.split("|"), d = kind === "icon" ? ih : ph;
  return `<img class="${kind}" src="${WIKI}${d[0]}/${d}/Hero${n}-${kind}.png/revision/latest/scale-to-width-down/${kind === "icon" ? 96 : 160}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'ini',textContent:'${esc(h.name).slice(0, 2)}'}))">`;
};
const used = () => new Set([...S.ally, ...S.enemy, ...S.ban]);
const sideOf = id => ["ally", "enemy", "ban"].find(k => S[k].includes(id));

function add(id, side = S.target) {
  const was = sideOf(id);
  if (was) S[was] = S[was].filter(x => x !== id);
  if (was !== side && S[side].length < MAX[side]) S[side].push(id);
  else if (was !== side) return flash(`${side === "ban" ? "Bans are" : "That team is"} full. Remove one first.`);
  render();
}
function flash(msg) { const t = $("#toast") || document.body.appendChild(Object.assign(document.createElement("div"), {id: "toast", role: "status"})); t.textContent = msg; t.className = "show"; clearTimeout(flash.t); flash.t = setTimeout(() => t.className = "", 1800); }

function slots(side) {
  const ids = S[side], n = MAX[side];
  return Array.from({length: n}, (_, i) => {
    const h = H[ids[i]];
    if (!h) return `<li class="slot empty"><button type="button" data-slot="${side}" aria-label="Add a hero to ${side === "ban" ? "bans" : side === "ally" ? "your team" : "enemy team"}">${side === "ban" ? "" : "+"}</button></li>`;
    return `<li class="slot"><button type="button" class="hero" data-info="${h.id}">${img(h)}<span>${esc(h.name)}</span>${side === "ban" ? "" : `<small>${h.lane}</small>`}</button><button type="button" class="rm" data-rm="${h.id}" aria-label="Remove ${esc(h.name)}">×</button></li>`;
  }).join("");
}

const reasons = why => why.slice(0, 4).map(w => `<span class="why ${w.kind}">${esc(w.text)}</span>`).join("");
function pickList(list, el, empty) {
  el.innerHTML = list.length ? list.map((p, i) => {
    const h = H[p.id];
    return `<li><button type="button" class="pick" data-add="${h.id}" title="Add ${esc(h.name)} to ${S.target === "ally" ? "your team" : S.target === "enemy" ? "enemy team" : "bans"}"><b class="rank">${i + 1}</b>${img(h)}<span class="pn"><strong>${esc(h.name)}</strong><small>${h.roles.join(" / ")} · ${h.lane}</small></span><span class="sc ${p.score > 0 ? "up" : p.score < 0 ? "down" : ""}">${p.score > 0 ? "+" : ""}${p.score}</span></button>${p.why ? `<div class="whys">${reasons(p.why)}</div>` : p.hits ? `<div class="whys"><span class="why bad">Beats ${esc(p.hits.join(", "))}</span></div>` : ""}<button type="button" class="more" data-info="${h.id}" aria-label="About ${esc(h.name)}">i</button></li>`;
  }).join("") : `<li class="none">${empty}</li>`;
}

function render() {
  save();
  $("#allySlots").innerHTML = slots("ally");
  $("#enemySlots").innerHTML = slots("enemy");
  $("#banSlots").innerHTML = slots("ban");
  const taken = lanesTaken(H, S.ally);
  $("#allyLanes").innerHTML = LANES.map(l => `<span class="ln ${taken.has(l) ? "on" : ""}">${l}</span>`).join("");
  document.querySelectorAll(".adding [data-target]").forEach(b => { b.classList.toggle("on", b.dataset.target === S.target); b.setAttribute("aria-checked", b.dataset.target === S.target); });

  const u = used();
  const picks = S.ally.length >= 5 ? [] : suggest(H, S.ally, S.enemy, S.ban, S.pickLane).slice(0, 8);
  pickList(picks, $("#picks"), S.ally.length >= 5 ? "Your team is full. Good luck!" : "No heroes left for that lane.");
  if (!S.ally.length && !S.enemy.length) $("#picks").insertAdjacentHTML("afterbegin", `<li class="none">Add enemy picks to see counters, or your own picks to see synergies. Until then, these are just in name order.</li>`);

  const w = [];
  for (const e of S.enemy) for (const a of S.ally) {
    const v = H[a].countered.get(e);
    if (v >= 3) w.push([v, `<b>${esc(H[e].name)}</b> counters your <b>${esc(H[a].name)}</b> (−${v} pp for ${esc(H[a].name)})`]);
  }
  const missing = LANES.filter(l => !taken.has(l));
  if (S.ally.length && S.ally.length < 5) w.push([0, `Still open: <b>${missing.join(", ")}</b>`]);
  const roles = new Set(S.ally.flatMap(a => H[a].roles));
  if (S.ally.length >= 3 && !roles.has("Tank") && !roles.has("Support")) w.push([0, "No Tank or Support yet. Your team may struggle to start fights or protect carries."]);
  if (S.ally.length >= 3 && !S.ally.some(a => H[a].roles.some(r => r === "Mage")) && !S.ally.some(a => H[a].roles.includes("Marksman"))) w.push([0, "No Mage or Marksman yet. Damage from range is thin."]);
  $("#warns").innerHTML = w.length ? w.sort((a, b) => b[0] - a[0]).map(x => `<li>${x[1]}</li>`).join("") : `<li class="none">Nothing to flag yet.</li>`;

  pickList(S.ally.length ? threats(H, S.ally, u).slice(0, 5) : [], $("#banIdeas"), "Add your picks to see who to ban.");

  const q = S.q.trim().toLowerCase();
  $("#grid").innerHTML = H.filter(h => (!q || h.name.toLowerCase().includes(q)) && (!S.role || h.roles.includes(S.role)) && (!S.lane || h.lane === S.lane))
    .map(h => { const side = sideOf(h.id); return `<button type="button" class="card ${side || ""}" data-add="${h.id}" data-info-alt="${h.id}" aria-pressed="${!!side}" title="${esc(h.name)}: ${h.roles.join(" / ")}, ${h.lane}">${img(h)}<span>${esc(h.name)}</span></button>`; }).join("") || `<p class="none">No heroes match.</p>`;
}

function info(id) {
  const h = H[id], list = (ids, cls = "") => ids.length ? ids.map(([i, v]) => `<button type="button" class="tag ${cls}" data-jump="${i}">${img(H[i])}${esc(H[i].name)}${v != null ? ` <em>${v} pp</em>` : ""}</button>`).join("") : `<span class="none">No data</span>`;
  const set = s => [...s].map(i => [i, null]);
  const vs = [...S.enemy, ...S.ally].length ? score(H, id, S.ally.filter(x => x !== id), S.enemy.filter(x => x !== id)) : null;
  $("#infoBody").innerHTML = `<div class="ih">${img(h, "portrait")}<div><h2>${esc(h.name)}</h2><p>${h.roles.join(" / ")} · ${h.lane}</p></div></div>
  ${vs ? `<h3>In this draft <span class="sc ${vs.score > 0 ? "up" : vs.score < 0 ? "down" : ""}">${vs.score > 0 ? "+" : ""}${vs.score}</span></h3><div class="whys">${reasons(vs.why) || `<span class="none">Neutral</span>`}</div>` : ""}
  <h3>Countered by <small>${esc(h.name)} loses this much win rate</small></h3><div class="tags">${list([...h.countered], "bad")}</div>
  <h3>Strong against <small>${esc(h.name)} gains win rate</small></h3><div class="tags">${list([...h.beats], "good")}</div>
  <h3>Works well with</h3><div class="tags">${list([...new Set([...h.synergy, ...h.duo.slice(0, 8)])].map(i => [i, null]), "duo")}</div>
  <h3>Moonton's advice</h3><p class="adv">Weak against ${set(h.weak).map(([i]) => esc(H[i].name)).join(", ") || "n/a"}. Strong against ${set(h.strong).map(([i]) => esc(H[i].name)).join(", ") || "n/a"}.</p>
  <div class="iact"><button type="button" class="ally" data-put="ally:${id}">Add to your team</button><button type="button" class="enemy" data-put="enemy:${id}">Add to enemy</button><button type="button" class="ban" data-put="ban:${id}">Ban</button><a href="https://mlbb.gg/counter/${h.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}" target="_blank" rel="noopener">Full guide on MLBB.GG ↗</a></div>`;
  if (!$("#info").open) $("#info").showModal();
}

$("#roleChips").innerHTML = ["", ...ROLES].map(r => `<button type="button" class="chip${r ? "" : " on"}" data-role="${r}">${r || "All roles"}</button>`).join("");
$("#laneChips").innerHTML = ["", ...LANES].map(l => `<button type="button" class="chip${l ? "" : " on"}" data-lane="${l}">${l || "All lanes"}</button>`).join("");

document.addEventListener("click", e => {
  const t = e.target.closest("button,a"); if (!t) return;
  const d = t.dataset;
  if (d.target) { S.target = d.target; render(); }
  else if (d.slot) { S.target = d.slot; render(); $("#q").focus(); }
  else if (d.rm) add(+d.rm, sideOf(+d.rm));
  else if (d.add) add(+d.add);
  else if (d.info) info(+d.info);
  else if (d.jump) info(+d.jump);
  else if (d.put) { const [side, id] = d.put.split(":"); add(+id, side); $("#info").close(); }
  else if (d.role !== undefined) { S.role = d.role; t.parentNode.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c === t)); render(); }
  else if (d.lane !== undefined) { S.lane = d.lane; t.parentNode.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c === t)); render(); }
});
document.addEventListener("contextmenu", e => { const c = e.target.closest("[data-info-alt]"); if (c) { e.preventDefault(); info(+c.dataset.infoAlt); } });
$("#q").addEventListener("input", e => { S.q = e.target.value; render(); });
$("#q").addEventListener("keydown", e => { if (e.key === "Enter") { const first = $("#grid [data-add]"); if (first) { add(+first.dataset.add); e.target.select(); } } });
$("#laneFilter").addEventListener("change", e => { S.pickLane = e.target.value; render(); });
$("#reset").addEventListener("click", () => { S.ally = []; S.enemy = []; S.ban = []; render(); });
$("#share").addEventListener("click", async () => { try { await navigator.clipboard.writeText(location.href); flash("Link copied"); } catch { flash("Copy the address bar to share this draft"); } });
$("#info").addEventListener("click", e => { if (e.target === $("#info")) $("#info").close(); });
render();
