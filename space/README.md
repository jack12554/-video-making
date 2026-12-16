# Space & Astronomy (GLB)

```text
space/
├── globe.glb          # 3D Globe + studio backdrop Plane (plain PBR materials; hide 'Plane' if only globe is needed)
└── solar_system.glb   # Sun + 8 planets + Moon + Saturn rings (13 plain PBR materials, emissive Sun)
```

## Notes
- Source `.obj` files did not include `.mtl` or image textures (`textured: false`), so clean plain PBR materials and smooth normals were applied.
- Both models are oversized / off-center in raw units — re-center and scale uniformly using `THREE.Box3`.

## Loading in Three.js r128
```js
const loader = new THREE.GLTFLoader();
loader.load(
  'https://cdn.jsdelivr.net/gh/jack12554/Roblox-video-creator@main/space/solar_system.glb',
  (gltf) => {
    const model = gltf.scene;
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = 100 / Math.max(size.x, size.y, size.z); // targetLength from catalog.json
    model.scale.setScalar(scale);
    model.position.copy(center).multiplyScalar(-scale);
    scene.add(model);
  }
);
```
