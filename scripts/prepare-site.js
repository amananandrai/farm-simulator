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
const dist = path.join(root, "dist");
copySite(dist);
copyThree(dist);
copyEzTree(dist);
