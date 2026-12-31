// "The channel against the open ocean" on the channel page: medians by month in trade-wind hours. Page code; every number comes from openocean.json,
// which research/channel_vs_ocean/compare.py works out from NOAA's yearly buoy files. PHYSICS: measurements, sorted and averaged, nothing simulated.
import { chart, line, nice } from "./charts.js?v=20261231155655"; import { $, FT, css, metric, ht, small } from "./seaview.js?v=20261231155655";
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], SEA = [["trade side", "--w1"], ["north and west", "--w3"], ["south", "--w4"]];
const MEAS = { hs: ["Significant height", () => metric() ? 1 : FT, () => metric() ? "m" : "ft", ht], wind: ["Wind", () => 1, () => "kt", (v) => `${Math.round(v)} kt`], apd: ["Average period", () => 1, () => "s", (v) => `${v.toFixed(1)} s`], steep: ["Hours steeper than 1 in 20", () => 1, () => "%", (v) => `${Math.round(v)}%`] };
export function openOcean() {
  let D = null; $("omeas").innerHTML = Object.entries(MEAS).map(([k, m]) => `<option value="${k}">${m[0]}</option>`).join("");
  function draw() {
    if (!D || !$("oplot").clientWidth) return; const k = $("omeas").value, [name, mul, unit, text] = MEAS[k], M = D.months, top = Math.max(...M.filter(Boolean).flatMap((m) => m[k])) * mul() * 1.15, xt = MON.map((n, i) => [i + .5, small ? n[0] : n.slice(0, 3)]);
    chart($("oplot"), { x: [0, 12], y: [0, top], left: 52, xt, yt: nice(top, 4).map((v) => [v, `${v} ${unit()}`.replace(" %", "%")]), label: `${name} by month in trade-wind hours, the channel and buoy 51004`,
      draw(g, X, Y) { [[1, "--line"], [0, "--w2"]].forEach(([j, c]) => { const P = M.map((m, i) => m && [i + .5, m[k][j] * mul()]).filter(Boolean); line(g, P, X, Y, css(c), 2.5, 1.01); g.fillStyle = css(c); for (const [x, y] of P) { g.beginPath(); g.arc(X(x), Y(y), 4, 0, 7); g.fill(); } }); },
      tip: (x) => { const i = Math.floor(x), m = M[i]; return m ? `${MON[i]}: channel ${text(m[k][0])}, 51004 ${text(m[k][1])}` : `${MON[i]}: too few hours at both`; } });
    chart($("oshare"), { x: [0, 12], y: [0, 100], left: 52, xt, yt: [0, 25, 50, 75, 100].map((v) => [v, `${v}%`]), label: "Share of wave energy at buoy 51000 from each side, by month, in trade-wind hours",
      draw(g, X, Y) { D.ocean.trade.forEach((m, i) => { let at = 0; m.share.forEach((v, j) => { const a = Y(at + v), b = Y(at); g.fillStyle = css(SEA[j][1]); if (b - a > 2) g.fillRect(X(i + .14), a + 1, X(i + .86) - X(i + .14), b - a - 2); at += v; }); }); },
      tip: (x) => { const i = Math.floor(x), m = D.ocean.trade[i]; return m ? `${MON[i]}: ${m.share.map((v, j) => `${v}% ${SEA[j][0]}`).join(", ")}` : null; } });
    const A = D.all, O = D.ocean; $("osum").innerHTML = `<b>In the same trade-wind hours, the channel was windier but its waves were lower.</b> Typical wind ${Math.round(A.wind[0])} kt against ${Math.round(A.wind[1])} kt, typical height ${ht(A.hs[0])} against ${ht(A.hs[1])}. The channel's waves were lower in ${A.lower}% of hours, and shorter: ${A.apd[0].toFixed(1)} s against ${A.apd[1].toFixed(1)} s.`;
    $("otab").innerHTML = `<thead><tr><th>Month</th><th>Wind</th><th>Height</th><th>Average period</th><th>Steeper than 1 in 20</th><th>Hours</th><th>51000: height</th><th>From the trade side</th><th>From north and west</th></tr></thead><tbody>${M.map((m, i) => { const o = O.trade[i], two = (q) => { const f = MEAS[q][3]; return m ? `<td>${f(m[q][0])}, ${f(m[q][1])}</td>` : "<td>–</td>"; }; return `<tr><td>${MON[i]}</td>${["wind", "hs", "apd", "steep"].map(two).join("")}<td>${m ? `${m.n.toLocaleString("en-US")} (${m.years.join(", ")})` : "–"}</td><td>${ht(o.hs)}</td><td>${ht(o.trade)}</td><td>${ht(o.north)}</td></tr>`; }).join("")}</tbody>`;
  }
  $("omeas").onchange = draw; fetch(new URL("openocean.json", import.meta.url)).then((r) => r.json()).then((d) => { D = d; draw(); }); return { draw };
}
