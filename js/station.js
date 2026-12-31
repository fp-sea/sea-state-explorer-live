// The wind measured now at ʻUpolu Airport, on the land beside ʻUpolu Point, from the US National Weather Service, which allows web pages. No page code.
// It stands on land and reads well below the wind on the water: see docs/RESEARCH_LOG.md, 27 Dec 2026.
export const UPOLU = "UPLH1", KMH = 1 / 1.852;
// The newest reading with a wind in it, in knots, or null if there is none within the last few hours.
export function newest(list, now = Date.now(), hours = 3) {
  const L = (list?.features ?? []).map((f) => f.properties).filter((p) => p && Number.isFinite(p.windSpeed?.value) && p.windSpeed.unitCode === "wmoUnit:km_h-1").map((p) => ({ t: Date.parse(p.timestamp), kt: p.windSpeed.value * KMH, gust: Number.isFinite(p.windGust?.value) ? p.windGust.value * KMH : null, from: Number.isFinite(p.windDirection?.value) ? p.windDirection.value : null }));
  const r = L.sort((a, b) => b.t - a.t)[0]; return r && now - r.t <= hours * 36e5 && now - r.t > -36e5 ? r : null;
}
export async function windNow(id = UPOLU, signal) { const r = await fetch(`https://api.weather.gov/stations/${id}/observations?limit=8`, { signal }); if (!r.ok) throw new Error(`Weather Service answered ${r.status}`); return newest(await r.json()); }
