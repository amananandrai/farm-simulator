# Browser Farm Simulator

Small browser-based farm simulation prototype built with HTML/CSS/JS canvas.

**Live:** https://farm-simulator-krishi.vercel.app/

## Run

```bash
npm install
npm run build
python3 -m http.server 8080 --directory dist
```

Then visit `http://localhost:8080`. `npm install` also prepares the repo root (`vendor/` and `assets/generated/`), so serving the root works too.

## Controls

- Move cursor: Arrow keys or WASD, or click a tile
- Select tool: `1` Hoe, `2` Seed, `3` Water, `4` Harvest, or click the toolbelt
- Select seed: click a seed card, `Q`/`E` to cycle, or hotkeys `5 6 7 8 9 0 - =` (first 8 seeds)
- Use tool: Space or Enter, the Use button, or double-click a tile
- Buy a pack of the selected seed: `B`
- End the day early: End Day button
- Continue after clearing a level: `N`
- Retry a failed level, or play again after winning: `R`
- Skip the intro: Escape or the Skip Intro button

## Rules

- 10 levels. Each has its own season length, daily actions, water tank and coin target; reach the target before the season ends.
- A crop grows overnight if it has moisture. Each crop has its own growth time, water capacity, sell price and trait, and gains mastery bonuses as you harvest it.
- Soil matters: rich soil grows faster and sells for more, sandy soil dries out faster, clay soaks up extra water but grows slower.
- Weeds and pests each halve a crop's growth. Hoe clears weeds; watering treats pests. Pest damage lowers the sale price.
- Using the Hoe twice on a growing crop pulls it up and returns the seed.
- The weather badge shows tonight's forecast; rain waters every crop.
- Each day has a quest that is always achievable with what is on the field. Completing quests on consecutive days builds a streak bonus (18% per day, up to 90%).
- Failing a level lets you retry that level; the quest streak resets.

## Intro scene assets

- Buildings and fences: Quaternius farm buildings (CC0), in `assets/imported/quaternius/OBJ/`.
- Trees: grown in the browser by [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT).
- Animals: [procedural-animals](https://github.com/majidmanzarpour/threejs-procedural-animals) (MIT), pinned to a commit in `package.json`. `scripts/bake-animals.mjs` builds each breed listed in `src/animal-builds.json` into `assets/generated/animals/` during `npm install` / `npm run build`.
- The farm layout (buildings, lanes, fences, fields, animals, trees) is in `src/farm-layout.js`.
- Game logic and the 2D field renderer are in `src/game.js`.
