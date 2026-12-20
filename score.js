// Draft scoring: pure functions, shared by the page and the tests.
export const LANES = ["Exp", "Jungle", "Mid", "Gold", "Roam"];
const ROLE = {A: "Assassin", T: "Tank", F: "Fighter", M: "Mage", Mk: "Marksman", S: "Support"};
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const CAP = 12; // a few matchups are 20-40 pp; cap them so one pair can't decide the whole pick

// heroes.json rows: [name, roles, lane, icon, countered[[i,pp]], beats[[i,pp]], weak[i], strong[i], synergy[i]]
export function build(rows, meta) {
  const H = rows.map(([name, r, lane, icon, countered, beats, weak, strong, synergy], id) => ({
    id, name, lane, icon, roles: (r.match(/Mk|[ATFMS]/g) || []).map(k => ROLE[k]),
    countered: new Map(countered), beats: new Map(beats), weak: new Set(weak), strong: new Set(strong), synergy: new Set(synergy), duo: []
  }));
  const byKey = new Map(H.map(h => [norm(h.name), h.id]));
  for (const [k, list] of Object.entries(meta)) {
    const h = H[byKey.get(k)];
    if (h) h.duo = list.map(x => byKey.get(x)).filter(x => x !== undefined);
  }
  return H;
}

// Lanes already covered by a team: each hero takes its main lane; a clash pushes the later pick to "flex".
export function lanesTaken(H, team) {
  const taken = new Set();
  for (const id of team) if (!taken.has(H[id].lane)) taken.add(H[id].lane);
  return taken;
}

// How much candidate c helps, with the reasons why. Positive = good pick.
export function score(H, c, ally, enemy) {
  const h = H[c], why = [];
  let s = 0;
  const add = (v, text, kind) => { if (v) { s += v; why.push({v, text, kind}); } };
  for (const e of enemy) {
    const x = H[e];
    const theyLose = Math.min(x.countered.get(c) || 0, CAP);  // c is in e's "countered by" list
    const weBeat = Math.min(h.beats.get(e) || 0, CAP);       // e is in c's "favourable" list
    const weLose = Math.min(h.countered.get(e) || 0, CAP);   // e counters c
    const theyBeat = Math.min(x.beats.get(c) || 0, CAP);     // c is in e's "favourable" list
    const official = (x.weak.has(c) || h.strong.has(e) ? 2.5 : 0) - (h.weak.has(e) || x.strong.has(c) ? 2.5 : 0);
    const net = theyLose + weBeat + official - weLose - theyBeat;
    if (net > 0) add(net, `Counters ${x.name}${theyLose ? ` (${x.name} −${theyLose} pp)` : ""}`, "good");
    else if (net < 0) add(net, `Weak into ${x.name}${weLose ? ` (−${weLose} pp)` : ""}`, "bad");
  }
  for (const a of ally) {
    const x = H[a];
    const rank = Math.max(x.duo.indexOf(c), h.duo.indexOf(a));
    let v = rank >= 0 ? 3 - rank * 0.15 : 0;
    if (x.synergy.has(c) || h.synergy.has(a)) v += 2.5;
    if (v) add(Math.round(v * 10) / 10, `Works with ${x.name}`, "duo");
  }
  if (ally.length && ally.length < 5) {
    const taken = lanesTaken(H, ally);
    if (taken.has(h.lane)) add(-6, `${h.lane} is already taken`, "bad");
    else add(4, `Fills ${h.lane}`, "lane");
  }
  return {id: c, score: Math.round(s * 10) / 10, why: why.sort((p, q) => Math.abs(q.v) - Math.abs(p.v))};
}

export function suggest(H, ally, enemy, bans, lane = "") {
  const used = new Set([...ally, ...enemy, ...bans]);
  const open = lane === "" && ally.length ? LANES.filter(l => !lanesTaken(H, ally).has(l)) : null;
  return H.filter(h => !used.has(h.id) && (lane === "*" || (lane ? h.lane === lane : !open || open.includes(h.lane))))
    .map(h => score(H, h.id, ally, enemy))
    .sort((a, b) => b.score - a.score);
}

// Enemy heroes (picked or not) that beat the most of your picks: ban or watch them.
export function threats(H, ally, used) {
  return H.filter(h => !used.has(h.id)).map(h => {
    let s = 0; const hits = [];
    for (const a of ally) {
      const v = Math.min(H[a].countered.get(h.id) || 0, CAP) + (H[a].weak.has(h.id) ? 2.5 : 0);
      if (v) { s += v; hits.push(H[a].name); }
    }
    return {id: h.id, score: Math.round(s * 10) / 10, hits};
  }).filter(t => t.score > 0).sort((a, b) => b.score - a.score);
}
