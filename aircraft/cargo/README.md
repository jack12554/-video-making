# Cargo Aircraft (GLB)

```text
aircraft/cargo/
└── apex_cargo_a770f_v2.glb   # Apex Cargo A770F v2 widebody freighter (64.5 m x 64.9 m x 18.65 m, PBR textured, gear down)
```

## Loading in Three.js r128
Already scaled in metres (`+Y` up, nose `+Z`, wheels at `y = 0`):
```js
const loader = new THREE.GLTFLoader();
loader.load(
  'https://cdn.jsdelivr.net/gh/jack12554/Roblox-video-creator@main/aircraft/cargo/apex_cargo_a770f_v2.glb',
  (gltf) => {
    scene.add(gltf.scene);
  }
);
```
