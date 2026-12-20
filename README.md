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
- **Camera:** shots. Each shot is a framing (position, pan, tilt, roll, lens) set at a moment
  of the ball's flight: Start, At net, Bounce, a % of the flight, before contact, after the
  bounce, or the End. The route and its speed are built from the shots; each shot's ease
  says whether the camera flows through it or comes to rest on it. Frame a shot on the Shot
  side (move, slide, tilt, pan, the wheel); the first change at a new moment adds a shot.
- **Timing:** the timeline bars (racket, ball, camera with its shots as diamonds you can
  drag) and the ball speed curve (sequence time to real flight time).
- **Racket:** a short swing through the contact point.

Three.js 0.170 from jsDelivr, no build step.
