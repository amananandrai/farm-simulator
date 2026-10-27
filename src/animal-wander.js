/**
 * animal-wander.js
 * Pen-bound wandering for the intro's farm animals. Plain math with no
 * Three.js dependency, so the WebGL scene (scene3d.js) and the Canvas 2D
 * fallback (intro-local-obj.js) share the exact same behaviour.
 *
 * Coordinates: x/z on the ground plane, heading in radians about +Y with
 * heading 0 facing +Z (the direction the FarmAnimals models face).
 */

// Front fence line (mirrors FENCE_Z in scene3d.js) and the dirt lane in front
// of the meadow. The meadow between them is where the animals graze.
const FENCE_Z      = 9;
export const PATH_Z = 14.5;
const MEADOW_MIN_Z = FENCE_Z + 0.3;
const MEADOW_MAX_Z = PATH_Z - 1.9;

// One pen per species along the meadow. Animals pick wander targets inside
// their own pen, so they never stray into buildings, fences or each other's herd.
const ANIMAL_PENS = {
  Pig:          { minX: -18,   maxX: -10.5 },
  CowBlW:       { minX:  -9,   maxX:   1   },
  SheepWhite:   { minX:   2,   maxX:   8.5 },
  DuckWhite:    { minX:  10,   maxX:  14   },
  ChickenBrown: { minX:  15.5, maxX:  21.5 },
};

// Per-species gait: walking speed (units/s), step rate (steps per unit walked)
// and how much the body sways side to side on each step.
const ANIMAL_GAIT = {
  Pig:          { speed: 0.45, stepRate: 2.6, sway: 0.05 },
  CowBlW:       { speed: 0.40, stepRate: 1.6, sway: 0.03 },
  SheepWhite:   { speed: 0.45, stepRate: 2.4, sway: 0.04 },
  DuckWhite:    { speed: 0.35, stepRate: 6.0, sway: 0.14 },
  ChickenBrown: { speed: 0.55, stepRate: 5.0, sway: 0.08 },
};

const randRange = (min, max) => min + Math.random() * (max - min);
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

function wrapAngle(a) {
  while (a >  Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * @param {object} opts
 * @param {string} opts.species  Key into ANIMAL_PENS / ANIMAL_GAIT (e.g. "CowBlW")
 * @param {number} opts.x, opts.z, opts.heading  Starting pose
 * @param {number} opts.height   Model height (scales bob and step rate)
 * @param {number} opts.radius   Half the model's longest horizontal side
 */
export function createWalker({ species, x, z, heading, height, radius }) {
  const penX = ANIMAL_PENS[species] ?? { minX: x - 2, maxX: x + 2 };
  // Keep the whole body inside the pen. Using 80% of the half-length lets a
  // nose poke through the fence rails, which reads as grazing, not escaping.
  const inset = radius * 0.8;
  const pen = {
    minX: penX.minX + inset, maxX: penX.maxX - inset,
    minZ: MEADOW_MIN_Z + inset, maxZ: MEADOW_MAX_Z - inset,
  };
  const gait = ANIMAL_GAIT[species] ?? ANIMAL_GAIT.SheepWhite;
  return {
    x: clamp(x, pen.minX, pen.maxX),
    z: clamp(z, pen.minZ, pen.maxZ),
    heading,
    bob: 0,   // vertical step bounce, world units
    roll: 0,  // side-to-side sway, radians about the body's forward axis
    pen,
    radius,
    height,
    speed: gait.speed * randRange(0.85, 1.15),
    stepRate: gait.stepRate / Math.max(0.4, height),
    sway: gait.sway,
    target: null,
    // Stagger the herd so they don't all set off on the same frame.
    idleTimer: randRange(0, 3),
    stepPhase: Math.random() * Math.PI * 2,
  };
}

function pickWanderTarget(walker, awayFrom = null) {
  const { pen, x: px, z: pz } = walker;
  // Short, local strolls: stay near the current spot rather than sprinting
  // from one end of the pen to the other. When a neighbour is in the way,
  // only accept targets that lead away from it.
  for (let i = 0; i < 12; i++) {
    const x = clamp(px + randRange(-3, 3), pen.minX, pen.maxX);
    const z = randRange(pen.minZ, pen.maxZ);
    if (Math.hypot(x - px, z - pz) < 0.8) continue;
    if (awayFrom && (x - px) * (px - awayFrom.x) + (z - pz) * (pz - awayFrom.z) <= 0) continue;
    return { x, z };
  }
  return { x: (pen.minX + pen.maxX) / 2, z: (pen.minZ + pen.maxZ) / 2 };
}

function startIdle(walker, min = 1.5, max = 4.5) {
  walker.target = null;
  walker.idleTimer = randRange(min, max);
}

/** Advance one walker by dtSec, avoiding the other walkers in the list. */
export function updateWalker(walker, dtSec, walkers) {
  if (walker.idleTimer > 0) {
    walker.idleTimer -= dtSec;
    // Settle the step bob back to rest while standing.
    walker.bob  *= 0.85;
    walker.roll *= 0.85;
    if (walker.idleTimer <= 0) walker.target = pickWanderTarget(walker);
    return;
  }
  if (!walker.target) walker.target = pickWanderTarget(walker);

  const dx = walker.target.x - walker.x;
  const dz = walker.target.z - walker.z;
  if (Math.hypot(dx, dz) < 0.25) {
    startIdle(walker);
    return;
  }

  // Turn toward the target at a limited rate. Forward speed scales with how
  // well we're facing it, so a big turn happens mostly on the spot instead of
  // tracing a loop around the target.
  const diff = wrapAngle(Math.atan2(dx, dz) - walker.heading);
  const turnStep = 2.4 * dtSec;
  walker.heading = wrapAngle(walker.heading + Math.sign(diff) * Math.min(Math.abs(diff), turnStep));
  const pace = walker.speed * Math.max(0, Math.cos(diff)) * dtSec;

  const nextX = clamp(walker.x + Math.sin(walker.heading) * pace, walker.pen.minX, walker.pen.maxX);
  const nextZ = clamp(walker.z + Math.cos(walker.heading) * pace, walker.pen.minZ, walker.pen.maxZ);

  // Don't walk into a neighbour: if this step closes in on one that's already
  // too near, turn and head somewhere on the far side of it instead.
  for (const other of walkers) {
    if (other === walker) continue;
    const minGap = (walker.radius + other.radius) * 0.7;
    const nextGap = Math.hypot(nextX - other.x, nextZ - other.z);
    if (nextGap < minGap && nextGap < Math.hypot(walker.x - other.x, walker.z - other.z)) {
      walker.target = pickWanderTarget(walker, other);
      return;
    }
  }

  walker.x = nextX;
  walker.z = nextZ;

  // Procedural gait (the FBX animals ship without animation clips): a small
  // bounce per step plus a side-to-side sway.
  walker.stepPhase += pace * walker.stepRate * Math.PI * 2;
  walker.bob  = Math.abs(Math.sin(walker.stepPhase)) * walker.height * 0.035;
  walker.roll = Math.sin(walker.stepPhase) * walker.sway;
}
