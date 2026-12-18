# Roblox Video Creator — 3D Asset Library

AI-ready 3D asset library for generating Three.js animated scenes and videos (16:9 or 9:16) using modular `.js` maps/characters and `.glb` 3D models.

## Folder Structure

```text
Roblox-video-creator/
├── catalog.json          # Master index of all assets (always read this first!)
├── README.md             # Guide for humans & AI agents
├── maps/                 # Complete 3D worlds (.js & .glb), incl. apex_all_rounder.js & battle_royale_mega_3d_map.glb (see catalog.json)
├── weapons/              # missiles/ (AGM-65, RGM-84, Mace, rocket) + launchers/ (S-400, Hawk rigged, Mace trailer/truck/complete)
├── aircraft/             # fighters/ (5 jets) + spirit/ (B-2 Spirit) + cargo/ (Apex Cargo A770F v2; see aircraft/README.md)
├── ships/                # Naval & civilian vessels (frigate.glb, superyacht.glb; see ships/README.md)
├── space/                # Celestial & astronomy models (globe.glb, solar_system.glb; see space/README.md)
├── drones/               # Military & camera drones + EO/IR turret (MQ-9 Reaper, Fixed-Wing UAV, Quadcopter, C-UAS, Aselsan CATS; see drones/README.md)
├── characters/           # rigged GLB characters, 261 animations each (see characters/README.md + animations.json)
├── buildings/            # Houses, schools, shops, towers (.glb or .js)
├── vehicles/             # Cars & supercars (Audi R8, Lamborghini, McLaren P1 GTR, Mercedes 560 SEL, Nissan GT-R Nismo 2022, Supra, etc.)
├── props/                # Trees, furniture, street props (.glb or .js)
└── examples/             # Starter 16:9 HTML scene template
```

## How to Add a New Model (`.glb` or `.js`)

1. Upload your file into the matching folder (`buildings/`, `vehicles/`, `aircraft/`, `ships/`, `space/`, `drones/`, `weapons/`, `props/`, `maps/`, or `characters/`).
2. Avoid spaces in filenames (use `modern_school.glb`, not `modern school (1).glb`).
3. Add one entry to `catalog.json` inside the matching list using this jsDelivr URL format:
   ```text
   https://cdn.jsdelivr.net/gh/jack12554/Roblox-video-creator@main/<folder>/<filename>
   ```
4. Example entry for a new `.glb` building:
   ```json
   {
     "id": "modern_school",
     "name": "Modern School",
     "type": "glb",
     "path": "buildings/modern_school.glb",
     "url": "https://cdn.jsdelivr.net/gh/jack12554/Roblox-video-creator@main/buildings/modern_school.glb",
     "targetHeight": 12,
     "groundY": 0,
     "tags": ["school", "building", "city"]
   }
   ```

## Instructions for AI Agents

When generating a 3D animated video from this repository:
1. **Read `catalog.json` first** to discover available maps, characters, buildings, vehicles, aircraft, ships, space, drones, weapons, and props.
2. **Use Three.js `r128`** (`https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`) and `GLTFLoader` (`https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/GLTFLoader.js`) for `.glb` assets.
3. **Load `.js` modules** via their `url` (or inline them into a single self-contained HTML file) and call their `initFunction`:
   - `const city = createNeoVistaCity(scene, { timeOfDay: 'day', clearRoadZ: [-10] });`
   - `const village = createSundarpurVillage(scene, { timeOfDay: 'golden', weather: 'clear' });` (use `village.getTerrainHeight(x, z)` for ground placement)
   - `const valley = createBorderValley(scene, { renderer, timeOfDay: 'day' });` (5.2km x 3.2km war-zone: use `valley.getTerrainHeight(x, z)`, `valley.cameraPresets`, `valley.update(dt, t)`; needs `logarithmicDepthBuffer: true`, camera far 13500)
   - `const lot = createApexParking(scene, { timeOfDay: 'sunset', includeParkedCars: true });`
   - `maps/battle_royale_mega_3d_map.glb`: 4.2km x 4.2km Battle Royale continent map (`.glb`); load via `GLTFLoader` at scale `1` (`groundY = 0`, camera `far >= 5000`).
   - Characters are `.glb` files with 261 animations: load with `GLTFLoader` + `AnimationMixer` (see `characters/README.md`; each file is ~15 MB, so the jsDelivr URL works).
4. **Auto-fit `.glb` models** using `THREE.Box3`: scale uniformly so model height equals `targetHeight` and shift `position.y` so its bounding-box minimum sits cleanly on `groundY`.
5. **Respect `clearRoadZ`** when placing characters on city roads so background traffic never clips through characters.
