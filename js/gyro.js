// Looking around by turning the phone. Pure sums from the browser's motion readings (W3C Device Orientation: alpha, beta, gamma in degrees); seaview.js uses them.
const R = Math.PI / 180;
// Which way the back of the phone points: yaw clockwise from an arbitrary north, pitch up, and roll (the top of the screen leaning right). turned: the screen's own rotation, 0, 90, 180 or 270.
export function gaze(alpha, beta, gamma, turned = 0) {
  const [ca, sa, cb, sb, cg, sg, ct, st] = [alpha, beta, gamma, turned].flatMap((d) => [Math.cos(d * R), Math.sin(d * R)]);
  const X = [ca * cg - sa * sb * sg, sa * cg + ca * sb * sg, -cb * sg], Y = [-sa * cb, ca * cb, sb], f = [-(ca * sg + sa * sb * cg), -(sa * sg - ca * sb * cg), -cb * cg];      // the phone's right and top edges, and out of its back, as east, north, up
  const up = X.map((x, i) => x * st + Y[i] * ct), flat = Math.hypot(f[0], f[1]); if (flat < .12) return { pitch: Math.asin(Math.max(-1, Math.min(1, f[2]))) / R, yaw: null, roll: null };      // pointing nearly straight up or down: no sensible bearing
  const right = [f[1] / flat, -f[0] / flat, 0], top = [right[1] * f[2], -right[0] * f[2], right[0] * f[1] - right[1] * f[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return { yaw: (Math.atan2(f[0], f[1]) / R + 360) % 360, pitch: Math.asin(f[2]) / R, roll: Math.atan2(dot(up, right), dot(up, top)) / R };
}
// From one reading to the next: how far to turn the view. Starts from wherever the view and the phone are, so there is no jump.
export function turner() { let was = null; return (g) => { const o = { yaw: 0, pitch: was ? g.pitch - was.pitch : 0 }; if (was && g.yaw !== null && was.yaw !== null) o.yaw = ((g.yaw - was.yaw + 540) % 360) - 180; was = g; return o; }; }
// Real directions. An iPhone's turning angle (alpha) starts from anywhere, and it gives a compass heading beside it; Android's "absolute" readings are already from magnetic north.
// The iPhone's heading is for the top edge of the phone, which only points somewhere sensible while the phone is tipped back, as if reading it. So north is set then, kept by the motion sensors while it is held up, and gently put right each time it is tipped back again.
export const reading = (e) => e.beta > 5 && e.beta < 65 && Math.abs(e.gamma) < 30;
export function northFinder() {                                             // give it each reading; returns degrees to add to gaze().yaw for a bearing from magnetic north, or null until it knows
  let off = null, n = 0; return (e) => { if (e.absolute && e.alpha !== null && !(e.webkitCompassHeading >= 0)) return 0; if (!(e.webkitCompassHeading >= 0) || e.webkitCompassAccuracy < 0 || !reading(e)) return off;
    const now = e.webkitCompassHeading + (e.alpha || 0); n++; if (off === null) off = now; else off += (((now - off) % 360 + 540) % 360 - 180) * Math.max(.01, 1 / n); return off = ((off % 360) + 360) % 360; };
}
