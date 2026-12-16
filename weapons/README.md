# Weapons (GLB)

```text
weapons/
├── missiles/
│   ├── agm_65_maverick.glb     # 2.46 m real length (fit with targetLength), plain grey (no texture provided)
│   ├── rgm_84_harpoon.glb      # 5.2 m, plain light grey (no texture provided)
│   ├── mace_missile.glb        # 13.5 m, levelled, nose +Z, centred, textured
│   └── rocket.glb              # textured, model tilted ~45 deg in XY (rotation.z to level)
└── launchers/
    ├── mim_23_hawk_launcher.glb               # rigged: Root, Tower_rotation, Tower_angle, Tower_cylinder1/2
    ├── terracruzer_truck.glb                  # cab faces +Z
    ├── mace_launch_trailer.glb                # same frame as the truck
    └── mace_missile_launcher_complete.glb     # truck + trailer + missile on rail (~18.6 m)
```

## Mace assembly
`terracruzer_truck`, `mace_launch_trailer` and `mace_missile_launcher_complete` share one origin and orientation
(+Z forward, y = 0 on the ground). Add truck and trailer at the same position and they line up. The missile on its rail is
only inside `mace_missile_launcher_complete`; `mace_missile.glb` is a levelled standalone copy.

## Hawk launcher rig (Three.js)
```js
loader.load(url, (g) => {
  const tower = g.scene.getObjectByName('Tower_rotation');
  const elev  = g.scene.getObjectByName('Tower_angle');
  tower.rotation.y = Math.PI / 4;   // aim left/right
  elev.rotation.x  = -0.6;          // elevate (adjust sign/axis if needed)
  scene.add(g.scene);
});
```
No baked animations; animate the bones yourself.

## Auto-fit
Use `targetLength` / `targetHeight` from `catalog.json` with `THREE.Box3` (scale uniformly). Entries without a target are already in metres.
Textures are resized to 1024 px (rocket 2048) to keep GPU memory low.
