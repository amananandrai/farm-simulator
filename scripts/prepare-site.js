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
  fs.copyFileSync(
    path.join(threeRoot, "build", "three.module.js"),
    path.join(dest, "build", "three.module.js"),
  );
  fs.cpSync(path.join(threeRoot, "examples", "jsm"), path.join(dest, "examples", "jsm"), {
    recursive: true,
  });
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
const dist = path.join(root, "dist");
copySite(dist);
copyThree(dist);

// The 33 MB combined tree file is only the source for scripts/split-trees.js;
// the site loads the per-tree OBJs it produces.
fs.rmSync(path.join(dist, "assets", "imported", "22-trees_9_obj", "trees9.obj"), { force: true });
