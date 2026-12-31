// Sound placed around the head, for headphones. The browser filters each sound as an average head and ears would (its built-in "HRTF" panner), so left, right and
// roughly near or behind can be told apart. FOR SOUND ONLY: the ears are not yours, and front and back are easily confused (Wenzel and others 1993).
// Bearings are compass degrees, or degrees clockwise from the bow when boat is true. face() turns everything the other way as the view turns. No page code.
export function where(bearing, up, look) { const a = (bearing - look) * Math.PI / 180, e = up * Math.PI / 180; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; }      // the listener faces -z, x is right, y is up
export function space(ctx) {
  const all = new Set(); let look = 0, bow = 0;
  const put = (o, now) => { const p = where(o.bearing + (o.boat ? bow : 0), o.up, look); if (!o.node.positionX) return o.node.setPosition(...p); ["positionX", "positionY", "positionZ"].forEach((k, i) => { if (now === undefined) o.node[k].value = p[i]; else o.node[k].setTargetAtTime(p[i], now, .05); }); };
  return {
    at(bearing, { up = 0, boat = false } = {}) { const node = ctx.createPanner(); node.panningModel = "HRTF"; node.distanceModel = "linear"; node.rolloffFactor = 0; const o = { node, bearing, up, boat }; all.add(o); put(o); return node; },
    move(node, bearing) { for (const o of all) if (o.node === node) { o.bearing = bearing; put(o, ctx.currentTime); } },
    drop(node) { for (const o of all) if (o.node === node) { all.delete(o); node.disconnect(); } },
    face(l, b, now) { if (l === look && b === bow) return; look = l; bow = b; for (const o of all) put(o, now); }, get size() { return all.size; }
  };
}
