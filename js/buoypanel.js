// The buoy box: is there a real buoy at this point, what did it measure, and how does the model compare? Page code; the data comes from buoys.js.
import { loadBulletin } from "./noaa.js?v=20261231155655";
import { readings, latest, stateOf, photoOf, parseBulletin, mid, compare } from "./buoys.js?v=20261231155655";
import { chart, line, nice } from "./charts.js?v=20261231155655";
import { $, FT, KT, css, metric, ht, compass, small } from "./seaview.js?v=20261231155655";
const DAY = 864e5, HR = 36e5, PAST = 3, NEAR = 2 * HR, biggest = (g) => g.reduce((a, b) => b.hs > a.hs ? b : a, g[0]);
const clock = (t) => new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }).format(t), day = (t) => new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(t);

export function buoyPanel({ hourOf, setHour }) {
  let J = null, beside = null, p = null, b = null, live = null, R = [], M = [], old = [], run = null, busy = false, failed = false; const cache = new Map();
  async function open(point, buoy, state, r, near) {
    J?.abort(); J = null; p = point; b = buoy; beside = near; live = state; run = r; R = []; M = []; old = []; failed = false; $("buoybox").hidden = !p; if (!p || !run) return p && words();
    const mine = J = new AbortController(), key = `${p.id}:${+run}`, hit = cache.get(key); if (hit && Date.now() - hit.at < 6e5) { ({ R, M, old } = hit); busy = false; return draw(); }
    busy = true; draw(); const readable = b?.on && (b.cdip || b.ioos), ok = () => !mine.signal.aborted, bull = (k) => loadBulletin(new Date(run - k * DAY), p.id, mine.signal).then(parseBulletin);
    const jobs = [bull(0).then((x) => { if (ok()) { M = x.filter((m) => m.t <= +run + 120 * HR); draw(); } }), ...[1, 2, 3].map((k) => bull(k).then((x) => { if (ok()) { old = [...old, ...x.slice(0, 24)].sort((a, c) => a.t - c.t); draw(); } }))];
    if (readable) jobs.push(readings(b, PAST, mine.signal).then((x) => { if (ok()) R = x; }, () => { if (ok()) failed = true; }));
    await Promise.allSettled(jobs); if (!ok()) return; busy = false; if (!failed && M.length) cache.set(key, { R, M, old, at: Date.now() }); draw();
  }
  function words() {
    const st = stateOf(b, live), nm = `Buoy ${p.id}${b?.n ? `, ${b.n}` : ""}`, l = latest(R), any = R.at(-1), T = [];
    if (st === "retired") { T.push(["bad", `No buoy here now. ${nm} is no longer in service.`]); T.push(["", `${b.note ? `NOAA's note: “${b.note}” ` : "It isn't on NOAA's list of working buoys. "}${b.last ? `Last data on file: ${day(Date.parse(b.last))}. ` : ""}The model still forecasts this spot, so the sea shown is a forecast with nothing here to check it.`]); }
    else if (st === "none") T.push(["", "A model point only. NOAA has no buoy on record here, so the sea shown is a forecast with nothing here to check it."]);
    else {
      const w = latest(R, "w"), pk = latest(R, "p"), dr = latest(R, "d"), old = l ? (Date.now() - l.t) / HR : 0, say = l && `${old < 24 ? "At" : "Last wave reading:"} ${clock(l.t)}${old < 24 ? " it measured" : ""} ${ht(l.h)}${pk && l.t - pk.t < NEAR ? `, ${pk.p.toFixed(0)} s` : ""}${dr && l.t - dr.t < NEAR ? `, from ${compass(dr.d)}` : ""}.`;
      T.push([l && old < 24 ? "good" : "warn", l && old < 24 ? `${nm}: reporting.` : busy ? `${nm}.` : failed ? `${nm}: couldn't load its readings just now.` : any ? (l ? `${nm}: no recent wave readings.` : `${nm}: sending weather, but no waves in the last ${PAST} days.`) : !b.cdip && !b.ioos ? `${nm}: in service, but it has no wave feed this page can read.` : `${nm}: on NOAA's list of working buoys, but silent for ${PAST} days or more.`]);
      const near = l && mid([...old_(), ...M], l.t, (m) => m.hs), c = compare(R, [...old_(), ...M]);
      T.push(["", busy ? "Loading its readings…" : [say, near > 0 && old < 24 ? `The model had ${ht(near)} for that time.` : "", w && Date.now() - w.t < DAY ? `Wind ${Math.round(w.w * KT)} kt${Number.isFinite(w.f) ? ` from ${compass(w.f)}` : ""}.` : "", c ? `Over the last ${PAST} days the model was off by ${ht(c.miss)} on average${Math.abs(c.bias) > .1 ? `, mostly too ${c.bias > 0 ? "high" : "low"}` : ""}.` : "", b.note ? `NOAA's note: “${b.note}”` : ""].filter(Boolean).join(" ")]);
    }
    if (beside && st !== "live") T[1] = ["", `${T[1]?.[1] || ""} Buoy ${beside.id}, ${beside.nm} nautical miles away, is reporting.`.trim()];
    $("buoyhead").textContent = T[0][1]; $("buoyhead").dataset.s = T[0][0]; $("buoytext").textContent = T[1]?.[1] || ""; shot(st); $("buoylink").hidden = !b; if (b) $("buoylink").href = `https://www.ndbc.noaa.gov/station_page.php?station=${p.id}`;
  }
  // The buoy's own photo, if it carries cameras: hidden if none loads.
  function shot(st) {
    const on = b?.cam && st !== "retired" ? photoOf(p.id, b.cam, p.lat, p.lon) : null, im = $("buoyshot"); if (im.dataset.want === (on?.src || "")) return; im.dataset.want = on?.src || ""; $("buoycam").hidden = true; if (!on) return im.removeAttribute("src");
    let past = on.t; im.onload = () => { $("buoycam").hidden = im.naturalWidth < 1000; im.parentNode.scrollLeft = 0; $("camtime").textContent = past ? `It's dark there now, so this is from the last midday, ${clock(past)} your time.` : "The latest photo, up to an hour or two old."; }; im.onerror = () => { if (past) { past = 0; im.src = on.live; } else $("buoycam").hidden = true; };
    im.alt = `Six photos of the sea around buoy ${p.id}, joined side by side`; im.src = on.src;
  }
  const old_ = () => old.filter((m) => !M.length || m.t < M[0].t);
  function draw() {
    if (!p || $("buoybox").hidden) return; words(); const fig = $("buoyfig"), per = $("buoyview").value === "period"; fig.hidden = !M.length; if (!M.length) return;
    const u = per || metric() ? 1 : FT, fmt = (v) => per ? `${v.toFixed(0)} s` : ht(v), mv = (m) => per ? (m.groups.length ? biggest(m.groups).tp : NaN) : m.hs, rv = (r) => per ? r.p : r.h, A = old_(), now = Date.now(), x0 = A.length || R.length ? now - PAST * DAY : M[0].t, x1 = M.at(-1).t;
    const series = [...A, ...M].filter((m) => m.t >= x0).map((m) => [m.t, mv(m) * u]), dots = R.filter((r) => Number.isFinite(rv(r)) && r.t >= x0).map((r) => [r.t, rv(r) * u]), top = Math.max(per ? 10 : u, ...series.map((q) => q[1]).filter(Number.isFinite), ...dots.map((q) => q[1])) * 1.12, xt = [];
    for (const d = new Date(x0); d < x1; d.setDate(d.getDate() + 1)) { const m = new Date(d); m.setHours(12, 0, 0, 0); if (+m > x0 && +m < x1) xt.push([+m, new Intl.DateTimeFormat(undefined, { weekday: "short", ...(small ? {} : { day: "numeric" }) }).format(m)]); }
    $("buoykey").hidden = !dots.length;
    chart($("buoyplot"), { x: [x0, x1], y: [0, top], xt, yt: nice(top, 4).map((v) => [v, `${v} ${per ? "s" : metric() ? "m" : "ft"}`]), left: 52, label: `Wave ${per ? "period" : "height"} at point ${p.id}: the buoy's last ${PAST} days and the model's next five`,
      draw(g, X, Y) { const v = (t, c, w, dash) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); g.moveTo(X(t), Y(0)); g.lineTo(X(t), Y(top)); g.stroke(); g.setLineDash([]); }; for (const [t] of xt) { const n = new Date(t); n.setHours(0); if (+n > x0) v(+n, css("--grid"), 1, []); } v(now, css("--ink-soft"), 1.5, [4, 3]); v(+run + hourOf() * HR, css("--ink"), 1.5, []); line(g, series, X, Y, css("--line"), 2, NEAR); g.fillStyle = css("--w2"); for (const [t, y] of dots) { g.beginPath(); g.arc(X(t), Y(y), 2.4, 0, 7); g.fill(); } g.font = "13px IBM Plex Sans, sans-serif"; g.textAlign = "right"; g.textBaseline = "top"; g.lineWidth = 4; g.strokeStyle = css("--paper"); g.strokeText("now", X(now) - 5, 9); g.fillStyle = css("--ink"); g.fillText("now", X(now) - 5, 9); },
      tip: (t) => { const m = mid([...A, ...M], t, mv), r = dots.reduce((a, q) => Math.abs(q[0] - t) < Math.abs((a?.[0] ?? 1e18) - t) ? q : a, null), near = r && Math.abs(r[0] - t) < 1.5 * HR; return `${clock(t)}: ${m > 0 ? `model ${fmt(m)}` : "no model value"}${near ? `, buoy ${fmt(r[1] / u)}` : ""}`; } });
  }
  $("buoyview").onchange = draw; $("buoyplot").addEventListener("click", (e) => { const q = $("buoyplot")._o; if (!q || !run) return; const t = q.x[0] + (e.offsetX - q.L) / (q.w - q.L - q.R) * (q.x[1] - q.x[0]), h = Math.round((t - run) / HR / 3) * 3; if (h >= 0 && h <= 120) setHour(h); });
  return { open, draw };
}
