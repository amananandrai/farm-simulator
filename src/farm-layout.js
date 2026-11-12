/**
 * farm-layout.js
 * Where everything in the intro farm sits. Plain data with no Three.js
 * dependency, so the WebGL scene (scene3d.js) and the Canvas 2D fallback
 * (intro-local-obj.js) draw the same farm.
 *
 * Top view (x → right, z → toward the camera):
 *
 *   trees ─────────────────── windbreak ─────────────────── trees   z = -30
 *   ┌───────────────────────── back fence ─────────────────────┐    z = -25
 *   │ silos  store │ field A │ tower mill │ field B │ pump │ C │    z ≈ -15
 *   │══════════════════════ back lane ═════════════════════════│    z =  -9
 *   │ open barn │ barn │ big barn ║ well │ small barn │ coop │ garden  z ≈ -1
 *   │══════════════════════ yard lane ═════════╬═══════════════│    z =   6
 *   └──────────── front fence ───── gate ──────────────────────┘    z =   9
 *                 pasture (animals roam here)  ║ driveway
 *   ═════════════════════════ road ════════════════════════════     z = 14.5
 */

import { PATH_Z } from "./animal-wander.js";

// Farmyard bounds: the perimeter fence, and the gate the driveway comes through.
export const FARM = { minX: -40, maxX: 40, frontZ: 9, backZ: -25, gateHalfWidth: 2.6 };

const YARD_LANE_Z = 6;   // runs past the barn doors, just inside the front fence
const BACK_LANE_Z = -9;  // separates the barns from the fields and storage
const LANE_HALF   = 1.5;

const RED_BARN = { body: "#d63a2a", roof: "#4a4a4a", trim: "#ffffff" };

const building = (name, targetHeight, x, z, palette) =>
  ({ kind: "obj", name, targetHeight, position: [x, 0, z], rotationY: 0, palette });
// build: a key into animal-builds.json (which breed and individual). The
// species is the part before the dash; targetHeight is only used by the
// Canvas fallback, which draws a simple stand-in.
const STAND_IN_HEIGHT = { cow: 1.5, pig: 0.9, sheep: 1.0, goat: 0.9, chicken: 0.5 };
const animal = (build, x, z, rotationY) => {
  const name = build.split("-")[0];
  return { kind: "animal", name, build, targetHeight: STAND_IN_HEIGHT[name], position: [x, 0, z], rotationY, isAnimal: true };
};
// preset: an ez-tree preset name; seed picks the individual tree.
const tree = (preset, seed, targetHeight, x, z, rotationY) =>
  ({ kind: "tree", name: "tree", preset, seed, targetHeight, position: [x, 0, z], rotationY, isTree: true });

export const MODEL_LAYOUT = [
  // ── Barn row: doors face the yard lane, at least 3 units between walls ──────
  building("OpenBarn",    6.2, -32, -1, RED_BARN),
  building("Barn",        5.8, -21, -1, RED_BARN),
  building("BigBarn",     7.2, -10, -1, RED_BARN),
  building("Well",        2.5,   6,  1, { body: "#8f7c66", roof: "#a64937" }),
  building("SmallBarn",   4.5,  13, -1, RED_BARN),
  building("ChickenCoop", 3.2,  22,  0, { body: "#c84832", roof: "#4a4a4a", trim: "#ffffff" }),

  // ── Back row: grain storage, the tower mill at the end of the driveway, and
  //    the pump and water tower that feed the fields ────────────────────────────
  building("Silo",          6.5, -33, -14, { body: "#e85a3a", roof: "#f4f4f4" }),
  building("Silo",          6.5, -29, -14, { body: "#e85a3a", roof: "#f4f4f4" }),
  building("Silo_House",    5.8, -24, -14, { body: "#9db18d", roof: "#556b44" }),
  building("TowerWindmill", 8.5,   0, -15, { body: "#b08f61", roof: "#5c4f3e" }),
  building("Windmill",      7.8,  21.5, -14, { body: "#9a8a6f", roof: "#4a4a4a" }),
  building("WaterTower",    7.5,  27, -14, { body: "#b89a7a", roof: "#6e5d4a" }),

  // ── Animals: start spread along the pasture outside the front fence ─────────
  animal("pig-largewhite", -30.0, 11.2,  0.2),
  animal("pig-largewhite", -28.0, 10.4, -0.5),
  animal("pig-largewhite", -26.0, 11.9,  0.8),
  animal("cow-holstein", -18.0, 11.0,  0.1),
  animal("cow-hereford", -15.0, 11.6, -0.2),
  animal("cow-holstein", -12.0, 10.8,  0.5),
  animal("cow-hereford",  -9.0, 11.7, -0.8),
  animal("sheep-whiteface",  7.0, 11.0, -0.3),
  animal("sheep-suffolk",    9.0, 10.3,  0.4),
  animal("sheep-whiteface", 11.0, 11.4, -0.1),
  animal("sheep-suffolk",   13.0, 12.0,  0.6),
  animal("goat-saanen", 18.0, 10.6,  0.2),
  animal("goat-saanen", 20.0, 11.6, -0.4),
  animal("goat-saanen", 22.0, 10.8,  1.2),
  animal("chicken-red",     27.0, 10.8, -0.2),
  animal("chicken-leghorn", 28.5, 11.6,  1.5),
  animal("chicken-red",     30.0, 10.4, -1.0),
  animal("chicken-leghorn", 31.5, 11.5,  0.5),
  animal("chicken-red",     29.0, 12.1,  2.1),

  // ── Trees: a windbreak behind the back fence and a few down each side, all
  //    outside the yard so they never hide a building ───────────────────────────
  tree("Oak Large",    11, 13.0, -38, -32, 0.0),
  tree("Ash Medium",   12, 10.0, -24, -31, 0.6),
  tree("Aspen Medium", 13,  9.5, -10, -32, 1.8),
  tree("Oak Medium",   14, 10.0,   6, -31, 2.6),
  tree("Ash Large",    15, 12.5,  20, -32, 4.0),
  tree("Pine Medium",  16, 11.0,  35, -31, 1.1),
  tree("Aspen Large",  17, 11.0, -48, -15, 3.3),
  tree("Oak Small",    18,  7.5, -47,   1, 0.4),
  tree("Ash Medium",   19,  9.5,  47, -13, 5.1),
  tree("Aspen Small",  20,  7.5,  48,   3, 2.2),
];

// Perimeter fence as straight runs [x1, z1, x2, z2]; the front one is split
// either side of the gate.
export const FENCE_RUNS = [
  [FARM.minX, FARM.frontZ, -FARM.gateHalfWidth, FARM.frontZ],
  [FARM.gateHalfWidth, FARM.frontZ, FARM.maxX, FARM.frontZ],
  [FARM.minX, FARM.backZ, FARM.maxX, FARM.backZ],
  [FARM.minX, FARM.backZ, FARM.minX, FARM.frontZ],
  [FARM.maxX, FARM.backZ, FARM.maxX, FARM.frontZ],
];

// Crop plots: tilled soil with planted rows running front to back.
export const CROP_PLOTS = [
  { x0: -19, x1:  -5, z0: -23, z1: -12, crop: "#4f9a3a" },  // field A
  { x0:   5, x1:  17, z0: -23, z1: -12, crop: "#d8b84a" },  // field B (wheat)
  { x0:  31, x1:  38, z0: -23, z1: -12, crop: "#6fb04a" },  // field C
  { x0:  28, x1:  37, z0:  -4, z1:   2, crop: "#3f8f4a" },  // kitchen garden
];

// Flat ground rectangles, drawn in order: { x0, x1, z0, z1, kind }.
// kind: "dirt" lanes and aprons, "rut" wheel tracks, "soil" crop plots.
export const GROUND_PATCHES = [];

function lane(x0, x1, z0, z1) {
  GROUND_PATCHES.push({ x0, x1, z0, z1, kind: "dirt" });
  // Wheel tracks along the lane's long axis.
  for (const side of [-0.8, 0.8]) {
    if (x1 - x0 >= z1 - z0) {
      const z = (z0 + z1) / 2 + side;
      GROUND_PATCHES.push({ x0, x1, z0: z - 0.25, z1: z + 0.25, kind: "rut" });
    } else {
      const x = (x0 + x1) / 2 + side;
      GROUND_PATCHES.push({ x0: x - 0.25, x1: x + 0.25, z0, z1, kind: "rut" });
    }
  }
}
const apron = (x, halfWidth, z0, z1) =>
  GROUND_PATCHES.push({ x0: x - halfWidth, x1: x + halfWidth, z0, z1, kind: "dirt" });

// Road past the farm, and the driveway from it through the gate to the mill.
lane(-70, 70, PATH_Z - 1.75, PATH_Z + 1.75);
lane(-LANE_HALF, LANE_HALF, BACK_LANE_Z, PATH_Z - 1.75);
// The two lanes that cross the yard.
lane(FARM.minX + 2, FARM.maxX - 2, YARD_LANE_Z - LANE_HALF, YARD_LANE_Z + LANE_HALF);
lane(FARM.minX + 2, FARM.maxX - 2, BACK_LANE_Z - LANE_HALF, BACK_LANE_Z + LANE_HALF);
// Aprons joining each door to its lane.
for (const x of [-32, -21, -10, 13]) apron(x, 1.6, 1, YARD_LANE_Z - LANE_HALF);
apron(22, 1.2, 1, YARD_LANE_Z - LANE_HALF);                 // chicken coop
apron(6, 1.4, 0, YARD_LANE_Z - LANE_HALF);                  // well
apron(-28.5, 6.5, -13.2, BACK_LANE_Z - LANE_HALF);          // silo yard
apron(0, 2.2, -13.5, BACK_LANE_Z - LANE_HALF);              // tower mill
apron(24.2, 4.6, -13.2, BACK_LANE_Z - LANE_HALF);           // pump and water tower
for (const { x0, x1, z0, z1 } of CROP_PLOTS) GROUND_PATCHES.push({ x0, x1, z0, z1, kind: "soil" });

/**
 * Intro camera: tracks along the front of the farm left → right → left, then
 * eases to the gate and holds, looking up the driveway at the tower mill.
 * High and far enough back that both rows and the pasture stay in frame.
 */
export function getCinematicPanCamera(frameTime) {
  const t = Math.min(1, frameTime / 18000);
  const smooth = (x) => x * x * (3 - 2 * x);

  let trackX;
  if (t < 0.4)      trackX = -24 + 48 * smooth(t / 0.4);
  else if (t < 0.8) trackX =  24 - 48 * smooth((t - 0.4) / 0.4);
  else              trackX = -24 + 24 * smooth((t - 0.8) / 0.2);

  return {
    pos:    [trackX - 5, 12, 26],
    target: [trackX,      1.5, -4],
  };
}
