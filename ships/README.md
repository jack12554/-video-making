# Ships (GLB)

```text
ships/
├── frigate.glb     # Naval Frigate Warship (135.46 m long, 17.74 m beam, 34.0 m tall; 4 hull textures 1024px JPEG q85)
└── superyacht.glb  # Luxury Superyacht (120.20 m long, 26.38 m beam, 31.86 m tall; teak deck & fabric textures 1024px JPEG q85)
```

## Conventions
- Units: metres (already real-world scale).
- Orientation: `+Y` up, bow (front) facing `+Z`, origin centred in X/Z with `y = 0` at the keel bottom.
- Floating on water: shift `position.y` downward by the hull draft (`waterY - 3.04` for `frigate.glb`, `waterY - 5.89` for `superyacht.glb`) so the waterline sits cleanly on the ocean plane.

## Loading in Three.js r128
```js
const loader = new THREE.GLTFLoader();
loader.load(
  'https://cdn.jsdelivr.net/gh/jack12554/Roblox-video-creator@main/ships/frigate.glb',
  (gltf) => {
    const ship = gltf.scene;
    ship.position.set(0, -3.04, 0); // float at y = 0 ocean plane
    scene.add(ship);
  }
);
```
