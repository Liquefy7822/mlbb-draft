import { readFileSync } from "node:fs";
import { build, suggest, score, threats, lanesTaken } from "../score.js";
const H = build(JSON.parse(readFileSync(new URL("../data/heroes.json", import.meta.url))), JSON.parse(readFileSync(new URL("../data/synergy.json", import.meta.url))));
const id = n => H.findIndex(h => h.name === n);
const ok = (c, m) => { if (!c) { console.error("FAIL", m); process.exit(1); } };
ok(H.length === 134 && H[id("Aamon")].roles[0] === "Assassin" && H[id("Alice")].roles.join() === "Mage,Tank", "roles decode");
ok(H[id("Kimmy")].roles.join() === "Marksman,Mage", "Mk before M");
// Hanzo is Aamon's top counter, so against an enemy Aamon he should score well
const vsAamon = score(H, id("Hanzo"), [], [id("Aamon")]);
ok(vsAamon.score > 8 && vsAamon.why[0].text.startsWith("Counters Aamon"), "counter scored: " + JSON.stringify(vsAamon));
// Aamon into Hanzo is bad
ok(score(H, id("Aamon"), [], [id("Hanzo")]).score < 0, "weak-into scored");
// lane: with a Jungle ally, junglers lose points and the default list only shows open lanes
const s = suggest(H, [id("Ling")], [], []);
ok(s.every(p => H[p.id].lane !== "Jungle"), "open lanes only");
ok(suggest(H, [id("Ling")], [], [], "*").some(p => H[p.id].lane === "Jungle"), "any lane option");
ok(score(H, id("Hayabusa"), [id("Ling")], []).why.some(w => w.text === "Jungle is already taken"), "lane clash");
// synergy from both sources
ok(score(H, id("Floryn"), [id("Aamon")], []).why.some(w => w.text === "Works with Aamon"), "official synergy");
ok(score(H, id("Edith"), [id("Aamon")], []).why.some(w => w.kind === "duo"), "mlbbmeta duo");
// used heroes never suggested; threats skip used
const u = suggest(H, [id("Ling")], [id("Hanzo")], [id("Fanny")], "*");
ok(!u.some(p => [id("Ling"), id("Hanzo"), id("Fanny")].includes(p.id)), "excludes used");
ok(threats(H, [id("Ling")], new Set([id("Ling")]))[0].hits.includes("Ling"), "threats");
ok(lanesTaken(H, [id("Ling"), id("Hayabusa")]).size === 1, "lanes");
console.log("score ok");
