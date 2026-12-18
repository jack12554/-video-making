# Aircraft (GLB)

```text
aircraft/
├── fighters/
│   ├── f104_starfighter.glb   # Lockheed F-104 Starfighter (~17.79 m incl. pitot, targetLength 16.66 m, gear down, painted PBR materials)
│   ├── su57_felon.glb         # Sukhoi Su-57 Felon (~17.17 m, targetLength 19.8 m, gear up / in-flight, painted PBR materials)
│   ├── lockheed_jet.glb       # Lockheed Fighter Jet (~3.98 m raw, scale to targetLength 18.9 m, gear down, painted PBR materials)
│   ├── f22_raptor.glb         # Lockheed Martin F-22 Raptor (~10.15 m raw, scale to targetLength 18.9 m, gear down, coloured PBR materials)
│   └── su30mk.glb             # Sukhoi Su-30MK Flanker (~22.14 m, targetLength 21.9 m, in-flight, generated camo texture)
├── spirit/
│   └── b2_spirit.glb          # Northrop B-2 Spirit Stealth Aircraft (~51.88 m wingspan, 20.92 m long, in-flight, 1024px stealth composite texture + dark cockpit glass)
└── cargo/
    └── apex_cargo_a770f_v2.glb # Apex Cargo A770F v2 widebody freighter (64.5 m long, 64.9 m wingspan, gear down, full PBR textures)
```

## Conventions
- Units: metres (use `targetLength` from `catalog.json` with `THREE.Box3` for uniform scaling).
- Orientation: `+Y` up, nose facing `+Z`, origin centred in X/Z with `y = 0` at the lowest point.

## Loading in Three.js r128
```js
const loader = new THREE.GLTFLoader();
loader.load(
  'https://cdn.jsdelivr.net/gh/jack12554/Roblox-video-creator@main/aircraft/spirit/b2_spirit.glb',
  (gltf) => {
    const plane = gltf.scene;
    scene.add(plane); // already real-world scale (~20.9 m long, 51.9 m wingspan), nose +Z, y = 0 at lowest point
  }
);
```
