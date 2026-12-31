// "Here": the sea where you are, by the device's own position, asked for only when the button is pressed. The Map and Northwest pages use it.
// The position stays in this page: it is not saved, and Share asks before it goes into a link.
const R = Math.PI / 180;
export const miles = (a, b, c, d) => 2 * 3440.065 * Math.asin(Math.sqrt(Math.sin((c - a) * R / 2) ** 2 + Math.cos(a * R) * Math.cos(c * R) * Math.sin((d - b) * R / 2) ** 2));      // nautical, great circle
// The nearest water to a place. wet(lat, lon): has the wave model a value there? step: degrees between tries; most: nautical miles to look. { lat, lon, nm }, or null.
export function nearestSea(lat, lon, wet, step = .25, most = 300) {
  if (wet(lat, lon)) return { lat, lon, nm: 0 }; const L = [], n = Math.ceil(most / 60 / step), k = Math.max(.2, Math.cos(lat * R)), w = Math.ceil(n / k), la0 = Math.round(lat / step) * step, lo0 = Math.round(lon / step) * step;
  for (let j = -n; j <= n; j++) for (let i = -w; i <= w; i++) { const la = la0 + j * step, lo = lo0 + i * step; if (Math.abs(la) > 85) continue; const d = miles(lat, lon, la, lo); if (d <= most) L.push([d, la, lo]); }
  L.sort((a, b) => a[0] - b[0]); const q = L.find(([, la, lo]) => wet(la, lo)); return q ? { lat: q[1], lon: q[2], nm: q[0] } : null;
}
export const IN_NORTHWEST = (la, lo) => la > 46 && la < 50.4 && lo > -129 && lo < -122.1, IN_CHANNEL = (la, lo) => la > 20 && la < 20.95 && lo > -156.5 && lo < -155.4;      // where another page knows the sea better
const WHY = { 1: "Location wasn't allowed. You can allow it for this site in your browser's settings.", 2: "Your position isn't available just now.", 3: "Finding your position took too long. Try again in the open." };
// The button, under the zoom buttons. go({ lat, lon }): show the sea there; tell(text): a line for the reader.
export function hereButton(box, go, tell) {
  const B = document.createElement("button"); B.type = "button"; B.id = "here"; B.textContent = "Here"; B.title = "The sea where you are. Your position stays on this device"; B.hidden = !navigator.geolocation; box.append(B);
  B.onclick = () => { B.disabled = true; tell("Finding where you are…"); navigator.geolocation.getCurrentPosition((p) => { B.disabled = false; tell(""); go({ lat: p.coords.latitude, lon: p.coords.longitude }); }, (e) => { B.disabled = false; tell(WHY[e.code] || WHY[2]); }, { timeout: 20000, maximumAge: 60000 }); };
  return B;
}
// Where you are, on a map.
export function youMark(g, x, y, back) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fillStyle = "#2f8dff"; g.strokeStyle = back; g.lineWidth = 5; g.stroke(); g.strokeStyle = "#fff"; g.lineWidth = 2; g.fill(); g.stroke(); }
