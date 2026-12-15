# POTHOLES — Broken Road

Open `Potholes.html` directly in a modern browser. If a preview disables scripting, download the file and open it locally. All game assets are embedded. For reliable best-time storage use the same browser profile and URL; private browsing or opening a new file location may not retain records.

## Finding a line

**Pine Pass** is 1.8 km of cracked asphalt with 280 potholes. **Red Basin** is 2.4 km of lower-grip dirt with 463. Later sections combine bends with diagonal damage, long central washouts and tighter gaps. The same stage always has the same layout.

Look two or three holes ahead. The outline shows the footprint; darker centers mean deeper damage. Thread a narrow gap, put one pair of wheels on the pale lip, or take the longer smooth route. The speed readout shows the immediate loss from recent impacts, not elapsed time. Bumps, gravel and the slower shoulders are passable. No repairs, resets or random penalties are required.

## Garage and driving

Use the arrows above the car to change P1. Open **Setup** or **Choose cars** to switch drivers, select a model, and tune tire radius, steering response and acceleration separately. Stock tires are 62 cm diameter for the Vela GT, 73.2 cm for the Kestrel X, and 93 cm for the Talus 4×4. The overall tire diameter is not the rim size. The coupé is quickest on clean pavement; the crossover is narrow with good loose-surface grip; the long-wheelbase truck crosses deep damage with less speed loss. Small setup adjustments affect the simulation, not the pre-rendered body art.

- Solo: finish once to record your ghost. The next run includes a translucent replay of the actual winning vehicle. Negative split = ahead. One record per stage across all setups. The earlier, less damaged courses used separate `ph1:` storage; this build uses `ph2:` so obsolete ghosts never run on changed roads.
- Local race: simultaneous non-contact split screen, 2–3 players. All drivers must finish. The standings include potholes hit; time alone decides the winner.
- Throttle / brake / left / right: P1 ↑ ↓ ← → (also WASD solo), P2 W S A D, P3 I K J L. Ease off before tight gaps, brake before the bend and countersteer to straighten. Esc or P pauses, R restarts. On touch devices solo uses on-screen controls. Standard gamepads use the left stick and right/left triggers, in connected order. Some keyboards cannot report all simultaneous presses.

## Implementation and tests

`physics.js` uses a fixed 120 Hz bicycle model with a low-speed kinematic blend, front/rear tire slip, longitudinal load transfer, combined grip limits, surface resistance and drag. Four wheel samples follow the irregular bowl contour used in `landscape.py`. Only newly traversed depth per wheel costs speed. Impacts also induce roll, bounce, steering disturbance and temporary grip loss. This is a simplified driving model, not an engineering-grade suspension simulation. `view.js` projects cached textured road patches into Canvas 2D with perspective scanlines, layered scenery and Blender vehicle sprites. Rendering targets 30 FPS with a shared pixel budget and adaptive downscaling. `main.js` handles input, UI, timing and local 20 Hz replay samples.

From this folder with Node 22.12+:

- `npm ci` then `npm run dev` — local web server.
- `npm test` — vehicle tuning, surface, completion, depth, glancing blows and scripted speed comparisons. The comparison coasts from 80 km/h across a single 5 m wide, 5 m long depression centered at 5 m, measuring at 10 m with stock tires.
- `npm run build` — produces `dist/index.html` with JS, CSS, fonts and WebP assets embedded. Copy it to `Potholes.html`.
- `npx playwright install chromium` then `npm run browser` — tests the built file with Chromium, samples solo and three-player render rates, tests garage, ghost persistence and all mode finishes. Requires Chromium system libraries. Captures screenshots to `/tmp/poth-*.jpg`.

## Art and references

Ready-made `art/` assets are included. To regenerate scenery run `python3 landscape.py` with NumPy and Pillow. To rebuild original vehicle meshes and sprites run `blender -b -t 2 -P car.py` in this folder with Blender 4.5. Convert the resulting PNGs with ImageMagick: `for f in assets/v*.png; do convert "$f" -quality 94 "art/$(basename "$f" .png).webp"; done`. Then rebuild the game.

The landscape of Pine Pass uses an adapted crop of the user's `IMG_4653.jpeg`; keep the supplied image's rights in mind before public distribution. [Poly Haven](https://polyhaven.com/license) CC0 inputs: [Asphalt 02](https://polyhaven.com/a/asphalt_02), [Road Damaged](https://polyhaven.com/a/road_damaged), [Gravel Road](https://polyhaven.com/a/gravel_road), [Forest Ground 04](https://polyhaven.com/a/forest_ground_04), [Grass Path 2](https://polyhaven.com/a/grass_path_2), [Drakensberg Solitary Mountain](https://polyhaven.com/a/drakensberg_solitary_mountain) and [Kiara 8 Sunset](https://polyhaven.com/a/kiara_8_sunset).

Vehicle class and wheel research: [Mazda MX-5 Miata](https://www.mazdausa.com/vehicles/mx-5-miata/compare-vehicle-specs-and-trims), [Subaru Crosstrek Wilderness](https://www.subaru.com/vehicles/crosstrek/wilderness.html), [Ford F-150 Raptor](https://www.ford.com/trucks/f150/models/raptor/). The playable vehicles are fictional designs with gameplay-tuned parameters, not copies of production cars or manufacturer test data.

Barlow and Barlow Condensed by Jeremy Tribby are bundled through Fontsource under the SIL Open Font License (see `FONT-LICENSE.txt`).
