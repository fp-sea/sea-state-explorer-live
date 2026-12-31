// The guide's listening box: four example seas with the same sound as the 3D pages. Nothing is drawn.
import { SeaVoice, switches, phonesButton } from "./listen.js?v=20261231155655"; import { parseAxes } from "./spectrum.js?v=20261231155655"; import { build } from "./parts.js?v=20261231155655"; import { makeField } from "./field.js?v=20261231155655"; import { whitecaps, foamLimit } from "./ocean.js?v=20261231155655"; import { BOATS, pace } from "./boat.js?v=20261231155655";
// height m, main period s, from (degrees), spread; wind kt from; the boat's course
const SEAS = { swell: [[[2, 15, 330, 15]], 4, 60, 130], wind: [[[1.2, 5, 60, 30]], 17, 60, 130], trade: [[[2, 7, 60, 30], [1, 13, 330, 15]], 20, 60, 110], gale: [[[6, 10, 60, 30]], 38, 60, 110] };
const $ = (id) => document.getElementById(id); let prefs = {}; try { prefs = JSON.parse(localStorage.getItem("prefs") || "{}") || {}; } catch {}
const save = (o) => { try { prefs = { ...JSON.parse(localStorage.getItem("prefs") || "{}"), ...o }; localStorage.setItem("prefs", JSON.stringify(prefs)); } catch {} };
const V = new SeaVoice(prefs.mix, !!prefs.phones), B = BOATS.ps37, sea = { t: 100, B, X: [0, 0], spot() { return this.X; }, bearing() { return this.boat.deg; } }; V.vol = prefs.vol ?? .6; let axes = null, now = "", last = 0;
async function choose(k) {
  axes ||= parseAxes((await (await fetch(new URL("example.spec", import.meta.url))).text()).slice(0, 985)); const [parts, kt, from, deg] = SEAS[k], F = makeField(build(axes, parts.map(([hs, tp, f, spread]) => ({ hs, tp, from: f, spread })), kt / 1.94384, from), { seed: 7 });
  Object.assign(sea, { field: F, limit: foamLimit(F, Math.min(whitecaps(F.wind) * .3, .12)), boat: { on: true, deg, speed: pace(F, B, deg) / 1.94384 } }); now = k; for (const b of $("hearseas").children) b.setAttribute("aria-pressed", b.dataset.k === k && V.on);
}
$("hearseas").onclick = async (e) => { const k = e.target.dataset.k; if (!k) return; if (V.on && k === now) { V.stop(); e.target.setAttribute("aria-pressed", false); return; } try { await V.start(); await choose(k); } catch { V.stop(); } last = performance.now(); };
setInterval(() => { if (!V.on || !sea.field) return; const n = performance.now(), dt = Math.min(.5, (n - last) / 1000), b = sea.boat.deg * Math.PI / 180; last = n; sea.t += dt; sea.X = [sea.X[0] + Math.sin(b) * sea.boat.speed * dt, sea.X[1] - Math.cos(b) * sea.boat.speed * dt]; V.follow(sea); }, 50);
switches($("hearparts"), V.mix, (mix) => save({ mix })); phonesButton($("hearparts"), V, (phones) => save({ phones })); $("hearvol").value = V.vol; $("hearvol").oninput = () => { V.vol = +$("hearvol").value; save({ vol: V.vol }); };
if (location.search.includes("debug")) window.voice = V;
