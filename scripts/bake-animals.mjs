// Builds the intro's animals once, at install/build time, and stores each as a
// .animal file the browser loads in milliseconds. Building one in the browser
// takes a second or more per animal, which would stall the intro.
//
// Output goes to assets/generated/animals/ (git-ignored, like vendor/). A build
// is skipped when its file is already up to date. Nothing here fails the site
// build: if a bake goes wrong the scene builds that animal in the browser.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root   = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "assets", "generated", "animals");

try {
  const { quality, builds } = JSON.parse(fs.readFileSync(path.join(root, "src", "animal-builds.json"), "utf8"));
  const { version } = JSON.parse(
    fs.readFileSync(path.join(root, "node_modules", "procedural-animals", "package.json"), "utf8"),
  );
  const { buildAnimalData, writeBake } = await import("procedural-animals");
  fs.mkdirSync(outDir, { recursive: true });

  for (const [key, spec] of Object.entries(builds)) {
    const file  = path.join(outDir, `${key}.animal`);
    const stamp = JSON.stringify({ version, quality, ...spec });
    if (fs.existsSync(file) && fs.existsSync(`${file}.json`) && fs.readFileSync(`${file}.json`, "utf8") === stamp) continue;
    try {
      const { species, ...options } = spec;
      const started = Date.now();
      const data = await buildAnimalData(species, { ...options, quality, worker: false });
      fs.writeFileSync(file, new Uint8Array(writeBake(data)));
      fs.writeFileSync(`${file}.json`, stamp);
      console.log(`baked ${key} (${(fs.statSync(file).size / 1e6).toFixed(1)} MB, ${Date.now() - started} ms)`);
    } catch (err) {
      console.warn(`bake-animals: could not bake ${key}; it will be built in the browser instead.`, err);
    }
  }
} catch (err) {
  console.warn("bake-animals: skipped; animals will be built in the browser instead.", err);
}
