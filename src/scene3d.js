import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { MTLLoader } from "three/addons/loaders/MTLLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { Sky } from "three/addons/objects/Sky.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { PATH_Z, createWalker, updateWalker } from "./animal-wander.js";

const OBJ_BASE_PATH     = "./assets/imported/quaternius/OBJ/";
const FBX_BASE_PATH     = "./assets/imported/quaternius/FBX/";
const ANIMALS_BASE_PATH = "./assets/imported/FarmAnimals_v1.1/";
const TREE_PATH         = "./assets/imported/22-trees_9_obj/";

// Sun direction shared by the sky shader and the shadow-casting light.
export const SUN_PHI_DEG   = 45;
export const SUN_THETA_DEG = -30;

// Model cache to prevent redundant network requests
const modelCache = new Map();

// Shared layout config consumed by both renderers (exported for intro-local-obj.js)
export const MODEL_LAYOUT = [
  // ── Front row ────────────────────────────────────────────────────────────────
  { kind: "obj", name: "SmallBarn",    targetHeight: 4.5, position: [-16, 0,  2], rotationY: 0, palette: { body: "#d63a2a", roof: "#4a4a4a", trim: "#ffffff" } },
  { kind: "obj", name: "Silo",         targetHeight: 6.5, position: [-13, 0, -5], rotationY: 0, palette: { body: "#e85a3a", roof: "#f4f4f4" } },
  { kind: "obj", name: "Silo_House",   targetHeight: 5.8, position: [ -9, 0, -5], rotationY: 0, palette: { body: "#9db18d", roof: "#556b44" } },
  { kind: "obj", name: "Barn",         targetHeight: 5.8, position: [ -7, 0,  3], rotationY: 0, palette: { body: "#d63a2a", roof: "#4a4a4a", trim: "#ffffff" } },
  { kind: "fbx", name: "Pig",          targetHeight: 1.0, position: [-14, 0, 11.2], rotationY: 0.2, isAnimal: true },
  { kind: "fbx", name: "Pig",          targetHeight: 0.8, position: [-16, 0, 10.4], rotationY: -0.5, isAnimal: true },
  { kind: "fbx", name: "Pig",          targetHeight: 0.9, position: [-12.5, 0, 11.9], rotationY: 0.8, isAnimal: true },
  { kind: "obj", name: "TowerWindmill",targetHeight: 8.5, position: [ -2, 0, -4], rotationY: 0, palette: { body: "#b08f61", roof: "#5c4f3e" } },
  { kind: "fbx", name: "CowBlW",       targetHeight: 1.6, position: [-7, 0, 11.0], rotationY: 0.1, isAnimal: true },
  { kind: "fbx", name: "CowBlW",       targetHeight: 1.4, position: [-4.6, 0, 11.6], rotationY: -0.2, isAnimal: true },
  { kind: "fbx", name: "CowBlW",       targetHeight: 1.5, position: [-2.2, 0, 10.8], rotationY: 0.5, isAnimal: true },
  { kind: "fbx", name: "CowBlW",       targetHeight: 1.2, position: [-0.4, 0, 11.7], rotationY: -0.8, isAnimal: true },
  { kind: "obj", name: "BigBarn",      targetHeight: 7.2, position: [  3, 0,  4], rotationY: 0, palette: { body: "#d63a2a", roof: "#4a4a4a", trim: "#ffffff" } },
  { kind: "fbx", name: "SheepWhite",   targetHeight: 1.1, position: [3.5, 0, 11.0], rotationY: -0.3, isAnimal: true },
  { kind: "fbx", name: "SheepWhite",   targetHeight: 0.9, position: [5, 0, 10.3], rotationY: 0.4, isAnimal: true },
  { kind: "fbx", name: "SheepWhite",   targetHeight: 1.0, position: [6.5, 0, 11.4], rotationY: -0.1, isAnimal: true },
  { kind: "fbx", name: "SheepWhite",   targetHeight: 0.8, position: [4.8, 0, 12.0], rotationY: 0.6, isAnimal: true },
  { kind: "obj", name: "Well",         targetHeight: 2.5, position: [  9, 0,  5], rotationY: 0, palette: { body: "#8f7c66", roof: "#a64937" } },
  { kind: "fbx", name: "DuckWhite",    targetHeight: 0.5, position: [11, 0, 10.6], rotationY: 0.2, isAnimal: true },
  { kind: "fbx", name: "DuckWhite",    targetHeight: 0.4, position: [12, 0, 11.2], rotationY: 0.8, isAnimal: true },
  { kind: "fbx", name: "DuckWhite",    targetHeight: 0.5, position: [13, 0, 10.4], rotationY: -0.4, isAnimal: true },
  { kind: "fbx", name: "DuckWhite",    targetHeight: 0.45, position: [11.6, 0, 12.0], rotationY: 1.2, isAnimal: true },
  { kind: "fbx", name: "DuckWhite",    targetHeight: 0.4, position: [12.8, 0, 11.9], rotationY: -0.8, isAnimal: true },
  { kind: "obj", name: "ChickenCoop",  targetHeight: 3.2, position: [ 11, 0,  6], rotationY: 0, palette: { body: "#c84832", roof: "#4a4a4a", trim: "#ffffff" } },
  { kind: "fbx", name: "ChickenBrown", targetHeight: 0.6, position: [16.8, 0, 10.8], rotationY: -0.2, isAnimal: true },
  { kind: "fbx", name: "ChickenBrown", targetHeight: 0.5, position: [18, 0, 11.6], rotationY: 1.5, isAnimal: true },
  { kind: "fbx", name: "ChickenBrown", targetHeight: 0.55, position: [19.2, 0, 10.4], rotationY: -1.0, isAnimal: true },
  { kind: "fbx", name: "ChickenBrown", targetHeight: 0.45, position: [20.2, 0, 11.5], rotationY: 0.5, isAnimal: true },
  { kind: "fbx", name: "ChickenBrown", targetHeight: 0.6, position: [17.6, 0, 12.1], rotationY: 2.1, isAnimal: true },
  { kind: "obj", name: "Windmill",     targetHeight: 7.8, position: [ 14, 0, -3], rotationY: 0, palette: { body: "#9a8a6f", roof: "#4a4a4a" } },
  { kind: "obj", name: "WaterTower",   targetHeight: 7.5, position: [ 18, 0, -3], rotationY: 0, palette: { body: "#b89a7a", roof: "#6e5d4a" } },
  { kind: "obj", name: "OpenBarn",     targetHeight: 6.2, position: [ 22, 0,  4], rotationY: 0, palette: { body: "#d63a2a", roof: "#4a4a4a", trim: "#ffffff" } },

  // ── Back row (doubles the scene depth at Z = -11) ────────────────────────────
  { kind: "obj", name: "OpenBarn",     targetHeight: 6.2, position: [-19, 0, -11], rotationY: 0, palette: { body: "#c84020", roof: "#3d3d3d", trim: "#f0f0f0" } },
  { kind: "obj", name: "Silo_House",   targetHeight: 5.8, position: [-12, 0, -11], rotationY: 0, palette: { body: "#8ab07e", roof: "#4a5e35" } },
  { kind: "obj", name: "Barn",         targetHeight: 5.8, position: [ -5, 0, -11], rotationY: 0, palette: { body: "#bf3525", roof: "#424242", trim: "#f8f8f8" } },
  { kind: "obj", name: "TowerWindmill",targetHeight: 8.5, position: [  2, 0, -11], rotationY: 0, palette: { body: "#c4a26e", roof: "#6e5f4a" } },
  { kind: "obj", name: "SmallBarn",    targetHeight: 4.5, position: [  8, 0, -11], rotationY: 0, palette: { body: "#d63a2a", roof: "#4a4a4a", trim: "#ffffff" } },
  { kind: "obj", name: "WaterTower",   targetHeight: 7.5, position: [ 15, 0, -11], rotationY: 0, palette: { body: "#c4a87a", roof: "#7a6a52" } },
  { kind: "obj", name: "Windmill",     targetHeight: 7.8, position: [ 22, 0, -11], rotationY: 0, palette: { body: "#8a7a5f", roof: "#4a4a4a" } },

  // ── Trees: one variant per entry, split out of trees9.obj by scripts/split-trees.js ──
  { kind: "obj", name: "tree_Mossy_Tr", targetHeight: 12.0, position: [-24, 0, -19], rotationY: 0, customPath: TREE_PATH, mtl: "trees9", isTree: true },
  { kind: "obj", name: "tree_Walnut_L", targetHeight: 9.0, position: [-9, 0, -18], rotationY: 0.6, customPath: TREE_PATH, mtl: "trees9", isTree: true },
  { kind: "obj", name: "tree_Sonnerat", targetHeight: 7.5, position: [5, 0, -19], rotationY: 1.8, customPath: TREE_PATH, mtl: "trees9", isTree: true },
  { kind: "obj", name: "tree_Bark___S", targetHeight: 8.5, position: [18, 0, -18], rotationY: 2.6, customPath: TREE_PATH, mtl: "trees9", isTree: true },
  { kind: "obj", name: "tree_Mossy_Tr", targetHeight: 11.0, position: [30, 0, -19], rotationY: 4.0, customPath: TREE_PATH, mtl: "trees9", isTree: true },
  { kind: "obj", name: "tree_Walnut_L", targetHeight: 9.5, position: [-30, 0, -4], rotationY: 1.1, customPath: TREE_PATH, mtl: "trees9", isTree: true },
  { kind: "obj", name: "tree_Bark___S", targetHeight: 8.0, position: [-27, 0, 4], rotationY: 3.3, customPath: TREE_PATH, mtl: "trees9", isTree: true },
  { kind: "obj", name: "tree_Sonnerat", targetHeight: 7.0, position: [30, 0, 0], rotationY: 0.4, customPath: TREE_PATH, mtl: "trees9", isTree: true },
  { kind: "obj", name: "tree_Walnut_L", targetHeight: 8.5, position: [33, 0, -8], rotationY: 5.1, customPath: TREE_PATH, mtl: "trees9", isTree: true },
];

// Two parallel fence lines: one in front of the front row (Z=9), one between rows (Z=-2).
export const FENCE_Z         =  9;   // front fence — between camera and front buildings
export const FENCE_Z_BACK    = -2;   // back fence  — between front and back building rows
export const FENCE_TILE_W    = 4.0;  // approximate tile footprint width (overridden at runtime)
export const FENCE_START_X   = -50;
export const FENCE_END_X     =  50;

// ─── Material helpers ────────────────────────────────────────────────────────

function setMaterialColorSpace(material) {
  if (!material) return;
  
  // Ensure material has proper properties
  if (material.isMeshBasicMaterial || material.isMeshLambertMaterial || 
      material.isMeshPhongMaterial || material.isMeshStandardMaterial) {
    
    // Set proper color space for textures
    if (material.map) {
      material.map.colorSpace = THREE.SRGBColorSpace;
      material.map.needsUpdate = true;
    }
    if (material.emissiveMap) {
      material.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      material.emissiveMap.needsUpdate = true;
    }
    
    // Ensure material updates
    material.needsUpdate = true;
  }
}

function prepareObject(object, isAnimal) {
  object.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow    = true;
    child.receiveShadow = true;

    if (!child.material) {
      child.material = new THREE.MeshStandardMaterial({
        color: 0xa67a4f, roughness: 0.8, metalness: 0.1,
      });
    }

    const applyFixes = (mat) => {
      if (!mat) return;
      mat.wireframe   = false;       // never show wireframe
      mat.transparent = false;       // no transparency on buildings
      mat.opacity     = 1.0;
      mat.depthWrite  = true;
      mat.side        = THREE.DoubleSide; // fill gaps in OBJ interior geometry
      
      setMaterialColorSpace(mat);
      mat.needsUpdate = true;
    };

    if (Array.isArray(child.material)) {
      child.material.forEach(applyFixes);
    } else {
      applyFixes(child.material);
    }
  });
}

// ─── Geometry helpers ────────────────────────────────────────────────────────

const TREE_BARK      = new THREE.Color(0x6b4a32);
const TREE_LEAF_LOW  = new THREE.Color(0x3d6b2a);
const TREE_LEAF_HIGH = new THREE.Color(0x86b04c);

/**
 * The trees9 textures are leaf-card atlases saved as JPG, so there's no alpha
 * to cut the leaves out: every card renders as a grey/orange rectangle. Paint
 * the geometry instead: bark near the base and trunk axis, leaves elsewhere,
 * with a random shade per triangle for a dappled low-poly canopy.
 */
function colorizeTree(object) {
  object.traverse((child) => {
    if (!child.isMesh) return;
    // Clones share geometry; colour each source geometry once.
    const source = child.geometry;
    if (source.userData.treeColored) {
      child.geometry = source.userData.treeColored.geometry;
      child.material = source.userData.treeColored.material;
      return;
    }
    const geometry = source.index ? source.toNonIndexed() : source;
    const pos = geometry.attributes.position;
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    const height = Math.max(0.001, max.y - min.y);

    // Trunk axis: average x/z of the lowest 8% of vertices.
    let tx = 0, tz = 0, n = 0;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) - min.y < height * 0.08) { tx += pos.getX(i); tz += pos.getZ(i); n++; }
    }
    if (n) { tx /= n; tz /= n; }

    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i + 2 < pos.count; i += 3) {
      let y = 0, r = 0;
      for (let k = i; k < i + 3; k++) {
        y += (pos.getY(k) - min.y) / height / 3;
        r += Math.hypot(pos.getX(k) - tx, pos.getZ(k) - tz) / height / 3;
      }
      if (y < 0.45 && r < 0.06) c.copy(TREE_BARK);
      else c.copy(TREE_LEAF_LOW).lerp(TREE_LEAF_HIGH, Math.min(1, y * 1.1));
      c.multiplyScalar(0.82 + Math.random() * 0.3);
      for (let k = i; k < i + 3; k++) c.toArray(colors, k * 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    source.userData.treeColored = { geometry, material };
    child.geometry = geometry;
    child.material = material;
  });
}

function normalizeObjectHeight(object, targetHeight) {
  const bounds = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  bounds.getSize(size);

  if (size.y > 0) {
    object.scale.multiplyScalar(targetHeight / size.y);
  }

  const nb = new THREE.Box3().setFromObject(object);
  const center = new THREE.Vector3();
  nb.getCenter(center);
  object.position.x -= center.x;
  object.position.z -= center.z;
  object.position.y -= nb.min.y;
}

// ─── Windmill rotor (the model's own blade mesh, spun about its hub) ─────────

/**
 * Both windmill OBJs ship their sails as a separate "*_Blades_*" object that
 * is flat along Z. Re-centre that mesh on its hub so rotating it about Z spins
 * the sails in place, and return it (or null if the model has no rotor).
 */
function rigBladeRotor(object) {
  let rotor = null;
  object.traverse((child) => {
    if (!rotor && child.isMesh && /blades/i.test(child.name)) rotor = child;
  });
  if (!rotor) return null;

  // Clones share geometry, so shift it to the hub once and remember the pivot.
  const geometry = rotor.geometry;
  if (!geometry.userData.rotorPivot) {
    geometry.computeBoundingBox();
    const pivot = geometry.boundingBox.getCenter(new THREE.Vector3());
    geometry.translate(-pivot.x, -pivot.y, -pivot.z);
    geometry.userData.rotorPivot = pivot;
  }
  rotor.position.copy(geometry.userData.rotorPivot);
  return rotor;
}

function placeObject(scene, object, layout, spinTargets, walkers) {
  // Rig the rotor before measuring: its shared geometry is re-centred on the
  // hub, so the mesh must be back in place when the bounds are taken.
  const rotor = layout.name.toLowerCase().includes("windmill") ? rigBladeRotor(object) : null;
  if (rotor) spinTargets.push(rotor);

  normalizeObjectHeight(object, layout.targetHeight);
  prepareObject(object, layout.isAnimal);

  const holder = new THREE.Group();
  holder.position.set(...layout.position);
  holder.rotation.y = layout.rotationY;
  // Animals get an extra "body" group so the walk bob/sway never fights the
  // holder's position and heading, which the wander logic owns.
  const body = new THREE.Group();
  body.add(object);
  holder.add(body);
  scene.add(holder);

  if (layout.isTree) colorizeTree(object);

  if (layout.isAnimal) {
    // Footprint from the normalised model: animals face +Z, so size.z is body length.
    const size = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
    const walker = createWalker({
      species: layout.name,
      x: layout.position[0],
      z: layout.position[2],
      heading: layout.rotationY,
      height: layout.targetHeight,
      radius: Math.max(size.x, size.z) * 0.5,
    });
    walkers.push({ walker, holder, body });
  }
}

// ─── Model loading ───────────────────────────────────────────────────────────

/**
 * The Quaternius MTL files were exported from Blender with linear diffuse
 * values, but MTLLoader reads Kd as sRGB and darkens it again, which turns the
 * red barns near-black. Undo that conversion once per material (materials are
 * shared by every clone of a cached model) so the authored colours show.
 */
function restoreAuthoredColors(object) {
  const seen = new Set();
  object.traverse((child) => {
    if (!child.isMesh) return;
    for (const mat of [].concat(child.material)) {
      if (!mat || seen.has(mat) || mat.map || !mat.color) continue;
      seen.add(mat);
      mat.color.convertLinearToSRGB();
      // Matte painted wood: the exported 0.5 specular washes the colour out.
      if (mat.specular) mat.specular.setScalar(0.04);
    }
  });
}

function loadOBJModel(name, customPath, mtlName = name) {
  const path = customPath || OBJ_BASE_PATH;
  const cacheKey = `obj:${path}${name}`;

  if (modelCache.has(cacheKey)) {
    return modelCache.get(cacheKey).then((obj) => obj.clone(true));
  }

  const promise = new Promise((resolve, reject) => {
    const mtlLoader = new MTLLoader();
    mtlLoader.setPath(path);
    mtlLoader.load(
      `${mtlName}.mtl`,
      (materials) => {
        materials.preload();
        const objLoader = new OBJLoader();
        objLoader.setMaterials(materials);
        objLoader.setPath(path);
        objLoader.load(`${name}.obj`, (object) => {
          restoreAuthoredColors(object);
          resolve(object);
        }, undefined, reject);
      },
      undefined,
      reject,
    );
  });

  modelCache.set(cacheKey, promise);
  return promise.then((obj) => obj.clone(true));
}

function loadFBXModel(name, isAnimal = false, customPath = null) {
  let fullPath;
  if (customPath) {
    fullPath = `${customPath}${name}.fbx`;
  } else {
    const basePath = isAnimal ? ANIMALS_BASE_PATH : FBX_BASE_PATH;
    fullPath = `${basePath}${name}.fbx`;
  }
  const cacheKey = `fbx:${fullPath}`;

  if (modelCache.has(cacheKey)) {
    return modelCache.get(cacheKey).then((object) => {
      return isAnimal ? SkeletonUtils.clone(object) : object.clone(true);
    });
  }

  console.log(`Loading FBX: ${fullPath}`);

  const promise = new Promise((resolve, reject) => {
    const loader = new FBXLoader();
    loader.load(
      fullPath,
      (object) => {
        console.log(`✓ FBX loaded: ${name}`);

        // Patch materials once for the cached template
        if (isAnimal) {
          // Quaternius animals are often exported at 1cm = 1unit. 0.8 is roughly 80cm.
          object.scale.setScalar(0.85);
          object.traverse((child) => {
            if (child.isMesh || child.isSkinnedMesh) {
              child.castShadow = true;
              child.receiveShadow = true;

              const fixMat = (mat) => {
                if (!mat) {
                  return new THREE.MeshStandardMaterial({
                    color: 0xc8a87a,
                    roughness: 0.82,
                    metalness: 0.02,
                    wireframe: false,
                    transparent: false,
                    opacity: 1.0,
                    depthWrite: true,
                    side: THREE.FrontSide,
                  });
                }
                mat.wireframe = false;
                mat.transparent = false;
                mat.opacity = 1.0;
                mat.depthWrite = true;
                mat.side = Math.max(mat.side || 0, THREE.FrontSide);
                mat.needsUpdate = true;
                return mat;
              };

              if (Array.isArray(child.material)) {
                child.material = child.material.map(fixMat);
              } else {
                child.material = fixMat(child.material);
              }
            }
          });
        } else {
          object.traverse((child) => {
            if (child.isMesh) {
              if (!child.material || (Array.isArray(child.material) && child.material.length === 0)) {
                child.material = new THREE.MeshStandardMaterial({
                  color: 0xa67a4f,
                  roughness: 0.8,
                  metalness: 0.1,
                });
              }
              if (Array.isArray(child.material)) {
                child.material = child.material.map(
                  (mat) => mat || new THREE.MeshStandardMaterial({ color: 0xa67a4f, roughness: 0.8, metalness: 0.1 }),
                );
              }
            }
          });
        }

        resolve(object);
      },
      (progress) => {
        if (progress.lengthComputable) {
          const percent = ((progress.loaded / progress.total) * 100).toFixed(1);
          console.log(`  Loading ${name}: ${percent}%`);
        }
      },
      (error) => {
        console.error(`❌ Failed to load FBX: ${fullPath}`, error);
        reject(error);
      },
    );
  });

  modelCache.set(cacheKey, promise);
  return promise.then((object) =>
    isAnimal ? SkeletonUtils.clone(object) : object.clone(true),
  );
}

function createFallbackMesh(layout) {
  // Create animal-specific fallback colors
  const animalColors = {
    'Pig': 0xf5c4d4,
    'CowBlW': 0xffffff,
    'SheepWhite': 0xf8f8f8,
    'ChickenBrown': 0x8b4513,
    'DuckWhite': 0xfafafa,
  };
  
  const color = layout.isAnimal && animalColors[layout.name] 
    ? animalColors[layout.name] 
    : 0xa67a4f;
  
  // Animals get a body-shaped box (longer along +Z, their facing direction).
  const h = layout.targetHeight;
  const mesh = new THREE.Mesh(
    layout.isAnimal ? new THREE.BoxGeometry(h * 0.6, h * 0.7, h * 1.2) : new THREE.BoxGeometry(2.4, h, 2.4),
    new THREE.MeshStandardMaterial({ 
      color, 
      roughness: 0.86, 
      metalness: 0.03 
    }),
  );
  mesh.position.y = layout.targetHeight * 0.5;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  
  // Add a simple "head" for animals
  if (layout.isAnimal) {
    const headSize = layout.targetHeight * 0.3;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(headSize, 8, 8),
      new THREE.MeshStandardMaterial({ 
        color, 
        roughness: 0.8, 
        metalness: 0.05 
      })
    );
    head.position.set(0, h * 0.3, h * 0.6);
    head.castShadow = true;
    mesh.add(head);
  }
  
  return mesh;
}

// ─── Scene environment ───────────────────────────────────────────────────────

function addSky(scene, sunLight) {
  const sky = new Sky();
  sky.scale.setScalar(450);
  scene.add(sky);

  const sun = new THREE.Vector3();
  const uniforms = sky.material.uniforms;
  uniforms["turbidity"].value     = 2.5;
  uniforms["rayleigh"].value      = 2.2;
  uniforms["mieCoefficient"].value = 0.004;
  uniforms["mieDirectionalG"].value = 0.82;

  // Sun high in the front-left quadrant (camera side, +Z), so the building and
  // tree faces the intro camera sees are lit and shadows fall back and away.
  // phi is the angle down from straight overhead; theta is the azimuth from +Z.
  const phi   = THREE.MathUtils.degToRad(SUN_PHI_DEG);
  const theta = THREE.MathUtils.degToRad(SUN_THETA_DEG);
  sun.setFromSphericalCoords(1, phi, theta);
  uniforms["sunPosition"].value.copy(sun);

  // Sync directional light to sky sun
  sunLight.position.set(sun.x * 30, sun.y * 30, sun.z * 30);
}

function addGround(scene) {
  // Base grass
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 80),
    new THREE.MeshStandardMaterial({ color: 0x7ab356, roughness: 0.95, metalness: 0.01 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Field overlay — slightly raised to avoid z-fighting
  const field = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 30),
    new THREE.MeshStandardMaterial({ color: 0x5e8a3a, roughness: 0.96, metalness: 0.0 }),
  );
  field.rotation.x = -Math.PI / 2;
  field.position.set(0, 0.01, 0);
  field.receiveShadow = true;
  scene.add(field);

  // Dirt path — a lane running parallel to the fences (along X axis), in front
  // of the meadow. PlaneGeometry(width=X, height=Z); after rotation.x=-PI/2 the
  // second dimension becomes the Z extent on the ground.
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xc4a86a, roughness: 0.98, metalness: 0.0 });
  const path = new THREE.Mesh(new THREE.PlaneGeometry(100, 3.5), pathMat);
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.02, PATH_Z);
  path.receiveShadow = true;
  scene.add(path);

  // Wheel-track ruts running parallel to the path
  const rutMat = new THREE.MeshStandardMaterial({ color: 0xb08848, roughness: 0.99, metalness: 0.0 });
  for (const side of [-0.9, 0.9]) {
    const rut = new THREE.Mesh(new THREE.PlaneGeometry(100, 0.6), rutMat);
    rut.rotation.x = -Math.PI / 2;
    rut.position.set(0, 0.03, PATH_Z + side);
    rut.receiveShadow = true;
    scene.add(rut);
  }

  // Side (vertical) dirt paths running along Z axis to completely frame the layout
  for (const sideX of [FENCE_START_X - 2, FENCE_END_X + 2]) {
    const sidePath = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 30), pathMat);
    sidePath.rotation.x = -Math.PI / 2;
    sidePath.position.set(sideX, 0.02, 3); // Roughly centered front-to-back
    sidePath.receiveShadow = true;
    scene.add(sidePath);
    
    for (const sideOff of [-0.9, 0.9]) {
      const sideRut = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 30), rutMat);
      sideRut.rotation.x = -Math.PI / 2;
      sideRut.position.set(sideX + sideOff, 0.03, 3);
      sideRut.receiveShadow = true;
      scene.add(sideRut);
    }
  }

  // Ground-contact shadow planes under each building (fake AO blobs). Animals
  // move, so they rely on their real cast shadows instead.
  const aoMat = new THREE.MeshStandardMaterial({
    color: 0x1a2e10,
    transparent: true,
    opacity: 0.18,
    roughness: 1,
    depthWrite: false,
  });
  MODEL_LAYOUT.forEach(({ position, targetHeight, isAnimal }) => {
    if (isAnimal) return;
    const r = Math.max(1.2, targetHeight * 0.28);
    const blob = new THREE.Mesh(new THREE.CircleGeometry(r, 18), aoMat);
    blob.rotation.x = -Math.PI / 2;
    blob.position.set(position[0], 0.03, position[2]);
    scene.add(blob);
  });
}

function addGroundBounceFill(scene) {
  // Warm bounce light from below simulating GI off the field
  const bounce = new THREE.PointLight(0x9fc96e, 0.28, 80);
  bounce.position.set(2, 0.4, 2);
  scene.add(bounce);
}

async function buildAllFenceLines(scene) {
  // Load Fence tile once then clone it across both fence lines (front + back).
  let fenceMesh;
  try {
    fenceMesh = await loadOBJModel("Fence");
  } catch (err) {
    console.warn("⚠️ Fence.obj failed to load, skipping fence lines", err);
    return;
  }

  const rawBounds = new THREE.Box3().setFromObject(fenceMesh);
  const rawSize   = new THREE.Vector3();
  rawBounds.getSize(rawSize);
  const scaleFactor = 1.8 / Math.max(0.001, rawSize.y);
  const tileWidth   = rawSize.x * scaleFactor;

  prepareObject(fenceMesh);
  normalizeObjectHeight(fenceMesh, 1.8);

  // Place tiles along both front and back horizontal fence lines
  for (const fenceZ of [FENCE_Z, FENCE_Z_BACK]) {
    let x = FENCE_START_X;
    while (x <= FENCE_END_X) {
      const tile   = fenceMesh.clone(true);
      const holder = new THREE.Group();
      holder.position.set(x + tileWidth * 0.5, 0, fenceZ);
      holder.rotation.y = 0;
      holder.add(tile);
      scene.add(holder);
      x += tileWidth;
    }
  }

  // Add vertical (side) fences to enclose the side boundaries
  for (const fenceX of [FENCE_START_X, FENCE_END_X]) {
    // Start overlapping the back fence and run to the front fence
    let z = FENCE_Z_BACK;
    while (z <= FENCE_Z) {
      const tile   = fenceMesh.clone(true);
      const holder = new THREE.Group();
      holder.position.set(fenceX, 0, z + tileWidth * 0.5);
      holder.rotation.y = Math.PI / 2; // Rotate 90 degrees to face sideways
      holder.add(tile);
      scene.add(holder);
      z += tileWidth;
    }
  }
}

async function populateModels(scene, spinTargets, walkers, onProgress) {
  let loaded = 0;
  const animalLoadStatus = [];

  // Build both fence lines from a single OBJ load
  await buildAllFenceLines(scene);

  await Promise.all(
    MODEL_LAYOUT.map(async (layout) => {
      try {
        const object = layout.kind === "obj"
          ? await loadOBJModel(layout.name, layout.customPath, layout.mtl)
          : await loadFBXModel(layout.name, layout.isAnimal, layout.customPath);
        
        // Log successful animal loads
        if (layout.isAnimal) {
          console.log(`✓ Successfully placed animal: ${layout.name} at position`, layout.position);
          animalLoadStatus.push({ name: layout.name, status: 'success' });
        }
        
        placeObject(scene, object, layout, spinTargets, walkers);
      } catch (err) {
        console.warn(`Falling back for ${layout.name}:`, err);
        
        // More descriptive error for animals
        if (layout.isAnimal) {
          console.error(`❌ Failed to load animal FBX: ${layout.name}`, err.message || err);
          animalLoadStatus.push({ name: layout.name, status: 'failed', error: err.message });
        }
        
        placeObject(scene, createFallbackMesh(layout), layout, spinTargets, walkers);
      }
      loaded += 1;
      onProgress?.(loaded, MODEL_LAYOUT.length);
    }),
  );
  
  // Summary of animal loading
  if (animalLoadStatus.length > 0) {
    console.log('\n=== Farm Animals Loading Summary ===');
    animalLoadStatus.forEach(({ name, status, error }) => {
      if (status === 'success') {
        console.log(`✓ ${name}: Loaded successfully`);
      } else {
        console.log(`❌ ${name}: Failed - ${error || 'Unknown error'}`);
      }
    });
    console.log('===================================\n');
  } else {
    console.warn('⚠️ No animals were scheduled for placement in MODEL_LAYOUT.');
  }
}

// ─── Cinematic camera sequences ──────────────────────────────────────────────

function ease(t) {
  return t * t * (3 - 2 * t); // smoothstep
}

function easeOut(t) {
  return 1 - (1 - t) * (1 - t);
}

/** Three-phase sweep: left → right → left → ease to centre and hold */
function getCinematicPanCamera(frameTime) {
  const duration = 18000;
  const t        = Math.min(1, frameTime / duration);
  function smooth(x) { return x * x * (3 - 2 * x); }

  let trackX;
  if (t < 0.4) {
    trackX = -20 + 42 * smooth(t / 0.4);         // left → right
  } else if (t < 0.8) {
    trackX = 22 - 42 * smooth((t - 0.4) / 0.4);  // right → left
  } else {
    trackX = -20 + 20 * smooth((t - 0.8) / 0.2); // ease back to centre
  }

  // Camera sits in front of the scene (positive Z), slightly offset left of target
  // for a natural three-quarter viewing angle. Y=10 gives an immersive ground-level feel.
  return {
    pos:    [trackX - 6, 10, 22],
    target: [trackX,      2,  0],
  };
}

/** Alternate: four-shot cinematic sequence */
function getAlternateCinematicCamera(frameTime) {
  const t = (frameTime * 0.00015) % 1;

  if (t < 0.3) {
    const p = ease(t / 0.3);
    return {
      pos:    [18 - p * 6,  4 + p * 8,  5 - p * 3],
      target: [11.2 - p * 8, 4 + p, -1.5 - p * 3],
    };
  }
  if (t < 0.55) {
    const p     = (t - 0.3) / 0.25;
    const angle = Math.PI * 0.3 + p * Math.PI * 0.6;
    const r     = 20 - p * 2;
    return {
      pos:    [Math.cos(angle) * r, 11 + Math.sin(p * Math.PI) * 3, Math.sin(angle) * r],
      target: [-2 + p * 4, 3.5 - p, -2 + p * 2],
    };
  }
  if (t < 0.8) {
    const p = easeOut((t - 0.55) / 0.25);
    return {
      pos:    [-18 + p * 5, 14 - p * 6, 12 - p * 18],
      target: [-8.5 + p * 3, 4 - p * 1.5, -9 + p * 4],
    };
  }
  const p = ease((t - 0.8) / 0.2);
  return {
    pos:    [-13 + p * 13, 8 + p * 10, -6 + p * 27],
    target: [-5.5 + p * 5.5, 2.5 + p * 0.5, -5 + p * 5],
  };
}

// ─── Public API ──────────────────────────────────────────────────────────────

export function initFarm3DScene(canvas, onLoadingProgress) {
  if (!canvas) return { renderFrame: () => {}, resize: () => {}, dispose: () => {} };

  // ── Initialize state variables early to avoid Temporal Dead Zone issues ──
  let lastFrameTs = 0;
  let windAccum   = 0;
  let isLoaded    = false;
  let loadedCount = 0;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch (err) {
    console.error("WebGL renderer failed", err);
    return { renderFrame: () => {}, resize: () => {}, dispose: () => {} };
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // The physical Sky shader outputs HDR values; without tone mapping it clips
  // to a flat white haze.
  renderer.toneMapping         = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.85;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type    = THREE.PCFSoftShadowMap;

  // ── Scene ──
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x85c5f5); // Match CSS sky top
  scene.fog = new THREE.FogExp2(0xc8dff5, 0.008);

  // ── Lights ──
  const hemiLight = new THREE.HemisphereLight(0xd6ecff, 0x5a7040, 1.6);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff5d2, 3.0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  // Widened frustum to cover the full scene extent
  sunLight.shadow.camera.left   = -36;
  sunLight.shadow.camera.right  =  36;
  sunLight.shadow.camera.top    =  28;
  sunLight.shadow.camera.bottom = -28;
  sunLight.shadow.camera.near   =  0.5;
  sunLight.shadow.camera.far    = 100;
  sunLight.shadow.bias          = -0.0003;
  scene.add(sunLight);

  // Physical sky (sets sunLight position internally)
  addSky(scene, sunLight);
  addGround(scene);
  addGroundBounceFill(scene);

  // ── Camera ──
  const camera = new THREE.PerspectiveCamera(56, 1, 0.1, 400);

  // ── State (continued) ──
  const spinTargets = [];
  const walkers     = [];

  console.log(`[scene3d] Population started for ${MODEL_LAYOUT.length} models.`);
  populateModels(scene, spinTargets, walkers, (n, total) => {
    loadedCount = n;
    if (n === total) {
      console.log(`[scene3d] Loading complete: ${n}/${total}`);
      isLoaded = true;
    }
    onLoadingProgress?.(n, total);
  }).catch((err) => {
    console.error("[scene3d] Model population failed CRITICALLY", err);
    // Safety: mark as loaded anyway so we don't stay on blue screen
    isLoaded = true;
  });

  // ── Resize via ResizeObserver (not per-frame) ──
  function applySize() {
    const w = canvas.clientWidth  || canvas.width;
    const h = canvas.clientHeight || canvas.height;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  applySize();

  const resizeObserver = new ResizeObserver(applySize);
  resizeObserver.observe(canvas);

  // ── Loading overlay (drawn on top via 2D canvas overlay, if one is supplied) ──
  // We handle it in the render function by rendering a placeholder scene.
  const loadingGeo = new THREE.PlaneGeometry(1, 1); // dummy
  const loadingScene = new THREE.Scene();
  loadingScene.background = new THREE.Color(0xc2dff5);

  function tickAnimations(frameTime) {
    const delta  = frameTime - lastFrameTs;
    lastFrameTs  = frameTime;
    const dt     = Math.min(Math.max(delta, 0), 100);
    const dtSec  = dt * 0.001;
    
    // Windmills
    windAccum   += dt * 0.0012;  // ~1.2 rad/s → one full turn every ~5 s
    spinTargets.forEach((rotor) => {
      rotor.rotation.z = windAccum;
    });

    // Animals wander inside their pens
    const states = walkers.map((w) => w.walker);
    walkers.forEach(({ walker, holder, body }) => {
      updateWalker(walker, dtSec, states);
      holder.position.set(walker.x, 0, walker.z);
      holder.rotation.y = walker.heading;
      body.position.y   = walker.bob;
      body.rotation.z   = walker.roll;
    });
  }

  // ── Render functions ──

  /** Cinematic left→right pan (default intro) */
  function renderIntroFrame(frameTime = 0) {
    tickAnimations(frameTime);
    const { pos, target } = getCinematicPanCamera(frameTime);
    camera.position.set(...pos);
    camera.lookAt(...target);
    renderer.render(isLoaded ? scene : loadingScene, camera);
  }

  /** Four-shot cinematic sequence */
  function renderAlternateIntro(frameTime = 0) {
    tickAnimations(frameTime);
    const { pos, target } = getAlternateCinematicCamera(frameTime);
    camera.position.set(...pos);
    camera.lookAt(...target);
    renderer.render(isLoaded ? scene : loadingScene, camera);
  }

  /** Idle orbit — useful after intro completes */
  function renderIdleOrbit(frameTime = 0) {
    tickAnimations(frameTime);
    const t   = frameTime * 0.00008;
    const r   = 28;
    camera.position.set(Math.cos(t) * r, 13, Math.sin(t) * r);
    camera.lookAt(0, 3, 0);
    renderer.render(scene, camera);
  }

  /** Dispose all GPU resources */
  function dispose() {
    resizeObserver.disconnect();
    scene.traverse((obj) => {
      if (obj.isMesh) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material?.dispose();
        }
      }
    });
    renderer.dispose();
  }

  return {
    /** Primary render entry-point — stable left→right cinematic pan */
    renderFrame:          renderIntroFrame,
    renderIntroFrame,
    renderAlternateIntro,
    renderIdleOrbit,
    /** @deprecated use renderFrame */
    resize: applySize,
    dispose,
    /** True once all models have finished loading */
    get isLoaded() { return isLoaded; },
    get loadedCount() { return loadedCount; },
    get totalCount() { return MODEL_LAYOUT.length; },
  };
}