// Camera path: a smooth spline through the control points. Distance along the path is
// driven by the camera speed curve; follow, lens and roll blend between points.
import * as THREE from 'three';

export class CamRig {
  rebuild(points) {
    this.points = points;
    this.curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p.p)), false, 'centripetal');
    this.curve.arcLengthDivisions = 600;
    this.curve.updateArcLengths();
  }
  // u = fraction of path length (0..1)
  at(u, out) {
    const t = this.curve.getUtoTmapping(Math.min(1, Math.max(0, u)));
    this.curve.getPoint(t, out.pos);
    const n = this.points.length - 1;
    const f = Math.min(n - 1e-9, t * n), i = Math.floor(f), s0 = f - i, s = s0 * s0 * (3 - 2 * s0);
    const A = this.points[i], B = this.points[i + 1];
    out.follow = A.follow + (B.follow - A.follow) * s;
    out.fov = A.fov + (B.fov - A.fov) * s;
    out.roll = A.roll + (B.roll - A.roll) * s;
    out.tilt = (A.tilt || 0) + ((B.tilt || 0) - (A.tilt || 0)) * s; // + looks further down
    out.pan = (A.pan || 0) + ((B.pan || 0) - (A.pan || 0)) * s;     // + turns right
    return out;
  }
  // fraction of path length where the camera crosses the net plane (z = 0)
  netU() {
    let prev = this.curve.getPointAt(0).z;
    for (let i = 1; i <= 600; i++) {
      const u = i / 600, z = this.curve.getPointAt(u).z;
      if (prev > 0 && z <= 0) return u - (z / (z - prev)) / 600;
      prev = z;
    }
    return null;
  }
}

// Smooth, repeatable wobble for the handheld shake (sum of sines).
export function wobble(ph, seed) {
  return 0.5 * Math.sin(ph + seed * 1.3) + 0.3 * Math.sin(ph * 2.13 + seed * 2.1) + 0.2 * Math.sin(ph * 4.71 + seed * 3.7);
}
