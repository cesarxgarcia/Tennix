// Works out the ball's felt and nap off the page's own thread, so nothing on the page waits for it. Same sums as the page's
// own painting (ballfelt.js, strands.js). It starts on the part every ball shares the moment it is made.
import { fields, feltMaps } from './ballfelt.js';
import { strands } from './strands.js';
class V { // three's Vector3, as much of it as the strands use
  constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
  copy(v) { return this.set(v.x, v.y, v.z); }
  add(v) { return this.set(this.x + v.x, this.y + v.y, this.z + v.z); }
  addScaledVector(v, s) { return this.set(this.x + v.x * s, this.y + v.y * s, this.z + v.z * s); }
  multiplyScalar(s) { return this.set(this.x * s, this.y * s, this.z * s); }
  dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
  lengthSq() { return this.x * this.x + this.y * this.y + this.z * this.z; }
  length() { return Math.sqrt(this.lengthSq()); }
  normalize() { return this.multiplyScalar(1 / (this.length() || 1)); }
  crossVectors(a, b) { return this.set(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
  applyAxisAngle(a, t) { const s = Math.sin(t / 2), qx = a.x * s, qy = a.y * s, qz = a.z * s, qw = Math.cos(t / 2), { x, y, z } = this;
    const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    return this.set(x + qw * tx + qy * tz - qz * ty, y + qw * ty + qz * tx - qx * tz, z + qw * tz + qx * ty - qy * tx); }
}
onmessage = ({ data: { id, felt, logo, nap, R } }) => { const maps = feltMaps(felt, logo), g = strands(nap, R, V);
  for (const k in g) g[k] = g[k].slice(); // the strands without the unused end of their arrays
  postMessage({ id, maps, g }, [...Object.values(maps), ...Object.values(g)].map((a) => a.buffer)); };
fields();
