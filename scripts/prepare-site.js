const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const skip = new Set([
  "node_modules",
  "dist",
  "vendor",
  ".git",
  ".vercel",
  "scripts",
  ".logs",
]);

function copyThree(destRoot) {
  const threeRoot = path.join(root, "node_modules", "three");
  const dest = path.join(destRoot, "vendor", "three");
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(path.join(dest, "build"), { recursive: true });
  // three.module.js re-exports from three.core.js, so ship both.
  for (const file of ["three.module.js", "three.core.js"]) {
    fs.copyFileSync(path.join(threeRoot, "build", file), path.join(dest, "build", file));
  }
  fs.cpSync(path.join(threeRoot, "examples", "jsm"), path.join(dest, "examples", "jsm"), {
    recursive: true,
  });
}

// ez-tree grows the intro's trees in the browser; its ES build is one file
// with the bark and leaf textures embedded.
function copyEzTree(destRoot) {
  const dest = path.join(destRoot, "vendor", "ez-tree");
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  fs.copyFileSync(
    path.join(root, "node_modules", "@dgreenheck", "ez-tree", "build", "ez-tree.es.js"),
    path.join(dest, "ez-tree.es.js"),
  );
}

// procedural-animals rigs and animates the intro's animals. Ship its source,
// minus the species the farm doesn't use.
const FARM_SPECIES = new Set(["cow", "pig", "sheep", "goat", "chicken"]);
function copyAnimals(destRoot) {
  const pkg = path.join(root, "node_modules", "procedural-animals");
  const dest = path.join(destRoot, "vendor", "procedural-animals");
  const speciesDir = path.join(pkg, "src", "species");
  fs.rmSync(dest, { recursive: true, force: true });
  fs.cpSync(path.join(pkg, "src"), path.join(dest, "src"), {
    recursive: true,
    filter: (src) => {
      const rel = path.relative(speciesDir, src);
      if (rel === "" || rel.startsWith("..")) return !src.endsWith(".d.ts");
      return FARM_SPECIES.has(rel.split(path.sep)[0]);
    },
  });
  fs.copyFileSync(path.join(pkg, "LICENSE"), path.join(dest, "LICENSE"));
}

function copySite(dist) {
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist, { recursive: true });
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    fs.cpSync(path.join(root, entry.name), path.join(dist, entry.name), {
      recursive: true,
    });
  }
}

copyThree(root);
copyEzTree(root);
copyAnimals(root);
const dist = path.join(root, "dist");
copySite(dist);
copyThree(dist);
copyEzTree(dist);
copyAnimals(dist);
