// Court sizes (ITF, metres) and the default setup. Every default here is a starting
// placeholder for tuning, not a decision.
// Axes: x across the court (+x = near player's right), y up, z along the court
// (+z = near end, net at z = 0, far baseline at z = -11.885).

export const COURT = {
  half: 11.885,      // net to baseline
  W: 10.97,          // doubles width
  Ws: 8.23,          // singles width
  svc: 6.40,         // net to service line
  post: 6.40,        // net post distance from centre (0.914 m outside the doubles line)
  netPost: 1.07,     // net height at the posts
  netCenter: 0.914,  // net height at the centre strap
};

// Net top height at a given x (parabolic sag between the posts).
export function netHeightAt(x) {
  const u = Math.min(1, Math.abs(x) / COURT.post);
  return COURT.netCenter + (COURT.netPost - COURT.netCenter) * u * u;
}

export const DEFAULTS = {
  version: 1,
  ball: {
    contact: [2.9, 0.95, 12.3], // racket contact: near deuce, just behind the baseline
    incoming: [2.4, 1.15, 5.4], // where the ball coming from the other side is at the first frame
    post: null,                 // Postcontact: where the ball is at the last frame, after the bounce (null = where the flight takes it)
    bounce: [-3.6, -10.7],      // the one court mark: far deuce corner
    netY: 1.35,                 // ball centre height as it crosses the net
    rpm: 2500,                  // topspin, real revolutions per minute: the ball turns in the shot's slow motion and dips (Magnus)
    drag: 1,                    // 1 = a real ball in still air, 0 = pure parabola
    apexOn: false,              // Set apex: the arc peaks where you put it (drawn, not simulated)
    apexAt: 3.2,                // apex, metres past the net in court depth (negative = before it); 3.2 = half the far service box
    hold: 1,                    // with Set apex: when the ball loses its speed (1 = like real drag, right off the racket; higher = later, it stays lively past the net)
    launch: 140,                // with Set apex: launch speed, km/h (paces the flight; the arc stays put)
    brake: 1,                   // with Set apex: drag after the bounce, × the flight's drag (higher = it slows hard off the court)
    keep: 0.65,                 // share of its ground speed the ball keeps through the bounce
    after: 0.8,                 // real seconds simulated after the bounce
  },
  timing: {
    preroll: 0.5,    // seconds before contact (racket swing)
    duration: 4.0,   // seconds after contact
    ballStart: 0,
    ballBounce: 2.9, // when the ball lands on the mark
  },
  curves: {
    ball: [[0, 0], [1, 1]], // sequence time -> real flight time
  },
  camera: { shake: { amp: 0, rot: 0, freq: 1.5 }, track: 'ball',
    // Follow: from contact the camera beelines onto the ball and rides behind it (its arc too),
    // then is pulled up into the End shot. back / up / side: metres from the ball; catch: seconds
    // to reach it; release: when the pull starts (null = as the ball crosses the net).
    follow: { on: false, back: 2.5, up: 0, side: 0, catch: 0.35, release: null, lead: 0.3, rubber: true, snap: 0.35, bounce: 0.55 }, // lead: the pull starts this long before Pulled at and fades in; rubber: the camera chases on a spring (snap: s to its closest point; bounce 0-1: how much it swings in and springs back)
    // hold: from this time the far baseline keeps its place near the top edge, easing to the End framing
    hold: { on: true, from: 2.1, mix: 0.5 } }, // track: what the camera keeps centred up to the bounce: ball, landing or off
  // The camera is set by shots: each one a framing (position, pan, tilt, roll, lens) at a
  // mark on the ball's flight. null here = built from the starting path below on first load.
  shots: null,
  // The original line: the shots the camera was built from. Smooth bends it through the
  // shots you set (set: true) and rebuilds the others from it.
  base: null,
  // Saved lines, newest first: ball lines and camera lines you can go back to.
  log: { ball: [], cam: [] },
  racket: { show: true, start: -0.35, end: 0.3, arc: 240, tilt: 20, shoulder: [-1.0, 0.35, 0.15] },
};

export const clone = (o) => JSON.parse(JSON.stringify(o));

// Fill anything missing in a loaded setup from the defaults.
export function merge(def, got) {
  if (Array.isArray(def)) return Array.isArray(got) ? got : clone(def);
  if (def && typeof def === 'object') {
    const out = {};
    for (const k of Object.keys(def)) out[k] = merge(def[k], got ? got[k] : undefined);
    return out;
  }
  return got === undefined || got === null ? def : got;
}

// The first camera model (a path with follow-the-ball), kept only to turn older setups,
// and the starting values, into shots.
export const LEGACY = {
  timing: { camStart: 0.15, camEnd: 4.0 },
  curves: { cam: [[0, 0], [0.3, 0.17], [0.69, 0.47], [0.9, 0.93], [1, 1]] },
  camera: {
    target: [0, 0, -5.9425],
    lag: 0.08,
    points: [
      { p: [1.9, 1.7, 12.9], follow: 1, fov: 50, roll: 0, tilt: 0, pan: 0 },
      { p: [1.0, 2.2, 7.0], follow: 1, fov: 50, roll: 0, tilt: 0, pan: 0 },
      { p: [0.3, 4.2, 1.0], follow: 1, fov: 48, roll: 0, tilt: 0, pan: 0 },
      { p: [0.0, 10.5, -3.5], follow: 0.5, fov: 44, roll: 0, tilt: 0, pan: 0 },
      { p: [0.0, 17.0, -5.9425], follow: 0, fov: 40, roll: 0, tilt: 0, pan: 0 },
    ],
  },
};
