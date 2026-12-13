/**
 * Sundarpur 3D — Realistic Indian Village Map Module (Three.js r128+)
 * Extracted from: Sundarpur 3D — Ultra Detailed Realistic Village Explorer
 *
 * Includes: 520x520m terrain, winding river, stone bridge, paved & cobblestone roads,
 * Grand Haveli, Hill Temple, Central Chaupal & Well, Bazaar Street, 34+ buildings,
 * Windmill & Farms, 210+ trees, villagers, birds, clouds, chimney smoke, fireflies & rain.
 *
 * Usage:
 *   const village = createSundarpurVillage(scene, { timeOfDay: 'golden', weather: 'clear' });
 *   const y = village.getTerrainHeight(x, z); // Place characters/props accurately on terrain
 *   // Inside requestAnimationFrame:
 *   village.update(dt, elapsedTime);
 *   // Change environment anytime:
 *   village.setTimeOfDay('night'); // 'morning'|'day'|'golden'|'sunset'|'night' or 5.5..23.5
 *   village.setWeather('rain');    // 'clear'|'mist'|'rain'
 */
(function (global) {
  'use strict';

  const TIME_PRESETS = {
    morning: 10.5,
    day: 12.5,
    golden: 16.75,
    sunset: 18.3,
    night: 22.5
  };

  function createSundarpurVillage(scene, options) {
    if (typeof THREE === 'undefined') {
      throw new Error('createSundarpurVillage requires Three.js (THREE) to be loaded first.');
    }
    const opts = Object.assign({
      timeOfDay: 'golden',
      weather: 'clear',
      includeVillagers: true
    }, options || {});

    const state = {
      timeOfDay: typeof opts.timeOfDay === 'string'
        ? (TIME_PRESETS[opts.timeOfDay.toLowerCase()] || 16.75)
        : (typeof opts.timeOfDay === 'number' ? opts.timeOfDay : 16.75),
      weather: opts.weather || 'clear',
      buildingCount: 0,
      treeCount: 0
    };

    const villageGroup = new THREE.Group();
    villageGroup.name = 'SundarpurVillage';
    scene.add(villageGroup);

    if (!scene.background) scene.background = new THREE.Color(0xd99b66);
    scene.fog = new THREE.FogExp2(0xd9a87e, 0.0022);

  let seed = 42197;
  function rand() {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  }
  function randRange(a, b) { return a + rand() * (b - a); }

  // ==================== TERRAIN HEIGHT FUNCTION ====================
  // Flat central village valley, winding river channel at x ≈ riverX(z), hills on outskirts
  function riverCenterX(z) {
    return 68 + Math.sin(z * 0.014) * 26 + Math.cos(z * 0.007) * 14;
  }

  function getTerrainHeight(x, z) {
    // Pond depression near (-58, 42)
    const dp = Math.hypot(x + 58, z - 42);
    let pondDip = 0;
    if (dp < 24) {
      pondDip = -2.2 * Math.cos((dp / 24) * Math.PI * 0.5);
    }

    // River channel
    const rx = riverCenterX(z);
    const dr = Math.abs(x - rx);
    let riverDip = 0;
    if (dr < 17) {
      riverDip = -3.1 * Math.cos((dr / 17) * Math.PI * 0.5);
    }

    // Gentle valley flat around center, rolling hills outside radius 115
    const dist = Math.hypot(x, z);
    let hill = 0;
    if (dist > 110) {
      const t = Math.min(1, (dist - 110) / 145);
      const n1 = Math.sin(x * 0.018) * Math.cos(z * 0.016);
      const n2 = Math.sin((x + z) * 0.011) * 0.6;
      const n3 = Math.cos((x - z) * 0.025) * 0.35;
      hill = (t * t) * (24 + (n1 + n2 + n3) * 14);
    }

    // Temple hill mound at (-112, -88)
    const dt = Math.hypot(x + 112, z + 88);
    let templeHill = 0;
    if (dt < 48) {
      templeHill = 9.5 * Math.pow(Math.cos((dt / 48) * Math.PI * 0.5), 1.6);
    }

    // Micro-undulation outside central paved area
    let micro = 0;
    if (dist > 35 && dr > 16) {
      micro = (Math.sin(x * 0.05) * Math.cos(z * 0.05)) * 0.45;
    }

    return Math.max(-3.5, hill + templeHill + micro + riverDip + pondDip);
  }

  // ==================== PROCEDURAL PBR CANVAS TEXTURES ====================
  function makeCanvasTex(size, drawFn, repeatX, repeatY) {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    drawFn(ctx, size);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX || 1, repeatY || 1);
    tex.anisotropy = 8;
    tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createTextures() {
    // 1. Terracotta Roof Tiles (Khaprail)
    const roofTile = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#8b3e26';
      ctx.fillRect(0, 0, s, s);
      const rows = 8, cols = 8;
      const rw = s / cols, rh = s / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * rw + (r % 2 ? rw * 0.5 : 0) - rw * 0.5;
          const y = r * rh;
          const shade = (Math.sin(r * 13 + c * 7) * 14) | 0;
          ctx.fillStyle = `rgb(${158 + shade}, ${68 + (shade >> 1)}, ${40 + (shade >> 1)})`;
          ctx.beginPath();
          ctx.roundRect(x + 1, y + 1, rw - 2, rh - 2, 4);
          ctx.fill();
          // Ridge highlight
          ctx.fillStyle = 'rgba(255,215,180,0.16)';
          ctx.fillRect(x + 4, y + 2, rw * 0.35, rh - 5);
          // Bottom shadow
          ctx.fillStyle = 'rgba(25,8,4,0.38)';
          ctx.fillRect(x, y + rh - 4, rw, 4);
        }
      }
    }, 3, 2);

    // 2. Warm Plastered Brick Wall
    function makePlasterWall(baseHex, brickHex) {
      return makeCanvasTex(256, (ctx, s) => {
        ctx.fillStyle = baseHex;
        ctx.fillRect(0, 0, s, s);
        // Subtle plaster grain & weathering
        for (let i = 0; i < 1800; i++) {
          const x = (i * 73) % s, y = (i * 137) % s;
          ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.05)';
          ctx.fillRect(x, y, 4, 4);
        }
        // Subtle dampness at bottom plinth
        const grad = ctx.createLinearGradient(0, s * 0.72, 0, s);
        grad.addColorStop(0, 'rgba(45,35,25,0)');
        grad.addColorStop(1, 'rgba(45,35,25,0.26)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, s * 0.72, s, s * 0.28);
        // Exposed subtle brick patches
        if (brickHex) {
          ctx.fillStyle = brickHex;
          for (let b = 0; b < 14; b++) {
            const bx = ((b * 59) % (s - 30)) + 10;
            const by = ((b * 97) % (s - 20)) + 10;
            ctx.globalAlpha = 0.22;
            ctx.fillRect(bx, by, 18, 7);
          }
          ctx.globalAlpha = 1;
        }
      }, 2, 1);
    }

    // 3. Exposed Red Brick Texture
    const redBrick = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#c8bfb2'; // mortar
      ctx.fillRect(0, 0, s, s);
      const rows = 12, cols = 6;
      const bw = s / cols, bh = s / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = -1; c <= cols; c++) {
          const ox = (r % 2) * (bw * 0.5);
          const v = ((r * 31 + c * 17) % 28) - 14;
          ctx.fillStyle = `rgb(${155 + v}, ${72 + (v >> 1)}, ${52 + (v >> 1)})`;
          ctx.fillRect(c * bw + ox + 1.5, r * bh + 1.5, bw - 3, bh - 3);
        }
      }
    }, 2, 2);

    // 4. Sandstone Haveli Wall
    const sandstone = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#dfc398';
      ctx.fillRect(0, 0, s, s);
      const rows = 8, cols = 4;
      const bw = s / cols, bh = s / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const v = ((r * 19 + c * 29) % 18) - 9;
          ctx.fillStyle = `rgb(${224 + v}, ${194 + v}, ${148 + v})`;
          ctx.fillRect(c * bw + 1, r * bh + 1, bw - 2, bh - 2);
          ctx.strokeStyle = 'rgba(120,90,55,0.22)';
          ctx.strokeRect(c * bw + 1, r * bh + 1, bw - 2, bh - 2);
        }
      }
    }, 3, 2);

    // 5. Wood Planks
    const wood = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 8; i++) {
        const y = i * (s / 8);
        ctx.fillStyle = i % 2 ? '#724926' : '#613c1d';
        ctx.fillRect(0, y, s, s / 8 - 1);
        ctx.fillStyle = 'rgba(30,15,5,0.35)';
        ctx.fillRect(0, y + s / 8 - 2, s, 2);
      }
      for (let g = 0; g < 60; g++) {
        ctx.fillStyle = 'rgba(255,210,160,0.06)';
        ctx.fillRect(0, (g * 19) % s, s, 2);
      }
    }, 1, 1);

    // 6. Realistic Paved Asphalt Village Highway Road
    const roadTex = makeCanvasTex(256, (ctx, s) => {
      // Asphalt base
      ctx.fillStyle = '#363b42';
      ctx.fillRect(0, 0, s, s);
      // Dusty stone shoulders on both sides
      ctx.fillStyle = '#7d7365';
      ctx.fillRect(0, 0, 18, s);
      ctx.fillRect(s - 18, 0, 18, s);
      // Subtle aggregate grain
      for (let i = 0; i < 2400; i++) {
        const x = 18 + ((i * 83) % (s - 36)), y = (i * 151) % s;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
        ctx.fillRect(x, y, 2, 2);
      }
      // Subtle tire wear tracks
      ctx.fillStyle = 'rgba(20,22,26,0.22)';
      ctx.fillRect(s * 0.23, 0, 24, s);
      ctx.fillRect(s * 0.67, 0, 24, s);
      // Crisp yellow shoulder lines
      ctx.fillStyle = '#e5b83b';
      ctx.fillRect(24, 0, 5, s);
      ctx.fillRect(s - 29, 0, 5, s);
      // Crisp white dashed center lane divider
      ctx.fillStyle = '#f2f4f7';
      ctx.fillRect(s * 0.5 - 4, 16, 8, s * 0.48);
    }, 1, 1);

    // 6b. Village Cobblestone / Brick Paver Lane
    const cobbleTex = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#8d7f6c';
      ctx.fillRect(0, 0, s, s);
      const rows = 10, cols = 6;
      const bw = s / cols, bh = s / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = -1; c <= cols; c++) {
          const ox = (r % 2) * (bw * 0.5);
          const v = ((r * 29 + c * 19) % 24) - 12;
          ctx.fillStyle = `rgb(${156 + v}, ${142 + v}, ${122 + v})`;
          ctx.fillRect(c * bw + ox + 2, r * bh + 2, bw - 4, bh - 4);
        }
      }
      // Stone edging
      ctx.fillStyle = '#6c6256';
      ctx.fillRect(0, 0, 14, s);
      ctx.fillRect(s - 14, 0, 14, s);
    }, 1, 1);

    // 7. Rich Meadow Grass
    const grassTex = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#4e7736';
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 2400; i++) {
        const x = (i * 67) % s, y = (i * 113) % s;
        const c = i % 3 === 0 ? '#5c8a3f' : (i % 3 === 1 ? '#3e6329' : '#6a9644');
        ctx.fillStyle = c;
        ctx.fillRect(x, y, 3, 6);
      }
    }, 28, 28);

    // 8. Plowed Crop Field Texture
    const fieldTex = makeCanvasTex(256, (ctx, s) => {
      ctx.fillStyle = '#6e5235';
      ctx.fillRect(0, 0, s, s);
      for (let r = 0; r < 16; r++) {
        ctx.fillStyle = r % 2 ? '#594028' : '#7b5d3c';
        ctx.fillRect(0, r * (s / 16), s, s / 16);
      }
    }, 4, 4);

    // 9. Striped Bazaar Awning
    const awningTex = makeCanvasTex(128, (ctx, s) => {
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 ? '#c93a2b' : '#f4e8d1';
        ctx.fillRect(i * (s / 8), 0, s / 8, s);
      }
    }, 1, 1);

    return {
      roofTile,
      plasterCream: makePlasterWall('#eadbc4', '#b8684b'),
      plasterOchre: makePlasterWall('#deb471', '#9c5a34'),
      plasterTerracotta: makePlasterWall('#cf8c6b', '#8d4832'),
      plasterMint: makePlasterWall('#c9d8c5', '#8f9e8b'),
      plasterSky: makePlasterWall('#c2d3df', '#899ca8'),
      redBrick,
      sandstone,
      wood,
      roadTex,
      cobbleTex,
      grassTex,
      fieldTex,
      awningTex
    };
  }


  // Lights
  const hemiLight = new THREE.HemisphereLight(0xffe6c4, 0x3b4d2b, 0.68);
  villageGroup.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffcf87, 1.85);
  sunLight.position.set(140, 95, 110);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 620;
  const sc = 230;
  sunLight.shadow.camera.left = -sc;
  sunLight.shadow.camera.right = sc;
  sunLight.shadow.camera.top = sc;
  sunLight.shadow.camera.bottom = -sc;
  sunLight.shadow.bias = -0.0005;
  villageGroup.add(sunLight);

  // Subtle fill light from opposite sky
  const fillLight = new THREE.DirectionalLight(0x8bb8e8, 0.32);
  fillLight.position.set(-120, 60, -90);
  villageGroup.add(fillLight);

  // Sky Dome (Procedural gradient shader)
  const skyGeo = new THREE.SphereGeometry(950, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x2d649c) },
      horizonColor: { value: new THREE.Color(0xf0b27a) },
      bottomColor: { value: new THREE.Color(0x52463a) },
      sunDir: { value: new THREE.Vector3(0.6, 0.35, 0.5).normalize() },
      sunColor: { value: new THREE.Color(0xffe3a8) }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      uniform vec3 sunDir;
      uniform vec3 sunColor;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(h, 0.52))
          : mix(horizonColor, bottomColor, pow(-h, 0.4));
        float sunAmt = max(dot(dir, sunDir), 0.0);
        col += sunColor * pow(sunAmt, 42.0) * 0.9;
        col += sunColor * pow(sunAmt, 6.0) * 0.25;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  villageGroup.add(skyDome);

  // Stars for Night
  const starGeo = new THREE.BufferGeometry();
  const starPos = [];
  for (let i = 0; i < 650; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = Math.acos(randRange(0.15, 0.98));
    const r = 820;
    starPos.push(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );
  }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.4, transparent: true, opacity: 0 });
  const stars = new THREE.Points(starGeo, starMat);
  villageGroup.add(stars);

  // Collections for dynamic updates (night lights, animations)
  const nightWindowMats = [];
  const streetLampLights = [];
  const lampBulbMats = [];
  const windmillBlades = [];
  const animatedClouds = [];
  const animatedBirds = [];
  const villagers = [];
  const smokePuffs = [];
  const boats = [];
  let waterMesh = null;
  let pondMesh = null;
  let fireflies = null;
  let rainSystem = null;
  let templeFlag = null;

  // ==================== BUILD VILLAGE WORLD ====================
  const tex = createTextures();

  // Shared materials
  const matRoof = new THREE.MeshStandardMaterial({ map: tex.roofTile, roughness: 0.78, metalness: 0.05 });
  const matWood = new THREE.MeshStandardMaterial({ map: tex.wood, roughness: 0.82 });
  const matDarkWood = new THREE.MeshStandardMaterial({ color: 0x432814, roughness: 0.85 });
  const matStone = new THREE.MeshStandardMaterial({ color: 0x8f887d, roughness: 0.92 });
  const matSandstone = new THREE.MeshStandardMaterial({ map: tex.sandstone, roughness: 0.84 });
  const matBrick = new THREE.MeshStandardMaterial({ map: tex.redBrick, roughness: 0.88 });
  const matAwning = new THREE.MeshStandardMaterial({ map: tex.awningTex, roughness: 0.8, side: THREE.DoubleSide });
  const matGold = new THREE.MeshStandardMaterial({ color: 0xe6b422, roughness: 0.3, metalness: 0.78 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.5, metalness: 0.65 });

  const wallPalette = [
    new THREE.MeshStandardMaterial({ map: tex.plasterCream, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ map: tex.plasterOchre, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ map: tex.plasterTerracotta, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ map: tex.plasterMint, roughness: 0.86 }),
    new THREE.MeshStandardMaterial({ map: tex.plasterSky, roughness: 0.86 }),
    matBrick
  ];

  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0x33475b,
    emissive: 0xffb347,
    emissiveIntensity: 0.25,
    roughness: 0.18,
    metalness: 0.35
  });
  nightWindowMats.push(windowGlowMat);

  function buildTerrain() {
    const size = 520, segs = 140;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = [];
    const cGrass = new THREE.Color(0x557d39);
    const cHill = new THREE.Color(0x466b30);
    const cSand = new THREE.Color(0xb89c72);
    const cRock = new THREE.Color(0x7c7568);
    const cDirt = new THREE.Color(0x9b825d);

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      let col = cGrass.clone();
      const dr = Math.abs(x - riverCenterX(z));
      const dp = Math.hypot(x + 58, z - 42);
      if (y < -0.3 || dr < 15.5 || dp < 20) {
        col.lerp(cSand, Math.min(1, Math.max(0.35, (16 - Math.min(dr, dp)) / 10)));
      } else if (y > 14) {
        col.lerp(cRock, Math.min(0.75, (y - 14) / 18));
      } else if (y > 4) {
        col.lerp(cHill, 0.55);
      } else if (Math.hypot(x, z) < 28) {
        col.lerp(cDirt, 0.35);
      }
      colors.push(col.r, col.g, col.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      map: tex.grassTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    villageGroup.add(mesh);

    // River Water Plane
    const waterGeo = new THREE.PlaneGeometry(520, 520, 40, 40);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x266d85,
      roughness: 0.14,
      metalness: 0.32,
      transparent: true,
      opacity: 0.86
    });
    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = -1.05;
    waterMesh.receiveShadow = true;
    villageGroup.add(waterMesh);
  }

  function buildRoads() {
    const asphaltMat = new THREE.MeshStandardMaterial({
      map: tex.roadTex,
      roughness: 0.88,
      metalness: 0.04,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });

    const cobbleMat = new THREE.MeshStandardMaterial({
      map: tex.cobbleTex,
      roughness: 0.92,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });

    const curbMat = new THREE.MeshStandardMaterial({ color: 0xb8b2a6, roughness: 0.9, side: THREE.DoubleSide });

    // Helper to lay a clearly visible terrain-conforming road strip with upward normals & optional curbs
    function addRoadStrip(points, width, mat, opts) {
      const o = opts || {};
      const lift = o.lift || 0.22;
      const tileLen = o.tileLen || 11;
      const segs = points.length - 1;
      const positions = [], uvs = [], indices = [];
      const curbPosL = [], curbPosR = [], curbIdx = [];
      let distAccum = 0;

      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const prev = points[Math.max(0, i - 1)];
        const next = points[Math.min(points.length - 1, i + 1)];
        const dx = next.x - prev.x, dz = next.z - prev.z;
        const len = Math.hypot(dx, dz) || 1;
        // Right-hand perpendicular so (L -> R -> nextL) faces +Y upward
        const nx = -dz / len, nz = dx / len;
        if (i > 0) distAccum += Math.hypot(p.x - prev.x, p.z - prev.z);

        const lx = p.x + nx * (width * 0.5), lz = p.z + nz * (width * 0.5);
        const rx = p.x - nx * (width * 0.5), rz = p.z - nz * (width * 0.5);

        let yBase;
        if (o.bridgeOverRiver && Math.abs(p.x - riverCenterX(p.z)) < 19) {
          // Smoothly match Stone Bridge deck height over river
          const dBridge = Math.abs(p.x - riverCenterX(p.z));
          const bridgeTop = 2.26;
          const groundY = Math.max(0, getTerrainHeight(p.x, p.z)) + lift;
          const blend = Math.max(0, Math.min(1, (19 - dBridge) / 5));
          yBase = groundY * (1 - blend) + bridgeTop * blend;
        } else {
          const yC = getTerrainHeight(p.x, p.z);
          const yL = getTerrainHeight(lx, lz);
          const yR = getTerrainHeight(rx, rz);
          yBase = Math.max(-0.2, yC, yL, yR) + lift;
        }

        positions.push(lx, yBase, lz, rx, yBase, rz);
        uvs.push(0, distAccum / tileLen, 1, distAccum / tileLen);

        if (o.curbs) {
          // Vertical edge skirt / curb down to terrain
          curbPosL.push(lx, yBase + 0.08, lz, lx, yBase - 0.65, lz);
          curbPosR.push(rx, yBase + 0.08, rz, rx, yBase - 0.65, rz);
        }

        if (i < segs) {
          const b = i * 2;
          // Upward-facing winding
          indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
          if (o.curbs) {
            curbIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          }
        }
      }

      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      g.setIndex(indices);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      villageGroup.add(m);

      if (o.curbs) {
        [curbPosL, curbPosR].forEach(cPos => {
          const cg = new THREE.BufferGeometry();
          cg.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
          cg.setIndex(curbIdx);
          cg.computeVertexNormals();
          const cm = new THREE.Mesh(cg, curbMat);
          cm.receiveShadow = true;
          villageGroup.add(cm);
        });
      }
    }

    function makeLinePts(x1, z1, x2, z2, step) {
      const pts = [];
      const d = Math.hypot(x2 - x1, z2 - z1);
      const n = Math.max(4, Math.ceil(d / (step || 5)));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        pts.push({ x: x1 + (x2 - x1) * t, z: z1 + (z2 - z1) * t });
      }
      return pts;
    }

    // 1. Main East-West Paved Asphalt Highway (West outskirts -> Bazaar -> Stone Bridge -> Farms)
    const ewPts = [];
    for (let x = -185; x <= 185; x += 4) {
      const z = Math.sin(x * 0.018) * 6;
      ewPts.push({ x, z });
    }
    addRoadStrip(ewPts, 8.8, asphaltMat, { lift: 0.24, tileLen: 12, curbs: true, bridgeOverRiver: true });

    // 2. Main North-South Paved Asphalt Road (Grand Haveli -> Central Chowk -> Chaupal -> South Village)
    const nsPts = [];
    for (let z = -145; z <= 150; z += 4) {
      const x = -8 + Math.cos(z * 0.02) * 5;
      nsPts.push({ x, z });
    }
    addRoadStrip(nsPts, 8.0, asphaltMat, { lift: 0.22, tileLen: 12, curbs: true });

    // 3. Central Village Intersection / Chowk Roundabout Plaza at (-3, -0.5)
    const chowkX = -3, chowkZ = -0.3;
    const chowkY = Math.max(0, getTerrainHeight(chowkX, chowkZ)) + 0.27;
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(8.6, 9.0, 0.32, 24),
      new THREE.MeshStandardMaterial({ map: tex.cobbleTex, roughness: 0.9 })
    );
    plaza.position.set(chowkX, chowkY - 0.14, chowkZ);
    plaza.receiveShadow = true;
    villageGroup.add(plaza);

    // Central Chowk Decorative Stone Circle & Lamp
    const island = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.35, 0.65, 16), matSandstone);
    island.position.set(chowkX, chowkY + 0.3, chowkZ);
    island.castShadow = true; island.receiveShadow = true;
    villageGroup.add(island);
    const islandBush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.35, 1),
      new THREE.MeshStandardMaterial({ color: 0x3f7a2d, roughness: 0.88 })
    );
    islandBush.position.set(chowkX, chowkY + 1.05, chowkZ);
    islandBush.castShadow = true;
    villageGroup.add(islandBush);

    // 4. Connected Cobblestone Residential Streets & Village Lanes
    // North-West residential street
    addRoadStrip(makeLinePts(-6, -34, -82, -34, 4), 4.8, cobbleMat, { lift: 0.18, tileLen: 8, curbs: true });
    // North-East residential street (to NE houses)
    addRoadStrip(makeLinePts(-6, -44, 48, -44, 4), 4.8, cobbleMat, { lift: 0.18, tileLen: 8, curbs: true });
    // South-West residential lane (past pond)
    addRoadStrip(makeLinePts(-6, 36, -82, 36, 4), 4.6, cobbleMat, { lift: 0.18, tileLen: 8, curbs: true });
    // South-East residential lane
    addRoadStrip(makeLinePts(-6, 40, 46, 40, 4), 4.6, cobbleMat, { lift: 0.18, tileLen: 8, curbs: true });
    // South Village cross-street connecting SW & SE houses
    addRoadStrip(makeLinePts(-66, 66, 46, 66, 4), 4.6, cobbleMat, { lift: 0.18, tileLen: 8, curbs: true });
    // East Riverbank Farm Road (branching to Windmill & Crop Fields)
    addRoadStrip(makeLinePts(100, 4, 126, -22, 4), 4.8, cobbleMat, { lift: 0.2, tileLen: 8, curbs: true });
    addRoadStrip(makeLinePts(102, 5, 132, 38, 4), 4.6, cobbleMat, { lift: 0.2, tileLen: 8, curbs: true });

    // 5. Temple Paved Stone Approach Road
    addRoadStrip(makeLinePts(-10, -26, -102, -82, 4), 5.0, cobbleMat, { lift: 0.22, tileLen: 7, curbs: true });

    // 6. Roadside Indian Highway Milestones (Yellow-top / White-base stones)
    const mileBaseMat = new THREE.MeshStandardMaterial({ color: 0xf0eee9, roughness: 0.85 });
    const mileTopMat = new THREE.MeshStandardMaterial({ color: 0xf0b829, roughness: 0.75 });
    for (let mx = -120; mx <= 150; mx += 45) {
      if (Math.abs(mx - riverCenterX(0)) < 22 || Math.abs(mx + 3) < 15) continue;
      const mz = Math.sin(mx * 0.018) * 6 + 5.6;
      const my = Math.max(0, getTerrainHeight(mx, mz));
      const ms = new THREE.Group();
      ms.position.set(mx, my, mz);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.3), mileBaseMat);
      b.position.y = 0.38; b.castShadow = true; ms.add(b);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.31), mileTopMat);
      t.position.y = 0.92; t.castShadow = true; ms.add(t);
      villageGroup.add(ms);
    }
  }

  // ==================== REALISTIC HOUSE BUILDERS ====================
  function addWindowMesh(parent, x, y, z, w, h, rotY) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY || 0;

    // Frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.14), matDarkWood);
    g.add(frame);
    // Glass pane
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), windowGlowMat);
    glass.position.z = 0.08;
    g.add(glass);
    // Mullion crossbars
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.08), matDarkWood);
    barV.position.z = 0.09;
    g.add(barV);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.06, 0.08), matDarkWood);
    barH.position.z = 0.09;
    g.add(barH);
    // Wooden shutters on sides
    const shL = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, h, 0.06), matWood);
    shL.position.set(-w * 0.66, 0, 0.08);
    g.add(shL);
    const shR = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, h, 0.06), matWood);
    shR.position.set(w * 0.66, 0, 0.08);
    g.add(shR);
    // Window sill / chajja
    const sill = new THREE.Mesh(new THREE.BoxGeometry(w + 0.42, 0.12, 0.36), matStone);
    sill.position.set(0, -h * 0.52, 0.12);
    g.add(sill);
    const chajja = new THREE.Mesh(new THREE.BoxGeometry(w + 0.55, 0.1, 0.48), matStone);
    chajja.position.set(0, h * 0.58, 0.2);
    chajja.rotation.x = 0.18;
    g.add(chajja);

    parent.add(g);
  }

  function addDoorMesh(parent, x, y, z, w, h, rotY) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY || 0;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, h + 0.18, 0.18), matDarkWood);
    g.add(frame);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), matWood);
    leaf.position.z = 0.05;
    g.add(leaf);
    // Door panels
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, h * 0.35, 0.05), matDarkWood);
    p1.position.set(-w * 0.22, h * 0.2, 0.12);
    g.add(p1);
    const p2 = p1.clone(); p2.position.x = w * 0.22; g.add(p2);
    // Brass handle
    const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), matGold);
    handle.position.set(w * 0.32, 0, 0.15);
    g.add(handle);

    parent.add(g);
  }

  // Style A: Realistic Two-Story Village House with Porch, Balcony, Tiled Roof & Courtyard Details
  function createVillageHouse(x, z, rotY, opts) {
    const o = opts || {};
    const stories = o.stories || (rand() > 0.45 ? 2 : 1);
    const w = o.w || randRange(7.4, 10.6);
    const d = o.d || randRange(6.2, 8.6);
    const h1 = 3.5;
    const h2 = stories === 2 ? 3.2 : 0;
    const wallMat = o.wallMat || wallPalette[Math.floor(rand() * wallPalette.length)];

    const house = new THREE.Group();
    const gy = getTerrainHeight(x, z);
    house.position.set(x, gy, z);
    house.rotation.y = rotY;

    // Stone plinth foundation (deep enough to avoid floating on slopes)
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 1.8, d + 2.4), matStone);
    plinth.position.set(0, -0.35, 0.65);
    plinth.castShadow = true; plinth.receiveShadow = true;
    house.add(plinth);

    // Ground floor body
    const body1 = new THREE.Mesh(new THREE.BoxGeometry(w, h1, d), wallMat);
    body1.position.set(0, 0.55 + h1 * 0.5, 0);
    body1.castShadow = true; body1.receiveShadow = true;
    house.add(body1);

    // Front Porch / Veranda
    const porchD = 2.0;
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.22, porchD + 0.5), matRoof);
    porchRoof.position.set(0, 0.55 + h1 - 0.15, d * 0.5 + porchD * 0.5);
    porchRoof.rotation.x = 0.16;
    porchRoof.castShadow = true; porchRoof.receiveShadow = true;
    house.add(porchRoof);

    const numPillars = w > 9 ? 4 : 3;
    for (let i = 0; i < numPillars; i++) {
      const px = -w * 0.44 + (i / (numPillars - 1)) * (w * 0.88);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, h1 - 0.3, 8), matStone);
      pillar.position.set(px, 0.55 + (h1 - 0.3) * 0.5, d * 0.5 + porchD - 0.2);
      pillar.castShadow = true;
      house.add(pillar);
    }

    // Front Steps
    for (let s = 0; s < 2; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 0.55), matStone);
      step.position.set(0, 0.42 - s * 0.24, d * 0.5 + porchD + 0.15 + s * 0.48);
      step.receiveShadow = true;
      house.add(step);
    }

    // Front Door & Ground Windows
    addDoorMesh(house, 0, 0.55 + 1.15, d * 0.5 + 0.02, 1.35, 2.3, 0);
    addWindowMesh(house, -w * 0.31, 0.55 + 1.85, d * 0.5 + 0.02, 1.25, 1.25, 0);
    addWindowMesh(house, w * 0.31, 0.55 + 1.85, d * 0.5 + 0.02, 1.25, 1.25, 0);
    // Side & Back Windows
    addWindowMesh(house, w * 0.5 + 0.02, 0.55 + 1.85, 0, 1.25, 1.2, Math.PI / 2);
    addWindowMesh(house, -w * 0.5 - 0.02, 0.55 + 1.85, 0, 1.25, 1.2, -Math.PI / 2);
    addWindowMesh(house, 0, 0.55 + 1.85, -d * 0.5 - 0.02, 1.4, 1.2, Math.PI);

    // Porch Lantern
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a0, emissive: 0xffa62b, emissiveIntensity: 0.4
    });
    lampBulbMats.push(bulbMat);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bulbMat);
    lantern.position.set(1.2, 0.55 + h1 - 0.6, d * 0.5 + 0.4);
    house.add(lantern);

    // Second Story (if 2-story)
    let roofBaseY = 0.55 + h1;
    if (stories === 2) {
      const w2 = w * 0.88, d2 = d * 0.86;
      const body2 = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, d2), wallMat);
      body2.position.set(0, roofBaseY + h2 * 0.5, -d * 0.05);
      body2.castShadow = true; body2.receiveShadow = true;
      house.add(body2);

      // Upper Balcony Slab & Railing
      const balc = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.2, 2.2), matStone);
      balc.position.set(0, roofBaseY + 0.1, d * 0.5 + 0.4);
      balc.castShadow = true;
      house.add(balc);

      const railFront = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.85, 0.12), matBrick);
      railFront.position.set(0, roofBaseY + 0.6, d * 0.5 + 1.4);
      railFront.castShadow = true;
      house.add(railFront);

      addDoorMesh(house, 0, roofBaseY + 1.1, d2 * 0.5 - d * 0.05 + 0.02, 1.15, 2.15, 0);
      addWindowMesh(house, -w2 * 0.3, roofBaseY + 1.7, d2 * 0.5 - d * 0.05 + 0.02, 1.15, 1.15, 0);
      addWindowMesh(house, w2 * 0.3, roofBaseY + 1.7, d2 * 0.5 - d * 0.05 + 0.02, 1.15, 1.15, 0);

      roofBaseY += h2;
    }

    // Pitched Terracotta Tiled Roof (Gabled or Hipped)
    const rw = (stories === 2 ? w * 0.88 : w) + 1.2;
    const rd = (stories === 2 ? d * 0.86 : d) + 1.2;
    const roofZ = stories === 2 ? -d * 0.05 : 0;

    if (o.flatRoof || (stories === 2 && rand() > 0.5)) {
      // Traditional Indian flat terrace with parapet wall & water tank
      const slab = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.28, rd), matStone);
      slab.position.set(0, roofBaseY + 0.14, roofZ);
      slab.castShadow = true; slab.receiveShadow = true;
      house.add(slab);

      const pH = 0.85, pT = 0.22;
      const pf = new THREE.Mesh(new THREE.BoxGeometry(rw, pH, pT), wallMat);
      pf.position.set(0, roofBaseY + pH * 0.5, roofZ + rd * 0.5 - pT * 0.5);
      house.add(pf);
      const pb = pf.clone(); pb.position.z = roofZ - rd * 0.5 + pT * 0.5; house.add(pb);
      const pl = new THREE.Mesh(new THREE.BoxGeometry(pT, pH, rd), wallMat);
      pl.position.set(-rw * 0.5 + pT * 0.5, roofBaseY + pH * 0.5, roofZ);
      house.add(pl);
      const pr = pl.clone(); pr.position.x = rw * 0.5 - pT * 0.5; house.add(pr);

      // Rooftop black/blue water tank
      const tank = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.55, 1.1, 12),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 })
      );
      tank.position.set(rw * 0.28, roofBaseY + 0.85, roofZ - rd * 0.25);
      tank.castShadow = true;
      house.add(tank);
    } else {
      // Sloped terracotta tiled pyramid/hipped roof
      const roofH = 2.4;
      const roofCone = new THREE.Mesh(new THREE.ConeGeometry(Math.max(rw, rd) * 0.74, roofH, 4), matRoof);
      roofCone.position.set(0, roofBaseY + roofH * 0.5, roofZ);
      roofCone.rotation.y = Math.PI / 4;
      roofCone.scale.set(rw / Math.max(rw, rd), 1, rd / Math.max(rw, rd));
      roofCone.castShadow = true; roofCone.receiveShadow = true;
      house.add(roofCone);

      // Brick chimney with rising smoke
      if (rand() > 0.35) {
        const chim = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.8, 0.65), matBrick);
        chim.position.set(rw * 0.22, roofBaseY + 1.4, roofZ - rd * 0.15);
        chim.castShadow = true;
        house.add(chim);

        // Register chimney world pos for subtle smoke
        const worldPos = new THREE.Vector3(rw * 0.22, roofBaseY + 2.4, roofZ - rd * 0.15);
        worldPos.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
        worldPos.add(new THREE.Vector3(x, gy, z));
        addChimneySmoke(worldPos);
      }
    }

    // Courtyard Props: Clay Pots (Matkas) + Wooden Charpai
    for (let p = 0; p < 2; p++) {
      const pot = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xb65232, roughness: 0.85 })
      );
      pot.position.set(-w * 0.35 + p * 0.55, 0.76, d * 0.5 + 1.25);
      house.add(pot);
    }

    villageGroup.add(house);
    state.buildingCount++;
    return house;
  }

  // Style B: Grand Ornate Indian Haveli (Heritage Zamindar Mansion)
  function createGrandHaveli(x, z, rotY) {
    const g = new THREE.Group();
    const gy = getTerrainHeight(x, z);
    g.position.set(x, gy, z);
    g.rotation.y = rotY;

    // Raised Grand Sandstone Plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(28, 2.2, 24), matStone);
    plinth.position.set(0, -0.3, 0);
    plinth.receiveShadow = true; plinth.castShadow = true;
    g.add(plinth);

    // Main Central Hall (2-story)
    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(18, 8.8, 12), matSandstone);
    mainHall.position.set(0, 5.2, -3.5);
    mainHall.castShadow = true; mainHall.receiveShadow = true;
    g.add(mainHall);

    // Left & Right Wings
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(5.5, 7.6, 15), matSandstone);
    wingL.position.set(-10.2, 4.6, 0.5);
    wingL.castShadow = true; wingL.receiveShadow = true;
    g.add(wingL);

    const wingR = wingL.clone();
    wingR.position.x = 10.2;
    g.add(wingR);

    // Ornate Front Colonnade Pillars
    for (let i = -3; i <= 3; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.2, 10), matSandstone);
      col.position.set(i * 2.4, 2.9, 3.6);
      col.castShadow = true;
      g.add(col);
    }
    const colonnadeBeam = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.7, 2.6), matSandstone);
    colonnadeBeam.position.set(0, 5.2, 3.2);
    colonnadeBeam.castShadow = true;
    g.add(colonnadeBeam);

    // Grand Double Door & Windows
    addDoorMesh(g, 0, 2.5, 2.55, 2.6, 3.4, 0);
    for (let wx of [-5.2, -2.6, 2.6, 5.2]) {
      addWindowMesh(g, wx, 7.2, 2.55, 1.35, 1.5, 0);
      addWindowMesh(g, wx, 2.8, 2.55, 1.25, 1.35, 0);
    }
    addWindowMesh(g, -10.2, 6.2, 8.05, 1.6, 1.5, 0);
    addWindowMesh(g, 10.2, 6.2, 8.05, 1.6, 1.5, 0);
    addWindowMesh(g, -10.2, 2.8, 8.05, 1.5, 1.4, 0);
    addWindowMesh(g, 10.2, 2.8, 8.05, 1.5, 1.4, 0);

    // Rooftop Chhatri Domes (4 corner pavilions + 1 grand central dome)
    function addChhatri(cx, cy, cz, scale) {
      const ch = new THREE.Group();
      ch.position.set(cx, cy, cz);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.6 * scale, 1.8 * scale, 0.4, 8), matSandstone);
      ch.add(base);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * scale, 0.14 * scale, 2.0 * scale, 8), matSandstone);
        p.position.set(Math.cos(a) * 1.15 * scale, 1.1 * scale, Math.sin(a) * 1.15 * scale);
        ch.add(p);
      }
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.5 * scale, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
        matSandstone
      );
      dome.position.y = 2.0 * scale;
      dome.castShadow = true;
      ch.add(dome);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.18 * scale, 0.9 * scale, 8), matGold);
      finial.position.y = 3.7 * scale;
      ch.add(finial);
      g.add(ch);
    }

    addChhatri(0, 9.7, -3.5, 1.45);
    addChhatri(-10.2, 8.5, 5.2, 0.9);
    addChhatri(10.2, 8.5, 5.2, 0.9);
    addChhatri(-10.2, 8.5, -4.5, 0.85);
    addChhatri(10.2, 8.5, -4.5, 0.85);

    // Courtyard Fountain
    const fBase = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 0.7, 12), matStone);
    fBase.position.set(0, 1.1, 7.8);
    g.add(fBase);
    const fWater = new THREE.Mesh(
      new THREE.CylinderGeometry(1.9, 1.9, 0.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x3ba4c4, roughness: 0.15, metalness: 0.3 })
    );
    fWater.position.set(0, 1.42, 7.8);
    g.add(fWater);

    // Boundary Gate Wall
    const wallL = new THREE.Mesh(new THREE.BoxGeometry(10, 2.2, 0.6), matSandstone);
    wallL.position.set(-9, 1.8, 12.2);
    wallL.castShadow = true;
    g.add(wallL);
    const wallR = wallL.clone(); wallR.position.x = 9; g.add(wallR);
    const gateArch = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.4, 1.0), matSandstone);
    gateArch.position.set(0, 4.6, 12.2);
    gateArch.castShadow = true;
    g.add(gateArch);
    const gpL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.8, 1.1), matSandstone);
    gpL.position.set(-3.8, 2.6, 12.2);
    g.add(gpL);
    const gpR = gpL.clone(); gpR.position.x = 3.8; g.add(gpR);

    villageGroup.add(g);
    state.buildingCount++;
  }

  // Style C: Village Bazaar Shop (with Striped Awning, Counter & Crates)
  function createBazaarShop(x, z, rotY, colorHex) {
    const g = new THREE.Group();
    const gy = getTerrainHeight(x, z);
    g.position.set(x, gy, z);
    g.rotation.y = rotY;

    const shopMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.85 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.2, 5.6), matStone);
    plinth.position.set(0, -0.1, 0.3);
    plinth.receiveShadow = true;
    g.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.3, 4.6), shopMat);
    body.position.set(0, 2.15, -0.2);
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);

    // Open shop front interior recess
    const interior = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.3, 0.3), windowGlowMat);
    interior.position.set(0, 1.75, 2.02);
    g.add(interior);

    // Striped Awning Canopy
    const awning = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.12, 2.4), matAwning);
    awning.position.set(0, 3.15, 3.0);
    awning.rotation.x = 0.28;
    awning.castShadow = true;
    g.add(awning);

    // Awning bamboo poles
    for (let px of [-2.7, 2.7]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 6), matWood);
      pole.position.set(px, 1.75, 4.0);
      g.add(pole);
    }

    // Wooden counter & grain sacks
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 0.7), matWood);
    counter.position.set(0, 0.95, 2.6);
    counter.castShadow = true;
    g.add(counter);

    for (let s = 0; s < 3; s++) {
      const sack = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xc2a06b, roughness: 0.95 })
      );
      sack.scale.set(1, 1.25, 0.85);
      sack.position.set(-2.2 + s * 0.65, 0.88, 3.4);
      g.add(sack);
    }

    // Flat roof parapet
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.65, 4.8), matBrick);
    parapet.position.set(0, 4.1, -0.2);
    parapet.castShadow = true;
    g.add(parapet);

    villageGroup.add(g);
    state.buildingCount++;
  }

  // ==================== LANDMARKS ====================
  function createTemple(x, z) {
    const g = new THREE.Group();
    const gy = getTerrainHeight(x, z);
    g.position.set(x, gy, z);
    g.rotation.y = Math.PI * 0.25;

    // Stepped Stone Plaza
    const base1 = new THREE.Mesh(new THREE.BoxGeometry(18, 2.4, 18), matStone);
    base1.position.y = 0.2;
    base1.castShadow = true; base1.receiveShadow = true;
    g.add(base1);

    const base2 = new THREE.Mesh(new THREE.BoxGeometry(13.5, 1.2, 13.5), matSandstone);
    base2.position.y = 2.0;
    base2.castShadow = true; base2.receiveShadow = true;
    g.add(base2);

    // Sanctum (Garbhagriha)
    const sanctumMat = new THREE.MeshStandardMaterial({ color: 0xf4e4c9, roughness: 0.78 });
    const sanctum = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.8, 7.2), sanctumMat);
    sanctum.position.set(0, 5.0, -1.6);
    sanctum.castShadow = true; sanctum.receiveShadow = true;
    g.add(sanctum);

    // Tiered Shikhara Spire
    for (let i = 0; i < 6; i++) {
      const sz = 6.8 - i * 0.92;
      const tier = new THREE.Mesh(
        new THREE.BoxGeometry(sz, 1.35, sz),
        i % 2 === 0 ? matSandstone : new THREE.MeshStandardMaterial({ color: 0xd97736, roughness: 0.75 })
      );
      tier.position.set(0, 7.9 + i * 1.25, -1.6);
      tier.castShadow = true;
      g.add(tier);
    }

    // Golden Kalash & Flag Pole
    const amalaka = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.5, 12), matGold);
    amalaka.position.set(0, 15.6, -1.6);
    g.add(amalaka);
    const kalash = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.8, 10), matGold);
    kalash.position.set(0, 16.7, -1.6);
    g.add(kalash);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 4.0, 6), matGold);
    pole.position.set(0, 18.8, -1.6);
    g.add(pole);

    const flagGeo = new THREE.PlaneGeometry(2.4, 1.2, 6, 2);
    const flagMat = new THREE.MeshStandardMaterial({ color: 0xe63922, side: THREE.DoubleSide, roughness: 0.7 });
    templeFlag = new THREE.Mesh(flagGeo, flagMat);
    templeFlag.position.set(1.2, 20.1, -1.6);
    g.add(templeFlag);

    // Pillared Mandapa Entrance
    for (let px of [-2.4, 2.4]) {
      for (let pz of [2.4, 5.2]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.2, 8), matSandstone);
        p.position.set(px, 4.6, pz);
        p.castShadow = true;
        g.add(p);
      }
    }
    const mRoof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.5, 4), matSandstone);
    mRoof.position.set(0, 7.9, 3.8);
    mRoof.rotation.y = Math.PI / 4;
    mRoof.castShadow = true;
    g.add(mRoof);

    // Entrance Steps
    for (let s = 0; s < 5; s++) {
      const st = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.45, 0.8), matStone);
      st.position.set(0, 2.3 - s * 0.45, 7.1 + s * 0.7);
      st.receiveShadow = true;
      g.add(st);
    }

    // Warm Temple Glow
    const tLight = new THREE.PointLight(0xffa938, 1.4, 26);
    tLight.position.set(0, 5.2, 3.8);
    g.add(tLight);
    streetLampLights.push(tLight);

    villageGroup.add(g);
    state.buildingCount++;
  }

  function createChaupalAndWell() {
    // Central Village Square at (-8, 16)
    const cx = -8, cz = 16;
    const gy = getTerrainHeight(cx, cz);
    const g = new THREE.Group();
    g.position.set(cx, gy, cz);

    // Raised octagonal brick chabutara platform
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 0.9, 8), matBrick);
    plat.position.y = 0.45;
    plat.castShadow = true; plat.receiveShadow = true;
    g.add(plat);

    // Giant Ancient Banyan Tree in the center of the Chaupal
    const banyan = createTreeMesh('banyan', 1.75);
    banyan.position.y = 0.85;
    g.add(banyan);

    // Traditional Stone Well (Kuan) nearby
    const well = new THREE.Group();
    well.position.set(10.5, 0, 2.5);
    const wellRing = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.85, 1.35, 16), matStone);
    wellRing.position.y = 0.68;
    wellRing.castShadow = true; wellRing.receiveShadow = true;
    well.add(wellRing);
    const wellWater = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.35, 0.1, 14),
      new THREE.MeshStandardMaterial({ color: 0x164c5e, roughness: 0.1 })
    );
    wellWater.position.y = 1.05;
    well.add(wellWater);
    // Pulley posts & roof
    for (let px of [-1.4, 1.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.2, 6), matWood);
      post.position.set(px, 2.2, 0);
      post.castShadow = true;
      well.add(post);
    }
    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.1, 6), matWood);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(0, 3.4, 0);
    well.add(crossBar);
    const wRoof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.2, 4), matRoof);
    wRoof.position.set(0, 4.1, 0);
    wRoof.rotation.y = Math.PI / 4;
    wRoof.castShadow = true;
    well.add(wRoof);
    g.add(well);

    villageGroup.add(g);
  }

  function createStoneBridge() {
    const bz = 0;
    const bx = riverCenterX(bz);
    const g = new THREE.Group();
    g.position.set(bx, 0.15, bz);

    // Bridge Deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(36, 0.85, 8.6), matStone);
    deck.position.y = 1.65;
    deck.castShadow = true; deck.receiveShadow = true;
    g.add(deck);

    // Stone Parapet Walls & Pillars
    for (let side of [-4.0, 4.0]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(36, 1.15, 0.55), matStone);
      rail.position.set(0, 2.55, side);
      rail.castShadow = true;
      g.add(rail);
      for (let px = -16; px <= 16; px += 8) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.55, 0.85), matSandstone);
        post.position.set(px, 2.75, side);
        post.castShadow = true;
        g.add(post);
      }
    }

    // Bridge Piers into the river
    for (let px of [-12, 0, 12]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.8, 5.2, 8.8), matStone);
      pier.position.set(px, -1.1, 0);
      pier.castShadow = true; pier.receiveShadow = true;
      g.add(pier);
    }

    // Gentle Boat moored near the bridge
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 5.2), matWood);
    hull.castShadow = true;
    boat.add(hull);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.5), matDarkWood);
    seat.position.set(0, 0.28, 0);
    boat.add(seat);
    boat.position.set(bx + 4, -0.82, 19);
    boat.rotation.y = 0.35;
    villageGroup.add(boat);
    boats.push({ mesh: boat, baseY: -0.82, phase: 0 });

    villageGroup.add(g);
  }

  function createWindmillAndFarms() {
    // Windmill at (125, -24)
    const wx = 125, wz = -24;
    const gy = getTerrainHeight(wx, wz);
    const wm = new THREE.Group();
    wm.position.set(wx, gy, wz);

    const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 3.6, 13.5, 10), matStone);
    tower.position.y = 6.75;
    tower.castShadow = true; tower.receiveShadow = true;
    wm.add(tower);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.5, 2.8, 10), matRoof);
    cap.position.y = 14.9;
    cap.castShadow = true;
    wm.add(cap);

    const hub = new THREE.Group();
    hub.position.set(0, 12.2, 2.4);
    const hubPin = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.0, 10), matDarkWood);
    hubPin.rotation.x = Math.PI / 2;
    hub.add(hubPin);

    const sailMat = new THREE.MeshStandardMaterial({ color: 0xf2e6cf, roughness: 0.85, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 7.6, 0.18), matDarkWood);
      spar.position.y = 3.8;
      arm.add(spar);
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 6.2), sailMat);
      sail.position.set(0.85, 4.2, 0.05);
      sail.castShadow = true;
      arm.add(sail);
      hub.add(arm);
    }
    wm.add(hub);
    windmillBlades.push(hub);
    villageGroup.add(wm);
    state.buildingCount++;

    // Farm Barn at (114, -42)
    createVillageHouse(114, -42, 0.2, { stories: 1, w: 11.5, d: 8.0, wallMat: matBrick });

    // Golden Wheat & Green Mustard Crop Fields across East side
    const fieldConfigs = [
      { x: 118, z: 22, w: 34, d: 24, color: 0xd9a938 },
      { x: 152, z: 24, w: 28, d: 26, color: 0x6c9c34 },
      { x: 122, z: 54, w: 38, d: 22, color: 0xe6be4c },
      { x: 156, z: -18, w: 28, d: 28, color: 0xcfa032 },
      { x: -102, z: 54, w: 32, d: 24, color: 0x7aa638 },
      { x: -106, z: 82, w: 30, d: 22, color: 0xdcb03a }
    ];

    fieldConfigs.forEach(fc => {
      const fg = new THREE.Group();
      const fy = getTerrainHeight(fc.x, fc.z);
      fg.position.set(fc.x, fy + 0.12, fc.z);

      const soil = new THREE.Mesh(
        new THREE.BoxGeometry(fc.w, 0.35, fc.d),
        new THREE.MeshStandardMaterial({ map: tex.fieldTex, roughness: 0.96 })
      );
      soil.receiveShadow = true;
      fg.add(soil);

      // Crop rows
      const cropMat = new THREE.MeshStandardMaterial({ color: fc.color, roughness: 0.9 });
      const rows = Math.floor(fc.d / 2.2);
      for (let r = 0; r < rows; r++) {
        const rz = -fc.d * 0.44 + (r / Math.max(1, rows - 1)) * (fc.d * 0.88);
        const strip = new THREE.Mesh(new THREE.BoxGeometry(fc.w - 1.6, 0.95, 1.15), cropMat);
        strip.position.set(0, 0.65, rz);
        strip.castShadow = true; strip.receiveShadow = true;
        fg.add(strip);
      }

      // Wooden Fence Posts around field
      for (let fx = -fc.w * 0.5; fx <= fc.w * 0.5; fx += 6) {
        for (let fz of [-fc.d * 0.5, fc.d * 0.5]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.3, 5), matWood);
          post.position.set(fx, 0.7, fz);
          fg.add(post);
        }
      }
      villageGroup.add(fg);
    });

    // Haystacks
    const hayMat = new THREE.MeshStandardMaterial({ color: 0xd6b052, roughness: 0.95 });
    for (let hp of [[106, -28], [109, -31], [134, -36], [102, 16]]) {
      const hy = getTerrainHeight(hp[0], hp[1]);
      const hay = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.8, 10), hayMat);
      hay.position.set(hp[0], hy + 1.3, hp[1]);
      hay.castShadow = true; hay.receiveShadow = true;
      villageGroup.add(hay);
    }

    // Wooden Bullock Cart Prop near road
    const cart = new THREE.Group();
    const cy = getTerrainHeight(96, 9);
    cart.position.set(96, cy + 0.75, 9);
    cart.rotation.y = -0.35;
    const bed = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 1.8), matWood);
    bed.castShadow = true;
    cart.add(bed);
    for (let wzSide of [-1.0, 1.0]) {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.1, 6, 12), matDarkWood);
      wheel.position.set(0, -0.1, wzSide);
      wheel.castShadow = true;
      cart.add(wheel);
    }
    villageGroup.add(cart);
  }

  // ==================== STREETLAMPS & POWER POLES ====================
  function createStreetLamp(x, z) {
    const gy = getTerrainHeight(x, z);
    const g = new THREE.Group();
    g.position.set(x, gy, z);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 5.4, 8), matMetal);
    pole.position.y = 2.7;
    pole.castShadow = true;
    g.add(pole);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), matMetal);
    arm.position.set(0.5, 5.3, 0);
    g.add(arm);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c2, emissive: 0xffaa33, emissiveIntensity: 0.3
    });
    lampBulbMats.push(bulbMat);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), bulbMat);
    bulb.position.set(0.95, 5.15, 0);
    g.add(bulb);

    const pLight = new THREE.PointLight(0xffad42, 0.0, 24, 1.6);
    pLight.position.set(0.95, 4.9, 0);
    g.add(pLight);
    streetLampLights.push(pLight);

    villageGroup.add(g);
  }

  // ==================== REALISTIC TREES ====================
  const foliageMats = [
    new THREE.MeshStandardMaterial({ color: 0x3b6e28, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x4b7f30, roughness: 0.88 }),
    new THREE.MeshStandardMaterial({ color: 0x2e5b22, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x5c8c38, roughness: 0.86 })
  ];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x593d25, roughness: 0.94 });

  function createTreeMesh(type, scale) {
    const s = scale || randRange(0.85, 1.35);
    const g = new THREE.Group();
    const fMat = foliageMats[Math.floor(rand() * foliageMats.length)];

    if (type === 'palm') {
      // Curved coconut palm
      const segs = 5;
      for (let i = 0; i < segs; i++) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.16 - i * 0.015, 0.22 - i * 0.015, 1.5, 7), trunkMat);
        seg.position.set(i * 0.18, 0.75 + i * 1.35, 0);
        seg.rotation.z = -0.07 * i;
        seg.castShadow = true;
        g.add(seg);
      }
      const topX = segs * 0.18, topY = segs * 1.35 + 0.5;
      for (let f = 0; f < 7; f++) {
        const a = (f / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.6, 5), fMat);
        frond.position.set(topX + Math.cos(a) * 1.4, topY - 0.1, Math.sin(a) * 1.4);
        frond.rotation.z = -Math.PI * 0.42;
        frond.rotation.y = -a;
        frond.castShadow = true;
        g.add(frond);
      }
    } else if (type === 'pine') {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 3.4, 7), trunkMat);
      trunk.position.y = 1.7;
      trunk.castShadow = true;
      g.add(trunk);
      for (let t = 0; t < 3; t++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4 - t * 0.55, 3.6 - t * 0.4, 8), foliageMats[2]);
        cone.position.y = 3.8 + t * 2.1;
        cone.castShadow = true;
        g.add(cone);
      }
    } else {
      // Broad leafy Banyan / Mango / Neem tree
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 3.8, 8), trunkMat);
      trunk.position.y = 1.9;
      trunk.castShadow = true;
      g.add(trunk);
      const puffs = type === 'banyan' ? 7 : 5;
      for (let p = 0; p < puffs; p++) {
        const rad = type === 'banyan' ? randRange(2.0, 2.9) : randRange(1.5, 2.3);
        const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(rad, 1), fMat);
        const ang = (p / puffs) * Math.PI * 2;
        const dist = p === 0 ? 0 : randRange(1.0, 2.1);
        puff.position.set(Math.cos(ang) * dist, 4.4 + (p === 0 ? 1.1 : randRange(-0.4, 0.9)), Math.sin(ang) * dist);
        puff.scale.y = 0.78;
        puff.castShadow = true; puff.receiveShadow = true;
        g.add(puff);
      }
    }

    g.scale.setScalar(s);
    state.treeCount++;
    return g;
  }

  // ==================== CHIMNEY SMOKE, CLOUDS, BIRDS, VILLAGERS ====================
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe8e4dc, transparent: true, opacity: 0.34 });
  function addChimneySmoke(origin) {
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.38, 7, 7), smokeMat);
      puff.position.copy(origin);
      villageGroup.add(puff);
      smokePuffs.push({ mesh: puff, origin: origin.clone(), phase: i * 0.33 + rand() });
    }
  }

  function createClouds() {
    const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, transparent: true, opacity: 0.88 });
    for (let i = 0; i < 22; i++) {
      const c = new THREE.Group();
      const parts = 3 + Math.floor(rand() * 3);
      for (let p = 0; p < parts; p++) {
        const s = new THREE.Mesh(new THREE.DodecahedronGeometry(randRange(5, 11), 1), cloudMat);
        s.position.set((p - parts * 0.5) * 6.5, randRange(-1.5, 2.5), randRange(-3, 3));
        s.scale.set(1.5, 0.6, 1.0);
        c.add(s);
      }
      c.position.set(randRange(-260, 260), randRange(75, 118), randRange(-260, 260));
      villageGroup.add(c);
      animatedClouds.push({ mesh: c, speed: randRange(1.2, 2.8) });
    }
  }

  function createBirds() {
    const birdMat = new THREE.MeshBasicMaterial({ color: 0x1e252e, side: THREE.DoubleSide });
    for (let i = 0; i < 14; i++) {
      const b = new THREE.Group();
      const wL = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.35), birdMat);
      wL.position.x = -0.45;
      const wR = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.35), birdMat);
      wR.position.x = 0.45;
      b.add(wL, wR);
      villageGroup.add(b);
      animatedBirds.push({
        group: b, wL, wR,
        radius: randRange(35, 120),
        height: randRange(26, 52),
        speed: randRange(0.18, 0.36),
        angle: rand() * Math.PI * 2
      });
    }
  }

  function createVillagers() {
    const tunicColors = [0xd9483b, 0x2f7cb8, 0xe6a12e, 0x3b8c52, 0x9b4d96, 0xf2ede4];
    for (let i = 0; i < 12; i++) {
      const v = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.32, 1.1, 8),
        new THREE.MeshStandardMaterial({ color: tunicColors[i % tunicColors.length], roughness: 0.85 })
      );
      body.position.y = 0.85;
      body.castShadow = true;
      v.add(body);
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.22, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xc68b59, roughness: 0.8 })
      );
      head.position.y = 1.6;
      head.castShadow = true;
      v.add(head);

      const onEW = i % 2 === 0;
      const startPos = randRange(-60, 50);
      villageGroup.add(v);
      villagers.push({
        mesh: v,
        onEW,
        pos: startPos,
        dir: rand() > 0.5 ? 1 : -1,
        lane: randRange(-2.4, 2.4),
        speed: randRange(1.8, 3.0)
      });
    }
  }

  function createFirefliesAndRain() {
    // Fireflies
    const ffGeo = new THREE.BufferGeometry();
    const ffPos = [];
    for (let i = 0; i < 180; i++) {
      const fx = randRange(-120, 140), fz = randRange(-120, 120);
      ffPos.push(fx, getTerrainHeight(fx, fz) + randRange(1.0, 4.5), fz);
    }
    ffGeo.setAttribute('position', new THREE.Float32BufferAttribute(ffPos, 3));
    const ffMat = new THREE.PointsMaterial({ color: 0xffe86b, size: 0.55, transparent: true, opacity: 0 });
    fireflies = new THREE.Points(ffGeo, ffMat);
    villageGroup.add(fireflies);

    // Rain Particles
    const rGeo = new THREE.BufferGeometry();
    const rPos = [];
    for (let i = 0; i < 1800; i++) {
      rPos.push(randRange(-140, 140), randRange(0, 85), randRange(-140, 140));
    }
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    const rMat = new THREE.PointsMaterial({ color: 0xc8dcf0, size: 0.38, transparent: true, opacity: 0.0 });
    rainSystem = new THREE.Points(rGeo, rMat);
    villageGroup.add(rainSystem);
  }

  // ==================== POPULATE ENTIRE VILLAGE ====================
  function populateVillage() {
    buildTerrain();
    buildRoads();


    // 1. Grand Haveli (North Anchor)
    createGrandHaveli(-8, -72, 0);

    // 2. Hill Temple (North-West Landmark)
    createTemple(-112, -88);

    // 3. Central Chaupal & Stone Well
    createChaupalAndWell();

    // 4. Stone Arch Bridge
    createStoneBridge();

    // 5. Bazaar Row along East-West Main Road (West of bridge)
    const shopColors = [0xe8c391, 0xd48e6a, 0xbfd4c1, 0xe8d9b5, 0xc9d7e3, 0xdeb078];
    for (let i = 0; i < 6; i++) {
      const sx = 12 + i * 8.2;
      const sz = Math.sin(sx * 0.018) * 6;
      createBazaarShop(sx, sz - 7.8, 0, shopColors[i % shopColors.length]);
      if (i % 2 === 0) {
        createBazaarShop(sx + 2, sz + 8.2, Math.PI, shopColors[(i + 3) % shopColors.length]);
      }
    }

    // 6. Residential Neighborhoods (24+ Realistic Houses across 4 quarters)
    const housePlacements = [
      // North-West Residential Quarter
      [-34, -22, 0.15, 2], [-52, -24, -0.1, 1], [-70, -18, 0.2, 2],
      [-36, -44, 0.05, 1], [-56, -46, 0.3, 2], [-76, -42, -0.2, 1],
      // North-East Quarter (near Haveli & River)
      [18, -32, -0.2, 2], [36, -36, 0.15, 1], [20, -54, 0.0, 2], [40, -56, -0.25, 1],
      // South-West Quarter (around Pond & Chaupal)
      [-32, 22, Math.PI - 0.1, 2], [-34, 46, Math.PI * 0.5, 1],
      [-30, 72, Math.PI * 0.45, 2], [-56, 76, 0.1, 1], [-78, 22, -0.15, 2],
      // South-Central & South-East Quarter
      [16, 28, Math.PI + 0.12, 2], [36, 30, Math.PI - 0.18, 1],
      [14, 52, Math.PI * 0.5, 2], [36, 54, -Math.PI * 0.5, 1],
      [18, 78, Math.PI, 2], [-10, 86, Math.PI, 1], [38, 82, Math.PI * 0.85, 2],
      // East Riverbank Farmhouses
      [104, -12, -Math.PI * 0.45, 2], [110, 44, -Math.PI * 0.6, 1]
    ];

    housePlacements.forEach(hp => {
      createVillageHouse(hp[0], hp[1], hp[2], { stories: hp[3] });
    });

    // 7. Windmill & Agricultural Farms
    createWindmillAndFarms();

    // 8. Streetlamps along main roads & chaupal
    for (let lx = -65; lx <= 110; lx += 24) {
      if (Math.abs(lx - riverCenterX(0)) > 16) {
        createStreetLamp(lx, Math.sin(lx * 0.018) * 6 - 4.8);
      }
    }
    for (let lz = -55; lz <= 85; lz += 28) {
      createStreetLamp(-13.5, lz);
    }

    // 9. Dense Natural Trees (avoiding roads, river, pond, and house footprints)

    const occupied = [
      { x: -8, z: -72, r: 22 }, // Haveli
      { x: -112, z: -88, r: 16 }, // Temple
      { x: -8, z: 16, r: 14 }, // Chaupal
      { x: 125, z: -24, r: 12 }, // Windmill
      ...housePlacements.map(h => ({ x: h[0], z: h[1], r: 8.5 }))
    ];

    for (let i = 0; i < 230; i++) {
      const tx = randRange(-210, 210);
      const tz = randRange(-210, 210);
      const ty = getTerrainHeight(tx, tz);
      // Avoid river water, pond, main roads, and buildings
      if (ty < -0.15) continue;
      if (Math.abs(tx - riverCenterX(tz)) < 14) continue;
      if (Math.hypot(tx + 58, tz - 42) < 21) continue;
      if (Math.abs(tz - Math.sin(tx * 0.018) * 6) < 9 && tx > -135 && tx < 160) continue;
      if (Math.abs(tx - (-8 + Math.cos(tz * 0.02) * 5)) < 8 && tz > -120 && tz < 130) continue;
      // Avoid farm fields
      if (tx > 98 && tx < 175 && tz > -35 && tz < 70) continue;

      let clash = false;
      for (let j = 0; j < occupied.length; j++) {
        if (Math.hypot(tx - occupied[j].x, tz - occupied[j].z) < occupied[j].r) {
          clash = true; break;
        }
      }
      if (clash) continue;

      let type = 'broad';
      if (Math.abs(tx - riverCenterX(tz)) < 26 || Math.hypot(tx + 58, tz - 42) < 32) {
        type = rand() > 0.35 ? 'palm' : 'broad';
      } else if (ty > 8) {
        type = rand() > 0.3 ? 'pine' : 'broad';
      } else if (rand() > 0.82) {
        type = 'palm';
      }

      const tree = createTreeMesh(type);
      tree.position.set(tx, ty - 0.1, tz);
      tree.rotation.y = rand() * Math.PI * 2;
      villageGroup.add(tree);
    }

    createClouds();
    createBirds();
    if (opts.includeVillagers) createVillagers();
    createFirefliesAndRain();

  }


  function updateEnvironment() {
    const t = state.timeOfDay; // 5.5 to 23.5

    // Sun elevation
    const sunAngle = ((t - 6) / 12) * Math.PI; // 0 at 6am, PI/2 at noon, PI at 6pm
    const elev = Math.sin(sunAngle);
    const azim = Math.cos(sunAngle);
    const sunDir = new THREE.Vector3(azim * 180, Math.max(12, elev * 190), 95).normalize();

    const isNight = t >= 19.2 || t <= 5.8;
    const isSunset = (t > 16.0 && t < 19.2) || (t > 5.8 && t < 7.8);

    sunLight.position.copy(sunDir).multiplyScalar(220);
    skyMat.uniforms.sunDir.value.copy(sunDir);

    let topC, horC, sunC, fogC, sunInt, hemiInt, fogDens;

    if (isNight) {
      topC = new THREE.Color(0x070d1c);
      horC = new THREE.Color(0x162238);
      sunC = new THREE.Color(0x9bb8e8); // moonlight
      fogC = new THREE.Color(0x111a2c);
      sunInt = 0.42;
      hemiInt = 0.3;
      fogDens = 0.0026;
      starMat.opacity = 0.88;
      if (fireflies) fireflies.material.opacity = 0.9;
    } else if (isSunset) {
      const warmth = t > 12 ? Math.min(1, (t - 16.0) / 2.6) : Math.min(1, (7.8 - t) / 2.0);
      topC = new THREE.Color(0x285b96).lerp(new THREE.Color(0x1e2545), warmth * 0.75);
      horC = new THREE.Color(0xf2b97e).lerp(new THREE.Color(0xe66a3c), warmth * 0.8);
      sunC = new THREE.Color(0xffd78a).lerp(new THREE.Color(0xff7d3b), warmth * 0.7);
      fogC = horC.clone().lerp(new THREE.Color(0x9e6a50), 0.25);
      sunInt = 1.85 - warmth * 0.65;
      hemiInt = 0.66 - warmth * 0.2;
      fogDens = 0.0023;
      starMat.opacity = warmth * 0.35;
      if (fireflies) fireflies.material.opacity = warmth * 0.55;
    } else {
      topC = new THREE.Color(0x2b75c4);
      horC = new THREE.Color(0xbce0f7);
      sunC = new THREE.Color(0xfff5de);
      fogC = new THREE.Color(0xc4dff0);
      sunInt = 1.95;
      hemiInt = 0.82;
      fogDens = 0.0014;
      starMat.opacity = 0;
      if (fireflies) fireflies.material.opacity = 0;
    }

    // Weather adjustments
    if (state.weather === 'mist') {
      fogDens = 0.0052;
      sunInt *= 0.72;
      horC.lerp(new THREE.Color(0xd5dee6), 0.45);
      fogC.lerp(new THREE.Color(0xd0dae3), 0.5);
    } else if (state.weather === 'rain') {
      fogDens = 0.0044;
      sunInt *= 0.48;
      topC.lerp(new THREE.Color(0x3a4654), 0.7);
      horC.lerp(new THREE.Color(0x5b6978), 0.7);
      fogC.lerp(new THREE.Color(0x526070), 0.75);
    }
    if (rainSystem) {
      rainSystem.material.opacity = state.weather === 'rain' ? 0.62 : 0.0;
    }

    skyMat.uniforms.topColor.value.copy(topC);
    skyMat.uniforms.horizonColor.value.copy(horC);
    skyMat.uniforms.sunColor.value.copy(sunC);
    scene.background.copy(fogC);
    scene.fog.color.copy(fogC);
    scene.fog.density = fogDens;

    sunLight.color.copy(sunC);
    sunLight.intensity = sunInt;
    hemiLight.intensity = hemiInt;

    // Night window & streetlamp glow
    const nightFactor = isNight ? 1.0 : (isSunset ? 0.55 : 0.05);
    nightWindowMats.forEach(m => { m.emissiveIntensity = nightFactor * 1.4; });
    lampBulbMats.forEach(m => { m.emissiveIntensity = nightFactor * 1.8; });
    streetLampLights.forEach(l => { l.intensity = nightFactor * 2.0; });

  }



    function setTimeOfDay(val) {
      if (typeof val === 'string') {
        const mapped = TIME_PRESETS[val.toLowerCase()];
        if (mapped != null) state.timeOfDay = mapped;
      } else if (typeof val === 'number' && !isNaN(val)) {
        state.timeOfDay = Math.max(5.5, Math.min(23.5, val));
      }
      updateEnvironment();
    }

    function setWeather(mode) {
      if (mode === 'clear' || mode === 'mist' || mode === 'rain') {
        state.weather = mode;
        updateEnvironment();
      }
    }

    function update(dt, elapsed) {
      // 1. Windmill Rotation
      for (let i = 0; i < windmillBlades.length; i++) {
        windmillBlades[i].rotation.z -= dt * 0.72;
      }
      // 2. Clouds Drift
      for (let i = 0; i < animatedClouds.length; i++) {
        const c = animatedClouds[i];
        c.mesh.position.x += c.speed * dt;
        if (c.mesh.position.x > 270) c.mesh.position.x = -270;
      }
      // 3. Birds Circling
      for (let i = 0; i < animatedBirds.length; i++) {
        const b = animatedBirds[i];
        b.angle += b.speed * dt;
        const bx = Math.cos(b.angle) * b.radius;
        const bz = Math.sin(b.angle) * b.radius;
        b.group.position.set(bx, b.height + Math.sin(elapsed * 2 + i) * 1.4, bz);
        b.group.rotation.y = -b.angle;
        const flap = Math.sin(elapsed * 9 + i * 2) * 0.55;
        b.wL.rotation.z = flap;
        b.wR.rotation.z = -flap;
      }
      // 4. Boat Gentle Bobbing
      for (let i = 0; i < boats.length; i++) {
        const bt = boats[i];
        bt.mesh.position.y = bt.baseY + Math.sin(elapsed * 1.8 + bt.phase) * 0.1;
        bt.mesh.rotation.z = Math.sin(elapsed * 1.3 + bt.phase) * 0.05;
      }
      // 5. Temple Flag Flutter
      if (templeFlag) {
        templeFlag.rotation.y = Math.sin(elapsed * 5.2) * 0.18;
      }
      // 6. Chimney Smoke
      for (let i = 0; i < smokePuffs.length; i++) {
        const sp = smokePuffs[i];
        const prog = (elapsed * 0.25 + sp.phase) % 1;
        sp.mesh.position.set(
          sp.origin.x + prog * 2.2,
          sp.origin.y + prog * 5.2,
          sp.origin.z + Math.sin(elapsed + i) * 0.35
        );
        sp.mesh.scale.setScalar(0.6 + prog * 1.7);
      }
      // 7. Walking Villagers
      for (let i = 0; i < villagers.length; i++) {
        const v = villagers[i];
        v.pos += v.dir * v.speed * dt;
        if (v.pos > 55) v.dir = -1;
        if (v.pos < -65) v.dir = 1;
        let vx, vz;
        if (v.onEW) {
          vx = v.pos;
          vz = Math.sin(vx * 0.018) * 6 + v.lane;
        } else {
          vz = v.pos;
          vx = -8 + Math.cos(vz * 0.02) * 5 + v.lane;
        }
        const vy = Math.max(-0.3, getTerrainHeight(vx, vz));
        v.mesh.position.set(vx, vy + Math.abs(Math.sin(elapsed * 7 + i)) * 0.08, vz);
      }
      // 8. Rain Falling
      if (rainSystem && state.weather === 'rain') {
        const rp = rainSystem.geometry.attributes.position;
        for (let i = 0; i < rp.count; i++) {
          let y = rp.getY(i) - dt * 52;
          if (y < 0) y = 82;
          rp.setY(i, y);
        }
        rp.needsUpdate = true;
      }
    }

    populateVillage();
    updateEnvironment();

    return {
      root: villageGroup,
      getTerrainHeight,
      riverCenterX,
      setTimeOfDay,
      setWeather,
      update,
      groundY: 0.24,
      buildingCount: state.buildingCount,
      treeCount: state.treeCount,
      landmarks: {
        chowk:   { x: -3,   y: 0.27, z: -0.3 },
        haveli:  { x: -8,   y: 0.24, z: -52  },
        chaupal: { x: -8,   y: 0.24, z: 16   },
        bazaar:  { x: 34,   y: 0.24, z: 0    },
        bridge:  { x: 68,   y: 2.26, z: 0    },
        temple:  { x: -112, y: 9.5,  z: -88  },
        farms:   { x: 125,  y: 0.24, z: -24  }
      }
    };
  }

  global.createSundarpurVillage = createSundarpurVillage;
})(typeof window !== 'undefined' ? window : globalThis);
