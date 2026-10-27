// Splits the 22-trees_9 OBJ (one 33 MB file holding eight different trees
// laid out side by side) into one small OBJ per tree, so the intro only
// downloads the trees it actually places.
//
// Usage: node scripts/split-trees.js [TreeName ...]
// With no names, the variants used by src/scene3d.js are written.
const fs = require("fs");
const path = require("path");

const dir = path.resolve(__dirname, "..", "assets", "imported", "22-trees_9_obj");
const source = path.join(dir, "trees9.obj");
const DEFAULT_TREES = ["Walnut_L", "Sonnerat", "Bark___S", "Mossy_Tr"];
const wanted = new Set(process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT_TREES);

const lines = fs.readFileSync(source, "utf8").split(/\r?\n/);

// OBJ indices are global across the file, so collect every attribute first.
const v = [], vt = [], vn = [];
for (const line of lines) {
  if (line.startsWith("v ")) v.push(line);
  else if (line.startsWith("vt ")) vt.push(line);
  else if (line.startsWith("vn ")) vn.push(line);
}

// Group face lines by object.
const objects = new Map();
let current = null;
for (const line of lines) {
  if (line.startsWith("o ")) {
    current = { name: line.slice(2).trim(), material: null, faces: [] };
    objects.set(current.name, current);
  } else if (current && line.startsWith("usemtl ")) {
    current.material = line.slice(7).trim();
  } else if (current && line.startsWith("f ")) {
    current.faces.push(line);
  }
}

for (const name of wanted) {
  const obj = objects.get(name);
  if (!obj) {
    console.error(`No object named ${name} in trees9.obj`);
    process.exitCode = 1;
    continue;
  }

  // Re-index each attribute stream so the new file only holds what it uses.
  const maps = [new Map(), new Map(), new Map()];
  const pools = [v, vt, vn];
  const out = [[], [], []];
  const remap = (stream, idx) => {
    if (!idx) return "";
    const abs = Number(idx);
    const key = abs < 0 ? pools[stream].length + abs : abs - 1;
    let local = maps[stream].get(key);
    if (local === undefined) {
      out[stream].push(pools[stream][key]);
      local = out[stream].length;
      maps[stream].set(key, local);
    }
    return String(local);
  };

  const faces = obj.faces.map((line) => {
    const corners = line.slice(2).trim().split(/\s+/).map((corner) => {
      const [a, b, c] = corner.split("/");
      const parts = [remap(0, a)];
      if (b !== undefined || c !== undefined) parts.push(remap(1, b));
      if (c !== undefined) parts.push(remap(2, c));
      return parts.join("/");
    });
    return `f ${corners.join(" ")}`;
  });

  const file = path.join(dir, `tree_${name}.obj`);
  fs.writeFileSync(file, [
    `# ${name} split from trees9.obj by scripts/split-trees.js`,
    "mtllib trees9.mtl",
    `o ${name}`,
    ...out[0], ...out[1], ...out[2],
    `usemtl ${obj.material}`,
    "s 1",
    ...faces,
    "",
  ].join("\n"));
  console.log(`${path.relative(process.cwd(), file)}: ${out[0].length} vertices, ${faces.length} faces`);
}
