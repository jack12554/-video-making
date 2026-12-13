# AI Director Guide — Procedural Expressions & Situation-Based Movements

Use this guide whenever an AI generates a 3D animated video using `roblox_engine.js` + `roblox_presets.js` (70 characters).

## 1. Quick Setup (3 Lines)
Load Three.js r128, `roblox_engine.js`, and `roblox_presets.js`, then spawn any of the 70 characters from `characters_catalog.json`:
```js
const hero = createRobloxCharacter('Desi_Uncle', { scale: 0.46, position: { x: 0, y: 0.09, z: -10 }, rotationY: Math.PI / 2 });
scene.add(hero.root);
```

## 2. Exact Bone Rig & Rotation Axes (CRITICAL — Never Twist Limbs Backwards!)
Every character faces **`+Z`** in local space. Shoes touch **`y = 0`** inside `root`.
Access bones via `char.parts`:

| Bone | Pivot Location | Local Axes & Safe Ranges (Radians) |
|---|---|---|
| `root` | Ground (`y = 0`) | Move character in world (`root.position.set(x, groundY, z)`), turn facing (`root.rotation.y`: `0` = `+Z`, `Math.PI/2` = `+X`, `-Math.PI/2` = `-X`, `Math.PI` = `-Z`). |
| `hip` | `y = 0` | Whole-body bounce (`hip.position.y`), lean/fall forward (`+X`) or fall flat on back (`hip.rotation.x = -Math.PI/2`, `hip.position.y = 0.52`), side-roll (`hip.rotation.z`). |
| `torso` | `y = 3` (inside `hip`) | Upper-body twist (`torso.rotation.y`: `-0.4` to `+0.4`), bow/lean (`torso.rotation.x`: `-0.3` to `+0.5`), laugh/sway (`torso.rotation.z`). |
| `headP` | `y = 1` (top of `torso`) | Look left/right (`headP.rotation.y`: `-0.8` to `+0.8`), nod up/down (`headP.rotation.x`: `-0.4` to `+0.5`), curious tilt (`headP.rotation.z`: `-0.35` to `+0.35`). |
| `armL` / `armR` | Shoulders (`±1, 1, 0`) | Swing forward/up (`rotation.x`: negative raises arm forward/up, `-Math.PI` = straight overhead, `-1.5` = pointing forward); spread outward (`armL.rotation.z < 0`, `armR.rotation.z > 0`, e.g., `±1.5` = T-pose / flailing). |
| `legL` / `legR` | Hips (`±0.5, 2, 0`) | Walk/kick forward (`rotation.x < 0`, e.g., `-1.4` = high kick, `-Math.PI/2` = sitting); swing backward (`rotation.x > 0`, up to `+0.9`). |

Always call `char.resetPose()` at the start of each frame before writing custom procedural rotations, OR smoothly blend with `THREE.MathUtils.lerp(current, target, alpha)`.

## 3. Dynamic Facial Expression API (Mix & Match for Any Emotion!)
You can pass either a **preset name** OR a **custom face object** to `char.setFace(...)` (only call when emotion changes—it redraws the 256×256 face texture):
```js
// Preset name:
char.setFace('Scared');

// Custom situation mix:
char.setFace({ eyes: 'wide', brows: 'worried', mouth: 'shout', sweat: 1, blush: 0, tears: 0 });
```

- **20 Ready Presets**: `Happy`, `Laugh`, `Big Grin`, `Sad`, `Cry`, `Angry`, `Rage`, `Surprised`, `Wink`, `Love`, `Cool`, `Scared`, `Sleepy`, `Smirk`, `Tongue`, `Dead`, `Starstruck`, `Shy`, `Cute`, `Neutral`
- **12 Eye Styles (`eyes`)**: `round`, `wide`, `happy`, `closed`, `sleepy`, `wink`, `x`, `heart`, `star`, `shades`, `glow_red`, `dot`
- **6 Eyebrow Styles (`brows`)**: `none`, `flat`, `angry`, `sad`, `raised`, `worried`
- **11 Mouth Styles (`mouth`)**: `smile`, `grin`, `laugh`, `frown`, `o`, `shout`, `tongue`, `smirk`, `flat`, `wavy`, `cat`
- **3 Overlays (0 or 1)**: `blush`, `tears`, `sweat`

## 4. Situation-to-Animation Recipes (AI Choreography Cheatsheet)
Use these exact patterns to invent smooth, expressive story beats for any script:

1. **Walking / Strolling**: `a = Math.sin(t * 6) * 0.55` → `armL.rot.x = a`, `armR.rot.x = -a`, `legL.rot.x = -a`, `legR.rot.x = a`, `hip.pos.y = Math.abs(Math.sin(t * 6)) * 0.12`. Face: `Happy` / `Neutral`.
2. **Running Scared / Chase**: `w = t * 12`, `a = Math.sin(w) * 0.9` → `hip.rot.x = 0.25`, `armL/R.rot.x = -2.2 + ±a*0.5` (arms flailing up!), `legL/R.rot.x = ∓a*1.2`, `hip.pos.y = Math.abs(Math.sin(w)) * 0.45`. Face: `Scared` or `{ eyes:'wide', brows:'worried', mouth:'shout', sweat:1 }`.
3. **Sudden Shock / Stop**: Quick pop `hip.pos.y = Math.sin(u * Math.PI) * 0.8`, `hip.rot.x = -0.3`, `armL.rot.z = -1.6`, `armR.rot.z = 1.6`, `headP.rot.x = -0.2`. Face: `Surprised`.
4. **Sudden Fall Backward**: Ease `u` (`0 → 1`): `hip.rot.x = -u * Math.PI / 2`, `hip.pos.y = 0.52`, `armL.rot.z = -1.25`, `armR.rot.z = 1.25`. Add bounce `Math.abs(Math.sin(after*11))*Math.exp(-after*4.5)*0.45`. Face: `Scared` during fall → `Dead` (`X` eyes) or `Cry` on ground.
5. **Talking / Explaining / Arguing**: `armR.rot.x = -1.1 + Math.sin(t * 7) * 0.35`, `armL.rot.x = -0.6 + Math.cos(t * 5) * 0.2`, `headP.rot.y = Math.sin(t * 3) * 0.2`, `torso.rot.z = Math.sin(t * 4) * 0.06`. Face: alternate `Happy` / `Big Grin` (or `Angry` / `Rage` if arguing).
6. **Sneaking / Horror Tiptoe**: `hip.rot.x = 0.32`, `hip.pos.y = -0.25`, slow `t * 3` steps, `armL/R.rot.x = -0.7`, `headP.rot.y = Math.sin(t * 2.2) * 0.55` (looking side to side). Face: `{ eyes:'wide', brows:'worried', mouth:'flat', sweat:1 }`.
7. **Laughing Hard**: `torso.rot.x = -0.2 + Math.sin(t * 14) * 0.12`, `headP.rot.x = -0.25`, `armL/R.rot.x = -0.9`, `hip.pos.y = Math.abs(Math.sin(t * 14)) * 0.15`. Face: `Laugh`.
8. **Crying / Defeated**: `torso.rot.x = 0.25`, `headP.rot.x = 0.35`, `armL/R.rot.x = -1.9`, `armL.rot.z = 0.35`, `armR.rot.z = -0.35` (hands near face), subtle `torso.rot.z = Math.sin(t * 8) * 0.05`. Face: `Cry`.
9. **Sitting / Driving**: `hip.pos.y = -0.6`, `legL.rot.x = legR.rot.x = -Math.PI / 2`, `armL/R.rot.x = -1.2` (holding steering wheel).
10. **Victory / Celebration**: Repeated jump `hip.pos.y = Math.abs(Math.sin(t * 6)) * 1.4`, `armL.rot.z = -2.6`, `armR.rot.z = 2.6`, `headP.rot.z = Math.sin(t * 6) * 0.15`. Face: `Starstruck` or `Laugh`.
