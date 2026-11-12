/**
 * animal-wander.js
 * Free-roaming wander for the intro's farm animals, outside the front fence.
 * Plain math with no Three.js dependency, so the WebGL scene (scene3d.js) and
 * the Canvas 2D fallback (intro-local-obj.js) share the exact same behaviour.
 *
 * Coordinates: x/z on the ground plane, heading in radians about +Y with
 * heading 0 facing +Z (the direction the FarmAnimals models face).
 */

// Front fence line (mirrors FARM.frontZ in farm-layout.js) and the road beyond.
const FENCE_Z       = 9;
export const PATH_Z = 14.5;

// Open ground outside the front fence where the animals roam. It runs along
// most of the fence and over the near edge of the lane; past ROAM_MAX_Z the
// animals would drop out of the intro camera's view.
const ROAM_AREA = { minX: -39, maxX: 39, minZ: FENCE_Z + 0.4, maxZ: 13.6 };

// Per species: walking speed (m/s), body radius (half its length, for spacing),
// step rate and sway (only used by the Canvas fallback's stand-in gait), how
// far from its starting spot an animal may roam along the fence, and how often
// it breaks into a trot.
const SPECIES = {
  pig:     { speed: 0.70, radius: 0.70, stepRate: 2.6, sway: 0.05, roam: 11, trotChance: 0.15 },
  cow:     { speed: 0.80, radius: 1.15, stepRate: 1.6, sway: 0.03, roam: 16, trotChance: 0.04 },
  sheep:   { speed: 0.70, radius: 0.65, stepRate: 2.4, sway: 0.04, roam: 13, trotChance: 0.10 },
  goat:    { speed: 0.80, radius: 0.60, stepRate: 2.6, sway: 0.04, roam: 12, trotChance: 0.15 },
  chicken: { speed: 0.45, radius: 0.22, stepRate: 5.0, sway: 0.08, roam: 10, trotChance: 0.25 },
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
 * @param {string} opts.species  Key into SPECIES (e.g. "cow")
 * @param {number} opts.x, opts.z, opts.heading  Starting pose
 * @param {number} opts.height   Model height (scales bob and step rate)
 * @param {number} [opts.radius] Half the model's longest horizontal side
 *                                (defaults to the species' own)
 */
export function createWalker({ species, x, z, heading, height, radius }) {
  const kind = SPECIES[species] ?? SPECIES.sheep;
  radius ??= kind.radius;
  // Keep the body clear of the fence. Using 80% of the half-length lets a
  // nose poke through the rails, which reads as grazing, not clipping.
  const inset = radius * 0.8;
  const area = {
    minX: ROAM_AREA.minX + inset, maxX: ROAM_AREA.maxX - inset,
    minZ: ROAM_AREA.minZ + inset, maxZ: ROAM_AREA.maxZ - inset,
  };
  // Scatter the starting pose a little so each visit opens on a different
  // arrangement of the herd.
  return {
    x: clamp(x + randRange(-2, 2), area.minX, area.maxX),
    z: randRange(area.minZ, area.maxZ),
    heading: heading + randRange(-Math.PI, Math.PI),
    bob: 0,   // vertical step bounce, world units
    roll: 0,  // side-to-side sway, radians about the body's forward axis
    area,
    homeX: x,
    roam: kind.roam,
    radius,
    height,
    // Personality: some animals are quicker, some fidget more between strolls.
    speed: kind.speed * randRange(0.8, 1.25),
    restless: Math.random(),
    trotChance: kind.trotChance,
    stepRate: kind.stepRate / Math.max(0.4, height),
    sway: kind.sway,
    target: null,
    trotting: false,
    moveTime: 0,
    avoidTimer: 0,   // seconds left to finish turning away from a neighbour
    blockedCount: 0, // detours tried in a row without getting clear
    clock: 0,
    noisePhase: [Math.random() * 10, Math.random() * 10],
    // Short random start so the herd doesn't set off in lockstep.
    idleTimer: randRange(0, 0.8),
    stepPhase: Math.random() * Math.PI * 2,
  };
}

/** True if the straight walk to (x, z) keeps clear of every other animal. */
function pathIsClear(walker, x, z, walkers) {
  const dx = x - walker.x, dz = z - walker.z;
  const len2 = dx * dx + dz * dz || 1;
  for (const other of walkers) {
    if (other === walker) continue;
    const t = clamp(((other.x - walker.x) * dx + (other.z - walker.z) * dz) / len2, 0, 1);
    const gap = Math.hypot(walker.x + dx * t - other.x, walker.z + dz * t - other.z);
    if (gap < (walker.radius + other.radius) * 0.8) return false;
  }
  return true;
}

function pickWanderTarget(walker, walkers, awayFrom = null) {
  const { area, x: px, z: pz } = walker;
  const minX = Math.max(area.minX, walker.homeX - walker.roam);
  const maxX = Math.min(area.maxX, walker.homeX + walker.roam);
  for (let i = 0; i < 12; i++) {
    // Mostly short strolls, now and then a long trek along the fence.
    const dist  = Math.random() < 0.18 ? randRange(9, 16) : randRange(2, 8);
    let angle   = Math.random() * Math.PI * 2;
    // The meadow is long and shallow, so lean strolls along the fence (±X).
    angle = Math.atan2(Math.sin(angle), Math.cos(angle) * 0.45);
    const x = clamp(px + Math.cos(angle) * dist, minX, maxX);
    const z = clamp(pz + Math.sin(angle) * dist, area.minZ, area.maxZ);
    if (Math.hypot(x - px, z - pz) < 1.2) continue;
    if (awayFrom) {
      if ((x - px) * (px - awayFrom.x) + (z - pz) * (pz - awayFrom.z) <= 0) continue;
    } else if (i < 8 && Math.abs(wrapAngle(Math.atan2(x - px, z - pz) - walker.heading)) > 2.0) {
      // Prefer somewhere broadly ahead, so a new stroll rarely starts with an
      // about-turn on the spot.
      continue;
    }
    // The meadow is shallow, so a stroll aimed past a neighbour ends in a
    // standoff. Look for open ground first.
    if (i < 9 && !pathIsClear(walker, x, z, walkers)) continue;
    return { x, z };
  }
  // Boxed in: head back toward home.
  return { x: clamp(walker.homeX, minX, maxX), z: randRange(area.minZ, area.maxZ) };
}

function startWalking(walker, walkers, awayFrom = null) {
  walker.target   = pickWanderTarget(walker, walkers, awayFrom);
  walker.trotting = Math.random() < walker.trotChance;
  walker.moveTime = 0;
}

/** Advance one walker by dtSec, avoiding the other walkers in the list. */
export function updateWalker(walker, dtSec, walkers) {
  walker.clock += dtSec;
  walker.avoidTimer = Math.max(0, walker.avoidTimer - dtSec);

  // Scattered start positions can spawn two animals overlapping. Ease such a
  // pair apart over a few frames (per call, not per second, so this also
  // settles while the intro clock is held during loading).
  for (const other of walkers) {
    if (other === walker) continue;
    const minGap = (walker.radius + other.radius) * 0.7;
    const gx = walker.x - other.x, gz = walker.z - other.z;
    const gap = Math.hypot(gx, gz);
    if (gap < minGap * 0.95) {
      const push = (minGap - gap) * 0.25;
      const nx = gap > 1e-6 ? gx / gap : 1, nz = gap > 1e-6 ? gz / gap : 0;
      walker.x = clamp(walker.x + nx * push, walker.area.minX, walker.area.maxX);
      walker.z = clamp(walker.z + nz * push, walker.area.minZ, walker.area.maxZ);
    }
  }

  if (walker.idleTimer > 0) {
    walker.idleTimer -= dtSec;
    // Settle the step bob back to rest while standing.
    walker.bob  *= 0.85;
    walker.roll *= 0.85;
    if (walker.idleTimer <= 0 && !walker.target) startWalking(walker, walkers);
    return;
  }
  if (!walker.target) startWalking(walker, walkers);

  const dx = walker.target.x - walker.x;
  const dz = walker.target.z - walker.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.4) {
    walker.target = null;
    // Restless animals often set straight off again; calmer ones stop to graze.
    if (Math.random() < 0.2 + walker.restless * 0.35) startWalking(walker, walkers);
    else walker.idleTimer = randRange(0.6, 2 + (1 - walker.restless) * 3);
    return;
  }

  // Gentle meander: a slowly drifting offset on the heading so paths curve
  // instead of running dead straight. It fades out on the final approach and
  // stays under ±0.6 rad, so the animal always closes in on its target.
  const [p1, p2] = walker.noisePhase;
  const meander = (0.35 * Math.sin(walker.clock * 0.7 + p1) + 0.2 * Math.sin(walker.clock * 1.9 + p2))
    * Math.min(1, dist / 2);

  // Turn toward the target at a limited rate. Forward speed scales with how
  // well we're facing it, so a big turn happens mostly on the spot instead of
  // tracing a loop around the target.
  const diff = wrapAngle(Math.atan2(dx, dz) + meander - walker.heading);
  const turnStep = 2.4 * dtSec;
  walker.heading = wrapAngle(walker.heading + Math.sign(diff) * Math.min(Math.abs(diff), turnStep));

  // Ease in from a standstill, and go faster when trotting.
  walker.moveTime += dtSec;
  const speed = walker.speed * (walker.trotting ? 1.8 : 1) * Math.min(1, 0.3 + walker.moveTime * 1.2);
  const pace = speed * Math.max(0, Math.cos(diff)) * dtSec;

  const { area } = walker;
  const nextX = clamp(walker.x + Math.sin(walker.heading) * pace, area.minX, area.maxX);
  const nextZ = clamp(walker.z + Math.cos(walker.heading) * pace, area.minZ, area.maxZ);

  // Don't walk into a neighbour: if this step closes in on one that's already
  // too near, hold still and head somewhere on the far side of it instead.
  for (const other of walkers) {
    if (other === walker) continue;
    const minGap = (walker.radius + other.radius) * 0.7;
    const nextGap = Math.hypot(nextX - other.x, nextZ - other.z);
    if (nextGap < minGap && nextGap < Math.hypot(walker.x - other.x, walker.z - other.z)) {
      // Pick the detour once, then give the turn time to finish. Choosing a
      // fresh target on every blocked frame made the heading chase a new
      // direction each time, which spun the animal round on the spot.
      if (walker.avoidTimer <= 0) {
        walker.blockedCount += 1;
        if (walker.blockedCount > 2) {
          // Hemmed in: stand and graze until the neighbours move on.
          walker.blockedCount = 0;
          walker.target = null;
          walker.idleTimer = randRange(0.8, 2.2);
        } else {
          // Pause a beat before turning away, like an animal that has
          // noticed its neighbour, so back-to-back detours don't read as
          // spinning.
          startWalking(walker, walkers, other);
          walker.idleTimer  = randRange(0.4, 1.2);
          walker.avoidTimer = walker.idleTimer + 1.2;
        }
      }
      walker.bob  *= 0.85;
      walker.roll *= 0.85;
      return;
    }
  }

  walker.blockedCount = 0;
  walker.x = nextX;
  walker.z = nextZ;

  // Procedural gait (the FBX animals ship without animation clips): a small
  // bounce per step plus a side-to-side sway, livelier at a trot.
  const gait = walker.trotting ? 1.5 : 1;
  walker.stepPhase += pace * walker.stepRate * Math.PI * 2;
  walker.bob  = Math.abs(Math.sin(walker.stepPhase)) * walker.height * 0.035 * gait;
  walker.roll = Math.sin(walker.stepPhase) * walker.sway * gait;
}
