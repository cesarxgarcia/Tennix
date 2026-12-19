# Tennix

A folio home page that opens with a 3D tennis shot: a cross-court ball from the near deuce
side, followed from the player's eyes, rising to a birdseye view of the far half.

This first part is the **wireframe tool** that tunes the camera and ball action.

## Run

```bash
python3 serve.py        # http://localhost:4195
```

The setup saves itself to `setup.json` on every change (undo with ⌘Z).

## What you set

- **Ball:** the contact point (with height), the height where it crosses the net, and the
  bounce mark. Those three fix the flight; strength (km/h) is solved from them, and editing it
  moves the net crossing. Drag: 1 = a real ball, 0 = a pure parabola.
- **Camera:** a spline through control points (drag them in the Director view). Each point
  sets how much the look follows the ball versus the fixed target, the lens and the roll.
  Optional handheld shake.
- **Timing:** the timeline bars (racket, ball, camera) and two speed curves: ball (sequence
  time to real flight time) and camera (sequence time to distance along its path).
- **Racket:** a short swing through the contact point.

Three.js 0.170 from jsDelivr, no build step.
