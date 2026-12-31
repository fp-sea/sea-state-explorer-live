// How far a compass points from true north, anywhere: the World Magnetic Model 2025 (NOAA and the British Geological Survey), good to the end of 2029.
// PHYSICS: the full model at sea level, coefficients and method from its report (doi.org/10.25923/prbc-s316, tables 2 and 6). It leaves out local rocks, a phone's own magnets and metal nearby, which can matter far more.
// Each group is g, h, and their change a year (nT); one line per degree, 1 to 12, orders from 0.
const C = `-29351.8,0,12,0 -1410.8,4545.4,9.7,-21.5
-2556.6,0,-11.6,0 2951.1,-3133.6,-5.2,-27.7 1649.3,-815.1,-8,-12.1
1361,0,-1.3,0 -2404.1,-56.6,-4.2,4 1243.8,237.5,0.4,-0.3 453.6,-549.5,-15.6,-4.1
895,0,-1.6,0 799.5,278.6,-2.4,-1.1 55.7,-133.9,-6,4.1 -281.1,212,5.6,1.6 12.1,-375.6,-7,-4.4
-233.2,0,0.6,0 368.9,45.4,1.4,-0.5 187.2,220.2,0,2.2 -138.7,-122.9,0.6,0.4 -142,43,2.2,1.7 20.9,106.1,0.9,1.9
64.4,0,-0.2,0 63.8,-18.4,-0.4,0.3 76.9,16.8,0.9,-1.6 -115.7,48.8,1.2,-0.4 -40.9,-59.8,-0.9,0.9 14.9,10.9,0.3,0.7 -60.7,72.7,0.9,0.9
79.5,0,0,0 -77,-48.9,-0.1,0.6 -8.8,-14.4,-0.1,0.5 59.3,-1,0.5,-0.8 15.8,23.4,-0.1,0 2.5,-7.4,-0.8,-1 -11.1,-25.1,-0.8,0.6 14.2,-2.3,0.8,-0.2
23.2,0,-0.1,0 10.8,7.1,0.2,-0.2 -17.5,-12.6,0,0.5 2,11.4,0.5,-0.4 -21.7,-9.7,-0.1,0.4 16.9,12.7,0.3,-0.5 15,0.7,0.2,-0.6 -16.8,-5.2,0,0.3 0.9,3.9,0.2,0.2
4.6,0,0,0 7.8,-24.8,-0.1,-0.3 3,12.2,0.1,0.3 -0.2,8.3,0.3,-0.3 -2.5,-3.3,-0.3,0.3 -13.1,-5.2,0,0.2 2.4,7.2,0.3,-0.1 8.6,-0.6,-0.1,-0.2 -8.7,0.8,0.1,0.4 -12.9,10,-0.1,0.1
-1.3,0,0.1,0 -6.4,3.3,0,0 0.2,0,0.1,0 2,2.4,0.1,-0.2 -1,5.3,0,0.1 -0.6,-9.1,-0.3,-0.1 -0.9,0.4,0,0.1 1.5,-4.2,-0.1,0 0.9,-3.8,-0.1,-0.1 -2.7,0.9,0,0.2 -3.9,-9.1,0,0
2.9,0,0,0 -1.5,0,0,0 -2.5,2.9,0,0.1 2.4,-0.6,0,0 -0.6,0.2,0,0.1 -0.1,0.5,-0.1,0 -0.6,-0.3,0,0 -0.1,-1.2,0,0.1 1.1,-1.7,-0.1,0 -1,-2.9,-0.1,0 -0.2,-1.8,-0.1,0 2.6,-2.3,-0.1,0
-2,0,0,0 -0.2,-1.3,0,0 0.3,0.7,0,0 1.2,1,0,-0.1 -1.3,-1.4,0,0.1 0.6,0,0,0 0.6,0.6,0.1,0 0.5,-0.1,0,0 -0.1,0.8,0,0 -0.4,0.1,0,0 -0.2,-1,-0.1,0 -1.3,0.1,0,0 -0.7,0.2,-0.1,-0.1`.split("\n").map((l) => l.split(" ").map((q) => q.split(",").map(Number))), R = Math.PI / 180;
// Degrees east (+) or west (-). t: ms
export function declination(lat, lon, t = Date.now()) {
  const yr = 1970 + t / 31556952e3 - 2025, f = lat * R, e2 = .00669437999014, N = 6378.137 / Math.sqrt(1 - e2 * Math.sin(f) ** 2), p = N * Math.cos(f), z = N * (1 - e2) * Math.sin(f), r = Math.hypot(p, z), s = z / r, c = Math.max(1e-9, p / r), fc = Math.asin(s);      // from the ellipsoid to the earth's centre
  const P = [[1]], D = [[0]]; let X = 0, Y = 0, Z = 0;                      // P: Schmidt functions of the latitude; D: their slope with colatitude
  for (let n = 1; n <= 12; n++) { P[n] = []; D[n] = []; const k = (6371.2 / r) ** (n + 2);
    for (let m = 0; m <= n; m++) {
      if (m === n) { const q = n === 1 ? 1 : Math.sqrt(1 - 1 / (2 * n)); P[n][n] = q * c * P[n - 1][n - 1]; D[n][n] = q * (c * D[n - 1][n - 1] + s * P[n - 1][n - 1]); }
      else { const d = Math.sqrt(n * n - m * m), b = Math.sqrt((n - 1) ** 2 - m * m), P2 = P[n - 2]?.[m] ?? 0, D2 = D[n - 2]?.[m] ?? 0; P[n][m] = ((2 * n - 1) * s * P[n - 1][m] - b * P2) / d; D[n][m] = ((2 * n - 1) * (s * D[n - 1][m] - c * P[n - 1][m]) - b * D2) / d; }
      const [g0, h0, g1, h1] = C[n - 1][m], g = g0 + g1 * yr, h = h0 + h1 * yr, a = m * lon * R, u = g * Math.cos(a) + h * Math.sin(a); X += k * u * D[n][m]; Y += k * m * (g * Math.sin(a) - h * Math.cos(a)) * P[n][m] / c; Z -= k * (n + 1) * u * P[n][m]; } }
  return Math.atan2(Y, X * Math.cos(fc - f) - Z * Math.sin(fc - f)) / R;
}
