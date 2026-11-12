/**
 * intro-local-obj.js
 * Canvas 2D fallback renderer — draws farm OBJ models without WebGL.
 * Draws the same farm as scene3d.js: both read farm-layout.js, which has no
 * Three.js dependency, so this still works when Three.js fails to load.
 */

import { createWalker, updateWalker } from "./animal-wander.js";
import { FENCE_RUNS, GROUND_PATCHES, MODEL_LAYOUT, getCinematicPanCamera } from "./farm-layout.js";

// Sun direction (mirrors SUN_PHI_DEG / SUN_THETA_DEG in scene3d.js: 45° down
// from overhead, 30° left of the camera-facing +Z axis).
const SUN_DIR = (() => {
  const phi = Math.PI / 4, theta = -Math.PI / 6;
  return [Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta)];
})();

// Body colour per species: the shared layout leaves animal colours to the
// FBX materials, which this renderer doesn't load.
const ANIMAL_COLORS = {
  Pig:          "#f5c4d0",
  CowBlW:       "#4a3428",
  SheepWhite:   "#f0f0e8",
  DuckWhite:    "#f8f8f0",
  ChickenBrown: "#8b5a3c",
};

const LAYOUT = MODEL_LAYOUT.map((item) => ({ ...item, file: `${item.name}.obj` }));
const PATCH_COLORS = { dirt: "rgb(196,168,106)", rut: "rgb(176,136,72)", soil: "rgb(110,74,44)" };
const OBJ_BASE_PATH = "./assets/imported/quaternius/OBJ/";

// ─── Math helpers ────────────────────────────────────────────────────────────

function hexToRgb(hex) {
  const n = hex.replace("#", "");
  const s = n.length === 3
    ? `${n[0]}${n[0]}${n[1]}${n[1]}${n[2]}${n[2]}`
    : n;
  const v = Number.parseInt(s, 16);
  if (!Number.isFinite(v)) return { r: 170, g: 170, b: 170 };
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
}

function shadeRgb(rgb, lum) {
  const c = Math.max(0, Math.min(1.2, lum));
  return `rgb(${Math.round(rgb.r * c)},${Math.round(rgb.g * c)},${Math.round(rgb.b * c)})`;
}

const sub  = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const dot  = (a, b) =>  a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const cross = (a, b) => [
  a[1]*b[2] - a[2]*b[1],
  a[2]*b[0] - a[0]*b[2],
  a[0]*b[1] - a[1]*b[0],
];
function normalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0]/len, v[1]/len, v[2]/len];
}
function rotateY(v, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [v[0]*c - v[2]*s, v[1], v[0]*s + v[2]*c];
}

// ─── OBJ parsing / loading ───────────────────────────────────────────────────

function parseObj(text) {
  const vertices = [];
  const faces    = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line[0] === "#") continue;

    if (line.startsWith("v ")) {
      const p = line.split(/\s+/);
      if (p.length >= 4)
        vertices.push([+p[1] || 0, +p[2] || 0, +p[3] || 0]);
      continue;
    }

    if (line.startsWith("f ")) {
      const parts   = line.split(/\s+/).slice(1);
      const indices = [];
      for (const part of parts) {
        const raw = Number.parseInt(part.split("/")[0], 10);
        if (!Number.isFinite(raw)) continue;
        const idx = raw < 0 ? vertices.length + raw : raw - 1;
        if (idx >= 0 && idx < vertices.length) indices.push(idx);
      }
      for (let i = 1; i < indices.length - 1; i++)
        faces.push([indices[0], indices[i], indices[i + 1]]);
    }
  }
  return { vertices, faces };
}

function normalizeMesh(mesh, targetHeight) {
  const min = [ Infinity,  Infinity,  Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const v of mesh.vertices) {
    for (let i = 0; i < 3; i++) {
      if (v[i] < min[i]) min[i] = v[i];
      if (v[i] > max[i]) max[i] = v[i];
    }
  }
  const cx    = (min[0] + max[0]) * 0.5;
  const cz    = (min[2] + max[2]) * 0.5;
  const scale = targetHeight / Math.max(0.001, max[1] - min[1]);
  return {
    vertices: mesh.vertices.map((v) => [
      (v[0] - cx)    * scale,
      (v[1] - min[1]) * scale,
      (v[2] - cz)    * scale,
    ]),
    faces: mesh.faces,
  };
}

function createAnimalMesh(targetHeight) {
  const bodyWidth  = targetHeight * 0.55;
  const bodyDepth  = targetHeight * 0.9;   // animals are longer than they are tall
  const bodyHeight = targetHeight * 0.55;
  const legHeight  = targetHeight * 0.35;
  const headSize   = targetHeight * 0.32;

  const vertices = [];
  const faces    = [];

  // Body — sits on top of legs, so y starts at legHeight
  const hw = bodyWidth  / 2;
  const hd = bodyDepth  / 2;
  const bh = bodyHeight;
  const ly = legHeight;
  vertices.push(
    [-hw, ly,      -hd], [ hw, ly,      -hd], [ hw, ly,       hd], [-hw, ly,       hd], // bottom
    [-hw, ly + bh, -hd], [ hw, ly + bh, -hd], [ hw, ly + bh,  hd], [-hw, ly + bh,  hd], // top
  );
  faces.push(
    [0,2,1],[0,3,2],   // bottom
    [4,5,6],[4,6,7],   // top
    [0,1,5],[0,5,4],   // front (-Z)
    [3,6,2],[3,7,6],   // back  (+Z) -- note winding
    [0,4,7],[0,7,3],   // left
    [1,2,6],[1,6,5],   // right
  );

  // Head — forward in -Z, at upper body height
  const headY   = ly + bh * 0.65;
  const headFwd = hd + headSize * 0.4;   // in front of body along -Z
  const hs      = headSize / 2;
  const b       = vertices.length;
  vertices.push(
    [-hs, headY - hs, -headFwd - hs], [ hs, headY - hs, -headFwd - hs],
    [ hs, headY - hs, -headFwd + hs], [-hs, headY - hs, -headFwd + hs],
    [-hs, headY + hs, -headFwd - hs], [ hs, headY + hs, -headFwd - hs],
    [ hs, headY + hs, -headFwd + hs], [-hs, headY + hs, -headFwd + hs],
  );
  faces.push(
    [b,b+2,b+1],[b,b+3,b+2],
    [b+4,b+5,b+6],[b+4,b+6,b+7],
    [b,b+1,b+5],[b,b+5,b+4],
    [b+3,b+6,b+2],[b+3,b+7,b+6],
    [b,b+4,b+7],[b,b+7,b+3],
    [b+1,b+2,b+6],[b+1,b+6,b+5],
  );

  // Four legs
  const legW = bodyWidth * 0.18;
  const lh   = legW / 2;
  const legPositions = [
    [-hw * 0.55, -hd * 0.5],
    [ hw * 0.55, -hd * 0.5],
    [-hw * 0.55,  hd * 0.5],
    [ hw * 0.55,  hd * 0.5],
  ];
  for (const [lx, lz] of legPositions) {
    const lb = vertices.length;
    vertices.push(
      [lx-lh, 0,       lz-lh], [lx+lh, 0,       lz-lh],
      [lx+lh, 0,       lz+lh], [lx-lh, 0,       lz+lh],
      [lx-lh, legHeight, lz-lh], [lx+lh, legHeight, lz-lh],
      [lx+lh, legHeight, lz+lh], [lx-lh, legHeight, lz+lh],
    );
    faces.push(
      [lb,lb+1,lb+5],[lb,lb+5,lb+4],
      [lb+1,lb+2,lb+6],[lb+1,lb+6,lb+5],
      [lb+2,lb+3,lb+7],[lb+2,lb+7,lb+6],
      [lb+3,lb,lb+4],[lb+3,lb+4,lb+7],
      [lb+4,lb+5,lb+6],[lb+4,lb+6,lb+7],
    );
  }

  // Built head-first along -Z; turn it 180° so it faces +Z like the FBX
  // animals and the wander logic expect. A rotation keeps the face winding.
  return { vertices: vertices.map(([x, y, z]) => [-x, y, -z]), faces };
}

function createTreeMesh(targetHeight) {
  // Trunk box + three stacked 8-sided cones (a stylised conifer). The colour
  // heuristic in rasterise() paints everything above 35% height green.
  const trunkW = targetHeight * 0.08;
  const trunkH = targetHeight * 0.35;

  const vertices = [];
  const faces = [];

  const tw = trunkW / 2;
  vertices.push(
    [-tw, 0, -tw], [tw, 0, -tw], [tw, 0, tw], [-tw, 0, tw],
    [-tw, trunkH, -tw], [tw, trunkH, -tw], [tw, trunkH, tw], [-tw, trunkH, tw]
  );
  faces.push(
    [0,2,1],[0,3,2], [4,5,6],[4,6,7],
    [0,1,5],[0,5,4], [3,6,2],[3,7,6],
    [0,4,7],[0,7,3], [1,2,6],[1,6,5]
  );

  // Each tier: [base height, apex height, base radius] as fractions of targetHeight.
  const tiers = [[0.30, 0.68, 0.30], [0.50, 0.86, 0.23], [0.68, 1.00, 0.15]];
  const sides = 8;
  for (const [y0, y1, r0] of tiers) {
    const centre = vertices.length;
    vertices.push([0, y0 * targetHeight, 0]);
    const apex = vertices.length;
    vertices.push([0, y1 * targetHeight, 0]);
    const ring = vertices.length;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      vertices.push([Math.cos(a) * r0 * targetHeight, y0 * targetHeight, Math.sin(a) * r0 * targetHeight]);
    }
    for (let i = 0; i < sides; i++) {
      const p = ring + i;
      const q = ring + ((i + 1) % sides);
      faces.push([p, apex, q]);    // outward-facing side
      faces.push([centre, p, q]);  // downward-facing base
    }
  }

  return { vertices, faces };
}

async function loadMesh(file, targetHeight) {
  const res = await fetch(`${OBJ_BASE_PATH}${file}`);
  if (!res.ok) throw new Error(`HTTP ${res.status} loading ${file}`);
  return normalizeMesh(parseObj(await res.text()), targetHeight);
}

// ─── Drawing helpers ─────────────────────────────────────────────────────────

function drawBackdrop(ctx, w, h, horizonY = h * 0.57) {
  // Sky gradient down to the horizon. The sun sits behind the camera (see
  // SUN_DIR), so the sky carries no sun disc.
  const hz  = Math.max(0.05, Math.min(0.95, horizonY / h));
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0,  "#85c5f5");
  sky.addColorStop(hz, "#c8e8fc");
  sky.addColorStop(hz, "#a9cf8c");
  sky.addColorStop(1,  "#86b765");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
}

function drawLoadingState(ctx, w, h, message, loaded, total) {
  drawBackdrop(ctx, w, h);

  // Panel
  const px = w * 0.26, py = h * 0.36, pw = w * 0.48, ph = h * 0.26;
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = "rgba(25,54,36,0.25)";
  ctx.lineWidth = 1;
  ctx.strokeRect(px, py, pw, ph);

  ctx.fillStyle = "#1e3d28";
  ctx.font = "bold 18px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Building 3D scene…", w * 0.5, py + ph * 0.34);

  ctx.font = "13px Trebuchet MS, sans-serif";
  ctx.fillStyle = "#3a5c40";
  ctx.fillText(message, w * 0.5, py + ph * 0.58);

  // Progress bar
  if (total > 0) {
    const bx = px + pw * 0.1, by = py + ph * 0.74;
    const bw = pw * 0.8,      bh = 8;
    ctx.fillStyle = "rgba(0,0,0,0.12)";
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#4a8c5c";
    ctx.fillRect(bx, by, bw * (loaded / total), bh);
  }

  ctx.textAlign = "left";
}

// ─── Camera sequences (the default pan comes from farm-layout.js) ───────────────────────────────────

export function initFallbackObjIntro(canvas) {
  const ctx = canvas?.getContext("2d");
  if (!canvas || !ctx) return { renderFrame: () => {}, renderIntroFrame: () => {}, resize: () => {}, dispose: () => {} };

  // ── State ──
  const state = {
    loading:        true,
    failed:         false,
    loadingMessage: "Loading OBJ files…",
    loadedCount:    0,
    models:         [],
    walkers:        [],
  };

  // Delta-time windmill accumulator
  let windAccum    = 0;
  let lastFrameTs  = 0;

  // ── Asset loading ──
  // Load fence tile once, then tile it across the scene to build a continuous line.
  async function loadFenceTiles() {
    const fenceMesh = await loadMesh("Fence.obj", 1.8);
    let minX = Infinity, maxX = -Infinity;
    for (const v of fenceMesh.vertices) {
      if (v[0] < minX) minX = v[0];
      if (v[0] > maxX) maxX = v[0];
    }
    const tileWidth = Math.max(0.5, maxX - minX);
    const tiles = [];
    // Whole tiles along each run, stretched slightly to end on its corner
    // or gate post (mirrors buildAllFenceLines() in scene3d.js).
    for (const [x1, z1, x2, z2] of FENCE_RUNS) {
      const length = Math.hypot(x2 - x1, z2 - z1);
      const count  = Math.max(1, Math.round(length / tileWidth));
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        tiles.push({
          file: "Fence.obj",
          targetHeight: 1.8,
          position: [x1 + (x2 - x1) * t, 0, z1 + (z2 - z1) * t],
          rotationY: Math.atan2(z2 - z1, x2 - x1),
          scaleX: length / count / tileWidth,
          paletteRgb: { body: { r: 230, g: 230, b: 225 } },
          mesh: fenceMesh,
        });
      }
    }
    return tiles;
  }

  Promise.all([
    loadFenceTiles().catch(() => []),
    ...LAYOUT.map(async (layout) => {
      const file = layout.file ?? `${layout.name}.obj`;
      state.loadingMessage = `Loading ${file}…`;

      let mesh;
      
      // For animals and trees, create simple geometric shapes instead of loading huge OBJs
      if (layout.isAnimal) {
       mesh = normalizeMesh(createAnimalMesh(layout.targetHeight), layout.targetHeight);
      } else if (layout.isTree) {
       mesh = normalizeMesh(createTreeMesh(layout.targetHeight), layout.targetHeight);
      } else {
        mesh = await loadMesh(file, layout.targetHeight);
      }

      const paletteRgb = {};
      if (layout.palette) {
        if (layout.palette.body) paletteRgb.body = hexToRgb(layout.palette.body);
        if (layout.palette.roof) paletteRgb.roof = hexToRgb(layout.palette.roof);
        if (layout.palette.trim) paletteRgb.trim = hexToRgb(layout.palette.trim);
      }

      state.loadedCount += 1;
      const items = [{ ...layout, file, paletteRgb, mesh }];

      if (layout.isAnimal) {
        const species = layout.name;
        paletteRgb.body ??= hexToRgb(ANIMAL_COLORS[species] ?? "#c8b4aa");
        let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
        for (const [x, , z] of mesh.vertices) {
          minX = Math.min(minX, x); maxX = Math.max(maxX, x);
          minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
        }
        items[0].walker = createWalker({
          species,
          x: layout.position[0],
          z: layout.position[2],
          heading: layout.rotationY,
          height: layout.targetHeight,
          radius: Math.max(maxX - minX, maxZ - minZ) * 0.5,
        });
      }

      return items;
    }),
  ])
    .then(([fenceTiles, ...models]) => {
      state.models  = [...fenceTiles, ...models.flat()];
      state.walkers = state.models.filter((m) => m.walker).map((m) => m.walker);
      state.loading = false;
    })
    .catch((err) => {
      console.error("Local OBJ loading failed", err);
      state.loading        = false;
      state.failed         = true;
      state.loadingMessage = "Could not load assets.";
    });

  // ── Resize via ResizeObserver ──
  function applySize() {
    const w = canvas.clientWidth  || canvas.width;
    const h = canvas.clientHeight || canvas.height;
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width  = w;
      canvas.height = h;
    }
  }

  applySize();
  const resizeObserver = new ResizeObserver(applySize);
  resizeObserver.observe(canvas);

  // ── Core rasteriser ──
  function rasterise(frameTime, getCamera) {
    const w = canvas.width;
    const h = canvas.height;

    if (state.loading || state.failed) {
      drawLoadingState(ctx, w, h, state.loadingMessage, state.loadedCount, LAYOUT.length);
      return;
    }

    // Delta-time windmill rotation and animal wandering
    const dt     = Math.min(Math.max(frameTime - lastFrameTs, 0), 100);
    lastFrameTs  = frameTime;
    windAccum   += dt * 0.002;  // match scene3d.js speed: ~2 rad/s
    state.walkers.forEach((walker) => updateWalker(walker, dt * 0.001, state.walkers));

    const { pos: cameraPos, target } = getCamera(frameTime);
    const forward  = normalize(sub(target, cameraPos));
    const right    = normalize(cross(forward, [0, 1, 0]));
    const up       = cross(right, forward);
    const lightDir = SUN_DIR;
    const focal    = Math.min(w, h) * 1.08;
    const near     = 0.2;
    const cx       = w * 0.5;
    const cy       = h * 0.57;

    // Distant ground meets the sky where the view direction's pitch puts it.
    drawBackdrop(ctx, w, h, cy - focal * (-forward[1] / Math.hypot(forward[0], forward[2])));

    function project(p) {
      const c = sub(p, cameraPos);
      const z = dot(c, forward);
      if (z < near) return null;
      return [cx + (dot(c, right) * focal) / z, cy - (dot(c, up) * focal) / z];
    }

    // Flat rectangles on the ground, drawn under every model (they're at
    // y≈0, so nothing can be behind them). Split into small cells so the part
    // behind the camera can be skipped without losing the rest.
    function drawGroundRect(x0, x1, z0, z1, fill) {
      ctx.fillStyle = fill;
      const nx = Math.max(1, Math.ceil((x1 - x0) / 2));
      const nz = Math.max(1, Math.ceil((z1 - z0) / 2));
      const sx = (x1 - x0) / nx, sz = (z1 - z0) / nz;
      for (let i = 0; i < nx; i++) {
        for (let k = 0; k < nz; k++) {
          const xa = x0 + i * sx, xb = xa + sx * 1.03, za = z0 + k * sz, zb = za + sz * 1.03;
          const pts = [[xa, 0, za], [xb, 0, za], [xb, 0, zb], [xa, 0, zb]].map(project);
          if (pts.some((p) => !p)) continue;
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          for (let j = 1; j < 4; j++) ctx.lineTo(pts[j][0], pts[j][1]);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // Lanes, aprons, wheel tracks and crop soil from the shared layout
    for (const { x0, x1, z0, z1, kind } of GROUND_PATCHES) {
      drawGroundRect(x0, x1, z0, z1, PATCH_COLORS[kind]);
    }

    const polygons = [];

    for (const model of state.models) {
      // This file's rotateY() turns the opposite way to Three.js, so a walker
      // heading (Three.js convention, 0 = facing +Z) is negated here.
      const { walker } = model;
      const rotY   = walker ? -walker.heading : model.rotationY;
      const origin = walker ? [walker.x, 0, walker.z] : model.position;

      const worldVerts = model.mesh.vertices.map((v) => {
        let vx = v[0] * (model.scaleX ?? 1), vy = v[1], vz = v[2];
        if (model.isBlade) {
          // Spin blades around the Z axis relative to their hub
          const ca = Math.cos(-windAccum), sa = Math.sin(-windAccum);
          const ox = vx, oy = vy - model.hubY;
          vx = ox * ca - oy * sa;
          vy = ox * sa + oy * ca + model.hubY;
        }
        if (walker) {
          // Step sway about the body's forward (Z) axis, then the step bounce
          const cr = Math.cos(walker.roll), sr = Math.sin(walker.roll);
          [vx, vy] = [vx * cr - vy * sr, vx * sr + vy * cr + walker.bob];
        }
        const r = rotateY([vx, vy, vz], rotY);
        return [r[0] + origin[0], r[1] + origin[1], r[2] + origin[2]];
      });

      for (const face of model.mesh.faces) {
        const w1 = worldVerts[face[0]];
        const w2 = worldVerts[face[1]];
        const w3 = worldVerts[face[2]];
        if (!w1 || !w2 || !w3) continue;

        const c1 = sub(w1, cameraPos);
        const c2 = sub(w2, cameraPos);
        const c3 = sub(w3, cameraPos);

        const z1 = dot(c1, forward);
        const z2 = dot(c2, forward);
        const z3 = dot(c3, forward);
        if (z1 < near || z2 < near || z3 < near) continue;

        const pts = [
          [cx + (dot(c1, right) * focal) / z1, cy - (dot(c1, up) * focal) / z1],
          [cx + (dot(c2, right) * focal) / z2, cy - (dot(c2, up) * focal) / z2],
          [cx + (dot(c3, right) * focal) / z3, cy - (dot(c3, up) * focal) / z3],
        ];

        const normal = normalize(cross(sub(w2, w1), sub(w3, w1)));

        // ── Back-face culling: skip triangles facing away from the camera ──
        // This eliminates dark interior-frame faces that bleed through exterior walls.
        const faceToCamera = sub(cameraPos, w1);
        if (dot(normal, faceToCamera) <= 0) continue;

        const lum    = Math.max(0.30, Math.min(1.18, dot(normal, lightDir) * 0.70 + 0.45));

        // Colour selection heuristic
        const p           = model.paletteRgb ?? {};
        let   faceColor   = p.body ?? { r: 170, g: 170, b: 170 };
        const avgY        = (w1[1] + w2[1] + w3[1]) / 3;
        const heightRatio = (avgY - model.position[1]) / model.targetHeight;

       if (model.isAnimal) {
  faceColor = p.body ?? { r: 200, g: 180, b: 170 };
} else if (model.isTree) {
  faceColor = avgY > model.targetHeight * 0.35 ? { r: 76, g: 130, b: 64 } : { r: 92, g: 64, b: 51 };
} else if (model.file?.includes("Silo")) {
  if (heightRatio > 0.72 && p.roof) faceColor = p.roof;
} else if (model.file?.includes("Barn") || model.file?.includes("Coop")) {
  if (normal[1] > 0.5 && p.roof)         faceColor = p.roof;
  else if (heightRatio < 0.12 && p.trim)  faceColor = p.trim;
} else if (p.roof && normal[1] > 0.7) {
  faceColor = p.roof;
}

        polygons.push({ pts, depth: (z1 + z2 + z3) / 3, fill: shadeRgb(faceColor, lum) });
      }
    }

    // Painter's algorithm
    polygons.sort((a, b) => b.depth - a.depth);

    for (const poly of polygons) {
      ctx.beginPath();
      ctx.moveTo(poly.pts[0][0], poly.pts[0][1]);
      ctx.lineTo(poly.pts[1][0], poly.pts[1][1]);
      ctx.lineTo(poly.pts[2][0], poly.pts[2][1]);
      ctx.closePath();
      ctx.fillStyle = poly.fill;
      ctx.fill();
      // Stroke matches fill — prevents hairline pixel gaps without showing a wireframe skeleton
      ctx.strokeStyle = poly.fill;
      ctx.lineWidth   = 0.7;
      ctx.stroke();
    }
  }

  function renderIntroFrame(frameTime = 0) {
    rasterise(frameTime, getCinematicPanCamera);
  }

  function renderAlternateIntro(frameTime = 0) {
    rasterise(frameTime, getAlternateCinematicCamera);
  }

  function dispose() {
    resizeObserver.disconnect();
  }

  return {
    /** Default entry-point — stable left→right cinematic pan */
    renderFrame:          renderIntroFrame,
    renderIntroFrame,
    renderAlternateIntro,
    resize:  applySize,
    dispose,
    get isLoaded()    { return !state.loading && !state.failed; },
    get loadedCount() { return state.loadedCount; },
    get totalCount()  { return LAYOUT.length; },
  };
}