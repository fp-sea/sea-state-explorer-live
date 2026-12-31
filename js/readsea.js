// Read the sea: judge height, period and wind from a moving sea, then see the true numbers. Page code.
import { parseAxes } from "./spectrum.js?v=20261231155655";
import { toSpectrum } from "./measured.js?v=20261231155655";
import { channelSea, ROWS } from "./channel.js?v=20261231155655";
import { makeField } from "./field.js?v=20261231155655";
import { Ocean } from "./ocean.js?v=20261231155655";
import { SeaVoice } from "./listen.js?v=20261231155655";
import { truth, timed, close, habit } from "./eye.js?v=20261231155655";
import { $, KT, ht, say, small, still, pageButtons } from "./seaview.js?v=20261231155655";
const file = (f) => fetch(new URL(f, import.meta.url)), axes = parseAxes((await (await file("example.spec")).text()).slice(0, 985)), day = (w) => new Intl.DateTimeFormat(undefined, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(w + "Z"));
// Every sea comes from a record: seven measured by buoys in December 2026, and the ʻAlenuihāhā buoy's typical sea at eight wind speeds.
const SEAS = [...(await (await file("seas.json")).json()).filter((c) => c.hs > .5).map((c) => ({ name: `buoy ${c.id}, ${day(c.when)}`, make: () => toSpectrum(c) })), ...ROWS.map((r) => ({ name: `the ʻAlenuihāhā Channel, typical in ${Math.round(r.ms * KT)} kt trade winds, 1985 to 1988`, make: () => channelSea(axes, r.ms) }))];
const KEY = "sse-eye"; let log = []; try { log = JSON.parse(localStorage.getItem(KEY)) || []; } catch {}
let ocean = null, F = null, now = null, T = null, left = [], taps = [], done = false, running = !still, dirty = true, seen = true, last = 0, slow = 0, count = 0, grab = null;
const sea = $("sea"), V = new SeaVoice({ waves: true, wind: true, boat: false }, false); V.vol = .6;
try { ocean = new Ocean(sea, { low: small }); ocean.setView("deck"); } catch (e) { say("seamsg", `The 3D sea can't be shown: ${e.message}.`); }

const paint = () => { $("eyeo").textContent = ht(+$("eye").value); $("kto").textContent = `${$("kt").value} kt`; $("mast").textContent = ht(4); const t = timed(taps); $("crests").textContent = !t.n ? "" : t.p ? `${t.p.toFixed(1)} s, from ${t.n} crests${t.n < 10 ? ". Keep going to 10." : ""}` : "Now the next one"; tell(); };
function next() {
  if (!ocean) return; if (!left.length) left = SEAS.map((_, i) => i).filter((i) => SEAS[i] !== now).sort(() => Math.random() - .5); now = SEAS[left.pop()];
  F = makeField(now.make(), { seed: 1 + Math.floor(Math.random() * 1e6) }); ocean.setLight(Math.random() < .3 ? "grey" : "day"); ocean.setField(F); F.spot = ocean.floatPos; T = truth(F); taps = []; done = false; $("eye").value = 2; $("kt").value = 12; ocean.eyeUp = 2; $("check").disabled = false; $("crest").disabled = false; dirty = true; paint();
}
const pc = (r) => { const d = Math.round((r - 1) * 100); return Math.abs(d) < 8 ? "about right" : `${Math.abs(d)}% ${d > 0 ? "high" : "low"}`; };
let mine = null;
function tell() {
  const H = habit(log); $("habit").textContent = H.h ? `Your last ${H.n} seas: height is typically ${pc(H.h)}${H.p ? `, period ${pc(H.p).replace("high", "long").replace("low", "short")}` : ""}. Kept on this device only.` : "";
  $("answer").hidden = !done; if (!done) return; const c = close(mine, T), row = (n, you, is, ok) => `<tr><th scope="row">${n}</th><td>${you}</td><td>${is}</td><td>${ok == null ? "" : ok ? "Close" : "Off"}</td></tr>`;
  $("answer").innerHTML = `<p>This was <b>${now.name}</b>.</p><table><tr><td></td><th scope="col">You</th><th scope="col">True</th><td></td></tr>${row("Height", ht(mine.h), ht(T.h), c.h)}${row("Period", mine.p ? `${mine.p.toFixed(1)} s` : "Not timed", `${T.p.toFixed(1)} s`, c.p)}${row("Wind", `${Math.round(mine.w * KT)} kt`, `${Math.round(T.w * KT)} kt`, c.w)}</table>${c.p === false ? `<p>${mine.p > T.p ? "Too long usually means a wave was skipped." : "Too short usually means small bumps were counted."}</p>` : ""}<p class="tap"><button id="show" type="button">Put my eye at the true height</button></p>`;
  $("show").onclick = () => { $("eye").value = T.h; ocean.eyeUp = T.h; dirty = true; $("eyeo").textContent = ht(T.h); };
}
$("eye").oninput = () => { if (ocean) ocean.eyeUp = +$("eye").value; dirty = true; $("eyeo").textContent = ht(+$("eye").value); }; $("kt").oninput = () => { $("kto").textContent = `${$("kt").value} kt`; };
$("crest").onclick = () => { if (!running) setRun(true); taps.push(ocean?.t ?? 0); paint(); };             // the sea's own clock, so a pause or a slow computer doesn't spoil the timing
$("check").onclick = () => { if (!F) return; const p = timed(taps); mine = { h: +$("eye").value, p: p.n >= 3 ? p.p : null, w: +$("kt").value / KT }; done = true; $("check").disabled = $("crest").disabled = true; log = [...log, [mine.h / T.h, mine.p && mine.p / T.p]].slice(-10); try { localStorage.setItem(KEY, JSON.stringify(log)); } catch {} tell(); };
$("next").onclick = next; $("wind").onclick = () => { if (F) { ocean.face(F.windFrom); dirty = true; } };
const setRun = (v) => { running = v; $("pause").textContent = v ? "Pause" : "Play"; }; setRun(running); $("pause").onclick = () => setRun(!running);
$("sound").hidden = !ocean; $("sound").onclick = async () => { if (V.on) V.stop(); else { try { await V.start(); setRun(true); } catch { V.on = false; } } $("sound").setAttribute("aria-pressed", V.on); };
sea.onpointerdown = (e) => { grab = [e.clientX, e.clientY]; sea.setPointerCapture(e.pointerId); }; sea.onpointerup = sea.onpointercancel = () => { grab = null; };
sea.onpointermove = (e) => { if (!grab || !ocean) return; const k = 1.1 / sea.clientHeight; ocean.yawOff = (ocean.yawOff || 0) - (e.clientX - grab[0]) * k; ocean.pitch = Math.max(-.6, Math.min(.6, ocean.pitch + (e.clientY - grab[1]) * k)); grab = [e.clientX, e.clientY]; dirty = true; };
new IntersectionObserver((x) => { seen = x.at(-1).isIntersecting; }).observe(sea); new ResizeObserver(() => { dirty = true; }).observe(sea);
requestAnimationFrame(function loop(t) {
  requestAnimationFrame(loop); const gap = t - last; last = t; if (!F || !(seen || V.on) || (!running && !dirty)) return; dirty = false; const dt = running ? Math.min(gap / 1000, .1) : 0; ocean.frame(dt);
  if (running && gap < 250) { slow += gap; if (++count === 45) { if (slow / count > 26 && ocean.scale > .8) ocean.scale *= .82; slow = count = 0; } } if (dt) V.follow(ocean);
});
pageButtons(paint); next(); paint();
if (location.search.includes("debug")) window.app = { ocean, next, SEAS, get F() { return F; }, get T() { return T; }, get now() { return now; } };
