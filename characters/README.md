# Characters (Ara 3D rigged GLB)

4 characters (+ 1 older Gangster export), each with the **same 261 animations**.

```text
characters/
├── animations.json          # all 261 clip names, category, duration (read this to pick animations)
├── characters_catalog.json  # character list with URLs
├── LICENSE.txt
├── the_gangster/            # male, 201 cm
├── the_footballer/          # male, 174 cm
├── the_adventurer/          # female, 174 cm
├── the_explorer/            # female, 166 cm
└── the_gangster_v1/         # older Gangster export (safe to delete)
    ├── <Name>.glb           # model + 261 animations (~15-18 MB)
    ├── <Name>.params.json   # generator settings
    ├── <Name>.rig.json      # skeleton (164 bones, Mixamo-style names)
    ├── preview.png
    └── props/               # ladder, obstacle, ledge, cover, football (match the character size)
```

## Conventions
+Y up, faces +Z, units in metres. Props start at the character's origin, so play climb/vault/ledge clips with root motion.

## Load in Three.js r128
Each GLB is ~15-18 MB, so the jsDelivr CDN works (it skips GitHub files over 50 MB):

```js
const URL = 'https://cdn.jsdelivr.net/gh/jack12554/Roblox-video-creator@main/characters/the_gangster/The_Gangster.glb';
new THREE.GLTFLoader().load(URL, (gltf) => {
  const model = gltf.scene; scene.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const play = (name) => {
    const clip = THREE.AnimationClip.findByName(gltf.animations, name);
    mixer.stopAllAction();
    mixer.clipAction(clip).reset().fadeIn(0.2).play();
  };
  play('Walk');            // call mixer.update(dt) every frame
});
```
Fallback if the CDN is slow or stale: `https://raw.githubusercontent.com/jack12554/Roblox-video-creator/main/characters/...`

## Animation categories (261)
| Category | Count | Examples |
|---|---|---|
| Locomotion | 11 | Idle, Walk, Run, Crouch idle, Model walk (catwalk), Strafe left/right |
| Jump & Parkour | 12 | Jump, Running jump, Forward roll, Running slide, Stumble and recover |
| Combat (unarmed) | 7 | Punch, Punch combo, Front kick, Roundhouse kick, Block |
| Shot reactions | 6 | Shot in the head/chest/back/stomach/arm/leg |
| Sword | 5 | Sword slash, Sword combo, Sword thrust |
| Hit, Death & Get up | 9 | Hit from front/back/left/right, Knockdown, Death, Get up |
| Interaction & Carry | 10 | Pick up, Push, Open door, Carry walk, Handshake |
| Swimming | 6 | Front crawl, Breaststroke, Backstroke, Dive into water |
| Climbing & Vault | 5 | Climb ladder up/down, Vault over obstacle, Ledge hang |
| Talk, Emotes & Dance | 21 | Wave, Cheer, Laugh, Cry, Clap, Bow, Dance (groove), Phone call, Texting |
| Sit, Lie & Sleep | 5 | Sit down (chair), Sit idle, Lie down, Sleep |
| Turns | 5 | Turn left/right 45/90, Full turn 360 |
| Pistol | 9 | Pistol aim, Pistol fire, Pistol run |
| Rifle & Cover | 21 | Rifle fire, Reload, Throw grenade, Take cover |
| Vehicles: drive & ride | 24 | Drive car, Drive sports car, Ride motorcycle, Pilot helicopter |
| Vehicles: board & alight | 36 | Board/Alight car, SUV, bike, horse, boat, tank, jet |
| Vehicles: stunts & crash | 25 | Tumble (stunt roll), Crash and roll out / fall down |
| Parachute | 4 | Skydive, Activate parachute, Use parachute, Land parachute |
| Football | 29 | Shoot, Pass, Slide tackle, Goalkeeper dive, Header, Siu celebration |
| Gym & Fitness | 11 | Squat, Push-ups, Plank, Deadlift, Kettlebell swing |

Full list with durations: `animations.json`.

## Adding a new character
Unzip into `characters/<slug>/` (no spaces in names), then add an entry in `characters_catalog.json` and `catalog.json`.
