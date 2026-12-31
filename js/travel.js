// How waves travel, what they carry and how old they are (physics, deep water; no page code).
import { G } from "./spectrum.js?v=20261231155655";
const RAD = Math.PI / 180, R = 6371000, RHO = 1025;
export const phaseSpeed = (T) => G * T / (2 * Math.PI), groupSpeed = (T) => phaseSpeed(T) / 2;       // m/s; energy moves at the group speed
// Energy crossing each metre of crest, kW/m: (rho g H^2 / 16) x group speed at the energy period. NOAA's map gives a peak-type period;
// the energy period was 0.84 of it (median of 40 points, 10th to 90th percentile 0.62 to 0.93; docs/RESEARCH_LOG.md, 26 Dec 2026).
export const TE = 0.84, wavePower = (hs, T) => RHO * G * hs * hs / 16 * groupSpeed(TE * T) / 1000;
export const waveAge = (T, wind) => phaseSpeed(T) / Math.max(wind, 0.5);                            // wave speed over wind speed; above 1 they outrun the wind
// Back along the great circle that arrives from bearing `from`, one point per `step` hours of travel: [[lat, lon, hours], ...]
export function pathBack(lat, lon, from, T, hours, step = 3) {
  const out = [], a = lat * RAD, b = from * RAD; for (let h = 0; h <= hours; h += step) { const d = groupSpeed(T) * h * 3600 / R, y = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(b)), x = lon * RAD + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(y)); out.push([y / RAD, ((x / RAD + 540) % 360) - 180, h]); }
  return out;
}
