# Aircraft (GLB)

```text
aircraft/
└── fighters/
    ├── f104_starfighter.glb   # Lockheed F-104 Starfighter (~17.79 m incl. pitot, targetLength 16.66 m, gear down, painted PBR materials)
    ├── su57_felon.glb         # Sukhoi Su-57 Felon (~17.17 m, targetLength 19.8 m, gear up / in-flight, painted PBR materials)
    ├── lockheed_jet.glb       # Lockheed Fighter Jet (~3.98 m raw, scale to targetLength 18.9 m, gear down, painted PBR materials)
    ├── f22_raptor.glb         # Lockheed Martin F-22 Raptor (~10.15 m raw, scale to targetLength 18.9 m, gear down, coloured PBR materials)
    └── su30mk.glb             # Sukhoi Su-30MK Flanker (~22.14 m, targetLength 21.9 m, in-flight, generated camo texture)
```

## Conventions
- Units: metres (use `targetLength` from `catalog.json` with `THREE.Box3` for uniform scaling).
- Orientation: `+Y` up, nose facing `+Z`, origin centred in X/Z with `y = 0` at the lowest point.
- Materials: All 3 models currently use plain PBR materials (no texture files were included with the source FBX files).

## Loading in Three.js r128
```js
const loader = new THREE.GLTFLoader();
loader.load(
  'https://cdn.jsdelivr.net/gh/jack12554/Roblox-video-creator@main/aircraft/fighters/su57_felon.glb',
  (gltf) => {
    const jet = gltf.scene;
    const box = new THREE.Box3().setFromObject(jet);
    const size = box.getSize(new THREE.Vector3());
    const scale = 19.8 / size.z; // targetLength from catalog.json
    jet.scale.setScalar(scale);
    const fitted = new THREE.Box3().setFromObject(jet);
    jet.position.y -= fitted.min.y; // sit on groundY = 0
    scene.add(jet);
  }
);
```
