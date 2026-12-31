// How a steady wind builds a sea from flat water. Pure sums, no page code. Height, period and time come from three published rules:
//   with distance: g Hs/U2 = 0.0016 (gX/U2)^0.5 and peak frequency fp U/g = 3.5 (gX/U2)^-0.33      JONSWAP (Hasselmann and others 1973, pp. 37-38)
//   with time:     the distance a sea has "used" after t seconds, from t = 77.23 X^0.67 / (U^0.34 g^0.33)   Coastal Engineering Manual II-2-35
//   fully grown:   Hs = 0.205 U2/g, Tp = 7.16 U/g for wind at 19.5 m                                 Pierson and Moskowitz 1963, eq. 13 (a = 0.00778, b = 0.74)
// Checked on six Pacific buoys (research/growth/check_growth.py): period for a given height within 2% at the middle; wind seas typically 88% of fully grown.
// SIMPLIFIED: one steady wind, deep water, straight distance to shore, no swell to start with. Real winds shift and gust.
const G = 9.81, HIGH = 1.06;                                               // HIGH: wind at 19.5 m over wind at 10 m, from the drag coefficient of 1.3e-3 in Stewart 2008, eq. 16.29. The 1.026 printed there does not follow from it.
export const full = (U) => { const u = U * HIGH; return { hs: .205 * u * u / G, tp: 7.16 * u / G }; };
export const fetchAfter = (U, hours) => (hours * 3600 * U ** .34 * G ** .33 / 77.23) ** (1 / .67);      // metres of open water that would give the same sea
export const hoursFor = (U, km) => 77.23 * (km * 1000) ** .67 / (U ** .34 * G ** .33) / 3600;
// U: wind at 10 m, m/s. hours blowing, km of open water. limit: what holds the sea back now.
export function grow(U, hours, km) {
  if (!(U > .5) || !(hours > 0) || !(km > 0)) return { hs: 0, tp: 1, limit: "time" };
  const used = fetchAfter(U, hours), X = Math.min(used, km * 1000), x = G * X / (U * U), top = full(U), hs = .0016 * Math.sqrt(x) * U * U / G, tp = x ** .33 / 3.5 * U / G;
  return hs >= top.hs ? { ...top, limit: "wind" } : { hs, tp: Math.min(tp, top.tp), limit: used < km * 1000 ? "time" : "distance" };
}
