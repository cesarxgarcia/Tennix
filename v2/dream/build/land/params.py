# Land, water and rock: every number that places or sizes something. Blender axes (z up).
# page (x, y, z) = Blender (x, -z, y): "forward" (+y here) is the page's -z, the way the near player looks.
LAKE = -18.0            # lake surface below the terrace top (terrace top = 0); layout.json lake_y
EYE = (0.0, 0.0, 1.7)   # where the far layers are projected from (court centre, a little above the ground)
CELL = 10.0             # far heightfield cell, metres
X0, X1, Y0, Y1 = -4200.0, 12600.0, -2800.0, 14600.0   # round 2: room for a paler ridge behind the gap   # far heightfield extent
# ridges: name, layer, spine points (x, y, crest height above the lake, half width)
RIDGES = [
 ('B', 'near', [(2900,-2300,450,1500), (2750,-200,600,1500), (2750,1250,520,1250), (3050,2250,240,850)]),   # round 2: its foot starts at bearing +38 (layout), not +28
 ('A', 'mid',  [(-3700,500,740,1700), (-2900,1700,660,1500), (-1900,2600,420,1100), (-900,2950,150,600), (-250,2950,70,380)]),
 ('P', 'mid',  [(990,1900,38,210), (700,1830,58,230), (520,1760,32,150)]),   # round 2: a low wooded point with a village, bearing +12 to +28, 1.8 km: the middle distance in the gap
 ('C', 'far',  [(-4500,8600,1250,3000), (-1500,8900,1700,3200), (1100,9300,1350,2800), (3200,9100,600,2100)]),   # round 2: falls to the water by bearing +24
 ('D', 'far',  [(6500,3300,850,1500), (7000,5200,950,1500)]),   # round 2: moved behind B, so the gap +24..+37 stays low
 ('E', 'far',  [(3500,12600,480,2200), (6500,11900,760,2400), (9800,11000,640,2400), (12000,9400,480,1900)]),   # round 2: the palest ridge, 14 km, seen only in the gap
]
TREELINE = 1350.0       # above the lake; only the far massif reaches it
# far panorama strips: layer -> (azimuth from, to) in degrees, 0 = forward, + toward the right (+x); rows of the atlas
LAT = (-2.2, 16.6)
STRIPS = [('near', 28.0, 83.0), ('near', 83.0, 138.0), ('mid', -62.0, 34.0), ('far', -42.0, 62.0)]
STRIP_PX = (2048, 512)
# sun as the page has it (v2/court/build.py): elevation 75, bearing 30 from the page's +z toward +x
SUN_EL, SUN_AZ = 75.0, 30.0
# near numbers: dream/layout/layout.json (read by the near scripts)
HAZE_D = 8000.0                 # air painted into the far picture: kept = exp(-distance / HAZE_D); look/palette.json r2: 0.44 kept at 4 km, 0.22 at 10 km
HAZE_RGB = (101, 146, 173)      # what the air adds, on screen (r2 far ridge #618ea9 is almost pure air); always darker than the sky over the ridge (#c4dae7)
SKY_RIM_RGB = (196, 218, 231)   # the glow along each skyline
