// The boat moving along a map. Page code, shared by the channel and Northwest maps; the sums are in instruments.js.
// While the 3D sea runs, she creeps along at true speed: the same movement as in the 3D view, plus the current. "Sail on" speeds up the map only, one second to ten minutes.
// PHYSICS: movement over the ground is her own plus the current. SIMPLIFIED: sailing on, her speed comes from her polars for the wind the models give there, less what the waves take, read again every hour of sailing; leeway only turns her bow; no gusts, and near land she stops.
import { $, KT, ht, compass } from "./seaview.js?v=20261231155655";
import { apart, boatMark, ground, onLand, onward, shifted } from "./instruments.js?v=20261231155655";
const HR = 36e5, FAST = 600, CLEAR = .3;                                  // FAST: seconds sailed in one second. CLEAR: how close to land she stops, nautical miles
// host: on() is a boat on this map; key() the place and time chosen; at() → { lat, lon, t }; land() the coastline; mark() → { deg, speed, cur } in the sea on screen; polar: her speed from her polars in another sea (seaview.js);
// sea(t, p) → a promise of { F, hs, cur } or { why }; clock(t) moves the map's time; arrive(p, t) loads the sea there; scale() pixels to a degree of latitude; redraw().
export function voyage(ocean, host) {
  const row = document.createElement("div"); row.className = "sailon"; row.hidden = true; row.innerHTML = `<button id="sailon" type="button">Sail on</button><span hidden><button type="button" data-by="-10" aria-label="Turn 10 degrees to port">−10°</button> <button type="button" data-by="10" aria-label="Turn 10 degrees to starboard">+10°</button></span><p id="sailnote" class="note"></p>`; $("hour").parentNode.after(row); const b = row.firstChild, words = row.lastChild, helm = row.querySelector("span"); helm.onclick = (e) => { const by = e.target.dataset.by; if (by) document.querySelector(`.turns [data-by="${by}"]`)?.click(); };      // the same steering as under the picture, beside the map while she sails
  let key = null, p = null, t = 0, t0 = 0, nm = 0, track = [], fast = false, V = null, ask = null, soon = null, why = "", drawn = null, told = 0, last = 0, trip = 0;
  const begin = () => { fast = false; trip++; key = host.key(); const a = host.at(); p = { lat: a.lat, lon: a.lon }; t = t0 = a.t; nm = 0; track = [p]; V = ask = soon = null; why = ""; drawn = p; tell(); };
  const sync = () => { const on = host.on(); row.hidden = !on; if (!on) { if (fast) stop(); key = null; return false; } if (key !== host.key()) begin(); return true; };
  const blocked = (deg, cur, v) => { const g = ground(deg, v, cur); if (g.cog === null) return false; const k = g.cog * Math.PI / 180, m = CLEAR * 1852, a = shifted(p, m * Math.sin(k), m * Math.cos(k)); return onLand(host.land(), a); };
  function move(q) { nm += apart(p, q); p = q; if (apart(track.at(-1), p) > .05) { track.push(p); if (track.length > 4000) track = track.filter((_, i) => i % 2 === 0 || i === track.length - 1); } }
  function tell() {
    b.textContent = fast ? "Stop" : "Sail on"; b.setAttribute("aria-pressed", fast); helm.hidden = !fast; const min = Math.floor((t - t0) / 6e4), took = min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`, m = host.mark(), gone = min >= 1 ? `${took}, ${nm.toFixed(1)} nm sailed. ` : "";
    if (fast) { const g = V?.speed && ground(m.deg, V.speed, V.cur); words.textContent = !g ? "Loading the wind, waves and current…" : `${gone}${V.motor ? "Too close to the wind to sail, so she motors: " : "By her polars, "}${(V.speed * KT).toFixed(1)} kt through the water${V.cur ? `, ${(g.sog * KT).toFixed(1)} over the ground` : ", no current counted"}. Wind ${Math.round(V.F.wind * KT)} kt from ${compass(V.F.windFrom)}, seas ${ht(V.hs)}.${t - V.t >= 1.5 * HR ? " Waiting for the forecast…" : ""}`; }
    else words.textContent = `${why ? `${why} ` : ""}${gone}${why ? "" : `She moves at true speed. Sail on makes 1 second ${FAST / 60} minutes on this map; the 3D sea stays in real time.`}`;
  }
  function stop(reason = "") { if (!fast) return; fast = false; trip++; ask = soon = null; why = reason; tell(); if (t - t0 > 1000) { host.arrive({ ...p }, t); key = host.key(); } host.redraw(); }
  const rate = (deg) => Object.assign(V, { deg, set: host.polar.key(), speed: host.polar.speed(V.F, V.cur), motor: host.polar.motors(V.F, V.cur) });
  // The sea an hour on. The one after is fetched early, so she seldom waits.
  function look() {
    if (ask) return; const mine = trip, T = t, get = (s, q) => host.sea(s, q); ask = (soon ?? Promise.resolve()).then(() => get(T, { ...p })).then((q) => { if (mine !== trip) return; ask = null; if (q.why) return stop(q.why); V = { ...q, t: T }; rate(host.mark().deg); host.clock(T); key = host.key(); tell(); soon = get(T + 2 * HR, { ...p }).then(() => {}, () => {}); }, (e) => { if (mine !== trip) return; console.warn(e); stop("The forecast didn't load, so she stopped."); });
  }
  function sail(secs) {                                                   // one screen refresh of sailing on, in steps of a minute at most
    if (!V) return look(); if (t - V.t >= HR) look(); if (!fast) return;
    while (secs > 0 && t - V.t < 1.5 * HR) { const q = Math.min(60, secs); secs -= q; const { deg } = host.mark(); if (V.deg !== deg || V.set !== host.polar.key()) rate(deg); if (blocked(deg, V.cur, V.speed)) return stop("Land close ahead, so she stopped. Turn her away and sail on."); move(onward(p, deg, V.speed, V.cur, q)); t += q * 1000; }
  }
  const seen = () => { if (!drawn || apart(drawn, p) / 60 * host.scale() > .5) { drawn = p; host.redraw(); } const now = performance.now(); if (now - told > (fast ? 250 : 1000)) { told = now; tell(); } };
  b.onclick = () => { if (!sync()) return; if (fast) return stop(); fast = true; why = ""; V = null; trip++; ask = null; tell(); last = performance.now(); const mine = trip; requestAnimationFrame(function run(now) { if (!fast || mine !== trip || !sync()) return; const dt = Math.min(1.5, Math.max(0, now - last) / 1000); last = now; sail(dt * FAST); if (fast) seen(); if (fast) requestAnimationFrame(run); }); };
  return {
    // After each moving frame of the 3D sea: where she points and how fast she goes there this second, and the current.
    tick(dt) { if (!sync() || fast || !ocean?.boat.on || !ocean.way) return; const { deg, cur, speed } = host.mark(); if (blocked(deg, cur, speed)) { if (!why) { why = "Land close ahead, so she holds here on the map. Turn her away."; tell(); } return; } if (why.startsWith("Land")) why = ""; move(onward(p, ocean.track, ocean.way.v, cur, dt)); t += dt * 1000; seen(); },
    draw(g, X, Y, back, ink) {                                            // her track and the boat; the ring stays where this sea is from
      if (!sync()) return; if (track.length > 1) { g.lineCap = g.lineJoin = "round"; for (const [c, w] of [[back, 4.5], ["#ffb25e", 1.6]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); track.forEach((q, i) => g[i ? "lineTo" : "moveTo"](X(q.lon), Y(q.lat))); g.lineTo(X(p.lon), Y(p.lat)); g.stroke(); } }
      const m = host.mark(); boatMark(g, X(p.lon), Y(p.lat), fast && V?.speed ? { deg: m.deg, head: m.head, speed: V.speed, cur: V.cur } : m, back, ink, host.scale() / 30);
    },
    get fast() { return fast; }, get state() { return { ...p, t, nm, V, fast, track }; }
  };
}
