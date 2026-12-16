# Drones (GLB)

```text
drones/
├── mq9_reaper.glb        # General Atomics MQ-9 Reaper UCAV (textured, ~10.69 m raw, targetLength 11.0 m)
├── fixedwing_uav.glb     # Twin-Boom Fixed-Wing UAV (8 animations: propeller + gimbal, targetLength 6.5 m)
├── quadcopter_drone.glb  # Camera Quadcopter Drone (clean PBR materials, targetHeight 0.28 m)
├── cuas_drone.glb        # Counter-UAS Quadcopter Drone (already ~0.55 m real scale, targetLength 0.55 m)
└── aselsan_cats_cam.glb  # Aselsan CATS EO/IR Drone Camera Turret (PBR + transparent glass, targetHeight 0.52 m)
```

## Conventions
- Units: metres (use `targetLength` or `targetHeight` from `catalog.json` with `THREE.Box3` for uniform scaling).
- Orientation: `+Y` up, nose / front / camera lens facing `+Z`, origin centred in X/Z with `y = 0` at the lowest point.
- Animations: `fixedwing_uav.glb` includes 8 baked animations (load with `THREE.AnimationMixer` from `gltf.animations`).

## Loading in Three.js r128
```js
const loader = new THREE.GLTFLoader();
loader.load(
  'https://cdn.jsdelivr.net/gh/jack12554/Roblox-video-creator@main/drones/mq9_reaper.glb',
  (gltf) => {
    const drone = gltf.scene;
    const box = new THREE.Box3().setFromObject(drone);
    const size = box.getSize(new THREE.Vector3());
    const scale = 11.0 / size.z; // targetLength from catalog.json
    drone.scale.setScalar(scale);
    const fitted = new THREE.Box3().setFromObject(drone);
    drone.position.y -= fitted.min.y; // sit on groundY = 0
    scene.add(drone);
  }
);
```
