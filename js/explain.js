// "What these numbers mean": the significant height, the waves you'd actually meet, and steepness drawn to scale. Shared by all three pages.
import { $, FT, css, metric, ht, fitCanvas } from "./seaview.js?v=20261231155655";
const len = (m) => metric() ? `${Math.round(m)} m` : `${Math.round(m * FT)} ft`;
export const waveLength = (T) => 9.80665 * T * T / (2 * Math.PI);           // deep water, m
export const above = (share) => Math.sqrt(Math.log(1 / share) / 2);         // Rayleigh: the height, in significant heights, that this share of waves pass
export const highest = (n) => Math.sqrt(Math.log(Math.max(n, 2)) / 2);      // the likeliest highest of n waves
let now = null, W = [];
// hs, tz: height (m) and average period (s); how: where this page's height comes from; only: nothing but steady waves, with most, their true height when crests line up
export function explain(o) {
  now = o; const box = $("mean"); if (!box) return; if (!(o.hs > .01)) { box.hidden = true; return; } box.hidden = false; const L = waveLength(o.tz), h = o.only ? o.most : o.hs, n = Math.round(L / h), T = o.tz.toFixed(1), rule = metric() ? "1.56" : "5.12";
  box.innerHTML = `<h3>What these numbers mean</h3>
    <h4>${o.only ? "What a buoy would report" : "Significant wave height"}: ${ht(o.hs)}</h4>
    <p>${o.only ? "Steady waves repeat, so they have no natural “highest third”. A buoy uses the formula for a mixed sea anyway, so for one steady wave it reads 1.4 times the real height." : "The average height of the highest third of the waves, each measured from trough to crest. It is not the average wave, and not the biggest."}</p>
    <p><b>How it's worked out:</b> ${o.only ? "" : `${o.how} `}The figure is 4 times the standard deviation of the water level, which is how far the surface typically strays from flat. Buoys report it the same way.</p>
    ${o.only ? "" : `<h4>The waves you'd actually meet</h4><div class="scroll"><table id="meet"></table></div>
    <p><b>How many:</b> about ${Math.round(3600 / o.tz / 10) * 10} waves pass a fixed spot each hour, or ${Math.round(600 / o.tz)} every 10 minutes: one every ${T} seconds on average. <a href="guide.html#howmany">Try other periods</a>.</p>
    <p><b>How it's worked out:</b> “Expected” uses the Rayleigh curve, the standard rule for how single wave heights spread around the significant height in deep water. “Counted” measures every wave in 3 hours of the simulated sea, the same waves as the graph below. Counts usually come in a little under the curve. The highest wave is partly luck, so it changes from one 3 hours to the next.</p>`}
    <h4>Steepness: 1 in ${n}</h4>
    <p>${o.only ? `The wave is ${n} times as long as it is high` : `The average wave is ${n} times as long as the significant height`}: ${len(L)} from crest to crest and ${ht(h)} high. <b>A smaller second number means a steeper sea.</b> 1 in 10 is steeper than 1 in 40.</p>
    <canvas id="slope" role="img" aria-label="This sea's average wave, 1 in ${n}, drawn to scale above a 1 in 7 wave"></canvas>
    <p><b>How it's worked out:</b> length comes from the average period: ${rule} × ${T} × ${T} = ${len(L)}. Length ÷ height = ${n}. This is one figure for the whole sea. Single waves run flatter and steeper: choose Steepness in the graph below.</p>
    <p><b>To compare:</b> a single wave can't get steeper than about 1 in 7 without breaking. In the ʻAlenuihāhā, 1 in 20 is a steep sea, and the steepest hour a buoy recorded there was 1 in 16.</p>`;
  meet(); slope();
}
export function counted(list) { W = list.map((w) => w.h).sort((a, b) => b - a); meet(); }                       // the simulated waves, from the analyzer
function meet() {
  const t = $("meet"); if (!t || !now) return; const hs = now.hs, N = Math.round(10800 / now.tz), at = (p) => W.length ? ht(W[Math.min(W.length - 1, Math.floor(p * W.length))]) : "…", row = (a, b, c) => `<tr><td>${a}</td><td>${ht(b * hs)}</td><td>${c}</td></tr>`;
  t.innerHTML = `<thead><tr><th>In this sea</th><th>Expected</th><th>Counted</th></tr></thead><tbody>${row("Average wave", .6267, W.length ? ht(W.reduce((a, b) => a + b, 0) / W.length) : "…")}${row("3 in 4 are higher than", above(.75), at(.75))}${row("Half the waves are higher than", above(.5), at(.5))}${row("1 in 4 is higher than", above(.25), at(.25))}${row("1 in 10 is higher than", above(.1), at(.1))}${row("1 in 100 is higher than", above(.01), at(.01))}${row("Highest in 3 hours, about", highest(N), W.length ? ht(W[0]) : "…")}</tbody>`;
}
export function slope() {                                                 // both waves at the same length, so height shows steepness truly
  const c = $("slope"); if (!c || !now) return; const [g, w, h] = fitCanvas(c), L = waveLength(now.tz), H = now.only ? now.most : now.hs, pad = 12, x1 = Math.min(w - pad, 560); g.clearRect(0, 0, w, h); g.font = "14px IBM Plex Sans, sans-serif"; g.textBaseline = "alphabetic"; const span = (x1 - pad) / 1.5;
  for (const [mid, ratio, color, text] of [[52, H / L, "--line", `This sea: ${len(L)} long, ${ht(H)} high`], [148, 1 / 7, "--w2", "1 in 7: about as steep as a wave can get"]]) { const A = span * ratio / 2; g.fillStyle = css("--ink"); g.fillText(text, pad, mid - Math.max(A, 6) - 10); g.strokeStyle = css("--grid"); g.lineWidth = 1; g.beginPath(); g.moveTo(pad, mid); g.lineTo(x1, mid); g.stroke(); g.strokeStyle = css(color); g.lineWidth = 2.5; g.beginPath(); for (let x = pad; x <= x1; x += 2) g.lineTo(x, mid - A * Math.cos((x - pad) / span * 2 * Math.PI)); g.stroke(); }
}
