# v2 player model credits

`player.glb` is a MakeHuman character built in Blender with MPFB 2 (game-engine skeleton), rebuilt 2026-12-23 as one mesh.

Made here, no outside asset:
1. Shirt and shorts: cut from the body's own skin, eased out, then draped on the body with Blender's cloth simulation; the folds are kept in the model.
2. Socks: cut from the body's own skin.
3. Shoes: a low white court shoe modelled round each foot, after On's THE ROGER Pro 3 (a first pass, to be replaced).

Under CC0 (no credit required, listed for the record):
1. Body, skin (`young_caucasian_male`), eyes, eyelashes (`eyelashes02`), hair (`short04`): MakeHuman system assets.
2. Eyebrows (`mindfront_eyebrows_03`), by Mindfront (Sweden).

No longer in the file: the polo shirt, the swimming trunks and punkduck's tennis shoes of the 12-22 build.

# Run motion credits

`run.json` is one cycle of a jog (take 16_57, "run/jog, sudden stop"): half a stride and its mirror image, as joint positions in the runner's own frame. The data was obtained from mocap.cs.cmu.edu, the CMU Graphics Lab Motion Capture Database, created with funding from NSF EIA-0196217; BVH conversion by B. Hahne (cgspeed.com). Free for any use.

## Fit and the three poses (2026-12-23)

- The shirt's width and depth by height, the shorts' length and the socks' height are set to measures taken off a reference
  player seen from the front and the side in a 3D viewer (a white T-shirt, T-pose tennis player on Tripo's gallery). Only the
  measures are used: none of that model is in this folder.
- `poses.glb`: the shirt and shorts settled on the body in three poses of the loop (swing prep 0.124 s, contact 0.288 s, the far
  player's run at 0.74 s), made in Blender by script: each garment starts as it bends with the skin, its edges are drawn back
  toward their rest lengths, and every point is kept off the posed body. No point moves more than 12 mm from where the skin
  carries it. `poses.json` holds, for each pose, where the loop has every bone and the racket (written out from the loop page, the hips moved over the origin), with the colours and the light: the viewer at `/catalog/` reads it, so it never loads the loop.
- The catalog's Hand view: finger joint ranges are the normal ranges of motion attributed to the AAOS (fingers: knuckle 90 closed
  and 45 back, 25 to either side, middle joint 100, tip joint 90; thumb: knuckle 50, tip joint 80, 70 away from the palm).

## The grip (2026-12-23)

`grip.json` is the grip he set by hand in the viewer (`/catalog/`, Hand; Copy pose): every finger joint in degrees from the fingers straight, and the racket's seat in the hand's own frame. The loop reads it in place of the fist it used to work out (`player.js`, `gripFist`); both players hold it. Checked in the loop at 0.124 s, 0.288 s, 1.0 s and on the far player at 0.74 s: the racket sits 0.00 mm and at most 0.01 degrees from the pose, the fingers 0.04 degrees.
