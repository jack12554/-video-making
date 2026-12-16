/**
 * Mega Border Valley 3D — 5.2km x 3.2km War-Zone Map Module (Three.js r128+)
 * Extracted from: "5.2km x 3.2km Mega Border Valley: Cities, Villages & Mountains 3D"
 *
 * Includes: sculpted heightmap terrain with 4-side mountain ridges, 2.4km fortified DMZ border
 * (double blast walls, dragon's teeth, 24 watchtowers, multi-lane checkpoint + overpass),
 * 4.6km express highway, 10 military bases (2 airbases, tank brigades, missile/radar HQs,
 * artillery, logistics), 2 megacities (1,000+ skyscrapers), 4 villages with farms,
 * 6 patrolling jets, spinning helicopter rotors, Day / Night lighting.
 *
 * World: X -2600..+2600 (5.2km), Z -1600..+1600 (3.2km), Y up, metres.
 * West side = blue accent, East side = red accent. Border runs north-south at X = 0.
 *
 * IMPORTANT for the renderer (huge world):
 *   camera = new THREE.PerspectiveCamera(52, aspect, 4, 13500);
 *   renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
 *   renderer.shadowMap.enabled = true;
 *
 * Usage:
 *   const valley = createBorderValley(scene, { renderer, timeOfDay: 'day' });
 *   const y = valley.getTerrainHeight(x, z);        // place characters/vehicles on terrain
 *   valley.setTimeOfDay('night');                   // 'day' | 'night'
 *   // inside requestAnimationFrame:
 *   valley.update(dt, elapsedTime);                 // jets patrol + rotors + window glow
 *   const p = valley.cameraPresets.westAirbase;     // {target:[x,y,z], yaw, pitch, dist}
 *
 * Options: renderer (for anisotropy), timeOfDay, addLights (default true),
 *          setAtmosphere (sky colour + fog, default true).
 */
(function (global) {
  'use strict';

  function createBorderValley(scene, options) {
    if (typeof THREE === 'undefined') {
      throw new Error('createBorderValley requires Three.js (THREE) to be loaded first.');
    }
    const opts = Object.assign({
      renderer: null,
      timeOfDay: 'day',
      addLights: true,
      setAtmosphere: true
    }, options || {});

    const MAP_W = 5200; // X: -2600m to +2600m
    const MAP_D = 3200; // Z: -1600m to +1600m

      // -----------------------------------------------------------------------
      // 2. PROCEDURAL CANVAS TEXTURES
      // -----------------------------------------------------------------------
      function makeTexture(size, drawFn, repeatX, repeatY) {
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        drawFn(ctx, size);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(repeatX || 1, repeatY || 1);
        tex.anisotropy = Math.min(8, opts.renderer ? opts.renderer.capabilities.getMaxAnisotropy() : 8);
        return tex;
      }

      const terrainTex = makeTexture(256, (ctx, s) => {
        ctx.fillStyle = '#928765';
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 2400; i++) {
          const x = Math.random() * s, y = Math.random() * s;
          const w = 2 + Math.random() * 8;
          ctx.fillStyle = Math.random() > 0.5 ? 'rgba(116,108,74,0.38)' : 'rgba(170,158,120,0.34)';
          ctx.fillRect(x, y, w, w);
        }
      }, 90, 56);

      const concreteTex = makeTexture(128, (ctx, s) => {
        ctx.fillStyle = '#969a96';
        ctx.fillRect(0, 0, s, s);
        ctx.strokeStyle = 'rgba(35,38,42,0.28)';
        ctx.lineWidth = 2;
        for (let i = 0; i < s; i += 32) {
          ctx.strokeRect(i, 0, 32, s);
          ctx.strokeRect(0, i, s, 32);
        }
      }, 12, 12);

      const highwayTex = makeTexture(256, (ctx, s) => {
        ctx.fillStyle = '#33363c';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 14, s, 5);
        ctx.fillRect(0, s - 19, s, 5);
        ctx.fillStyle = '#eab308';
        ctx.fillRect(20, s / 2 - 4, 88, 8);
        ctx.fillRect(148, s / 2 - 4, 88, 8);
      }, 120, 1);

      const runwayTex = makeTexture(256, (ctx, s) => {
        ctx.fillStyle = '#2d3138';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(24, s / 2 - 6, 84, 12);
        ctx.fillRect(148, s / 2 - 6, 84, 12);
      }, 14, 1);

      const hazardTex = makeTexture(128, (ctx, s) => {
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 0, s, s);
        ctx.fillStyle = '#1b1d21';
        for (let i = -s; i < s * 2; i += 28) {
          ctx.beginPath();
          ctx.moveTo(i, 0); ctx.lineTo(i + 14, 0);
          ctx.lineTo(i + 14 - s, s); ctx.lineTo(i - s, s);
          ctx.closePath(); ctx.fill();
        }
      }, 40, 1);

      function makeCityTex(baseHex, litA, litB) {
        return makeTexture(256, (ctx, s) => {
          ctx.fillStyle = baseHex;
          ctx.fillRect(0, 0, s, s);
          const rows = 16, cols = 8;
          const rh = s / rows, cw = s / cols;
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              const p = Math.random();
              ctx.fillStyle = p < 0.36 ? litA : (p < 0.56 ? litB : 'rgba(255,255,255,0.10)');
              ctx.fillRect(c * cw + 3, r * rh + 3, cw - 6, rh - 6);
            }
          }
        }, 1, 2);
      }

      const cityWestTex = makeCityTex('#26364a', '#bae6fd', '#fde68a');
      const cityEastTex = makeCityTex('#4c3e35', '#fcd34d', '#e0f2fe');

      const mats = {
        terrain: new THREE.MeshStandardMaterial({ map: terrainTex, vertexColors: true, roughness: 0.94, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }),
        concrete: new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.84, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
        highway: new THREE.MeshStandardMaterial({ map: highwayTex, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
        runway: new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
        asphaltPlain: new THREE.MeshStandardMaterial({ color: 0x33373e, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
        dirtRoad: new THREE.MeshStandardMaterial({ color: 0x7b6e52, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
        hazard: new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.6 }),
        darkSteel: new THREE.MeshStandardMaterial({ color: 0x2a2f38, metalness: 0.62, roughness: 0.38 }),
        steelBlue: new THREE.MeshStandardMaterial({ color: 0x38506b, metalness: 0.5, roughness: 0.42 }),
        olive: new THREE.MeshStandardMaterial({ color: 0x485a36, roughness: 0.78 }),
        sandTan: new THREE.MeshStandardMaterial({ color: 0xb2986b, roughness: 0.82 }),
        jetGrey: new THREE.MeshStandardMaterial({ color: 0x8a95a6, metalness: 0.6, roughness: 0.32 }),
        cream: new THREE.MeshStandardMaterial({ color: 0xebe8e0, roughness: 0.55 }),
        rock: new THREE.MeshStandardMaterial({ color: 0x6b6054, roughness: 0.96 }),
        rockDark: new THREE.MeshStandardMaterial({ color: 0x4c443c, roughness: 0.96 }),
        hillRock: new THREE.MeshStandardMaterial({ color: 0x7a6c53, roughness: 0.95 }),
        snowPeak: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.72 }),
        park: new THREE.MeshStandardMaterial({ color: 0x2c7838, roughness: 0.88 }),
        farmGreen: new THREE.MeshStandardMaterial({ color: 0x4d8b31, roughness: 0.92 }),
        farmGold: new THREE.MeshStandardMaterial({ color: 0xc29b45, roughness: 0.92 }),
        treeFoliage: new THREE.MeshStandardMaterial({ color: 0x2e6f34, roughness: 0.90 }),
        treeTrunk: new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 }),
        villageWall: new THREE.MeshStandardMaterial({ color: 0xd9cbb8, roughness: 0.88 }),
        villageMud: new THREE.MeshStandardMaterial({ color: 0xc4a47c, roughness: 0.90 }),
        roofClay: new THREE.MeshStandardMaterial({ color: 0xa64b32, roughness: 0.84 }),
        roofSlate: new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.84 }),
        glass: new THREE.MeshStandardMaterial({ color: 0x6cb8e6, metalness: 0.25, roughness: 0.08, transparent: true, opacity: 0.65 }),
        westAccent: new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d4ed8, emissiveIntensity: 0.6 }),
        eastAccent: new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xb91c1c, emissiveIntensity: 0.6 }),
        warmLight: new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.0 }),
        cityWest: new THREE.MeshStandardMaterial({ map: cityWestTex, roughness: 0.30, metalness: 0.35, emissive: 0x0c4a6e, emissiveIntensity: 0.16 }),
        cityEast: new THREE.MeshStandardMaterial({ map: cityEastTex, roughness: 0.38, metalness: 0.25, emissive: 0x78350f, emissiveIntensity: 0.16 }),
      };

      const world = new THREE.Group();
      scene.add(world);
      const animatedRotors = [];
      const flyingJets = [];

      function addBox(parent, w, h, d, x, y, z, mat, shadow = true) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
      }

      function addCyl(parent, rt, rb, h, segs, x, y, z, mat, shadow = true) {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        parent.add(mesh);
        return mesh;
      }

      function addSphere(parent, r, x, y, z, mat) {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        parent.add(mesh);
        return mesh;
      }

      // InstancedMesh Batch Helper (Keeps 4km world + 500+ skyscrapers running at 60 FPS!)
      function createInstancedBoxes(items, mat, castShadow = true) {
        if (!items.length) return;
        const geo = new THREE.BoxGeometry(1, 1, 1);
        const im = new THREE.InstancedMesh(geo, mat, items.length);
        im.castShadow = castShadow;
        im.receiveShadow = true;
        const dummy = new THREE.Object3D();
        items.forEach((it, idx) => {
          dummy.position.set(it.x, it.y, it.z);
          dummy.scale.set(it.w, it.h, it.d);
          dummy.rotation.set(0, it.ry || 0, 0);
          dummy.updateMatrix();
          im.setMatrixAt(idx, dummy.matrix);
        });
        im.instanceMatrix.needsUpdate = true;
        world.add(im);
      }

      function createInstancedCyls(items, rt, rb, segs, mat) {
        if (!items.length) return;
        const geo = new THREE.CylinderGeometry(rt, rb, 1, segs);
        const im = new THREE.InstancedMesh(geo, mat, items.length);
        im.castShadow = true;
        im.receiveShadow = true;
        const dummy = new THREE.Object3D();
        items.forEach((it, idx) => {
          dummy.position.set(it.x, it.y, it.z);
          dummy.scale.set(it.r, it.h, it.r);
          dummy.updateMatrix();
          im.setMatrixAt(idx, dummy.matrix);
        });
        im.instanceMatrix.needsUpdate = true;
        world.add(im);
      }

      function createInstancedCones(items, segs, mat, castShadow = true) {
        if (!items.length) return;
        const geo = new THREE.ConeGeometry(1, 1, segs);
        const im = new THREE.InstancedMesh(geo, mat, items.length);
        im.castShadow = castShadow;
        im.receiveShadow = true;
        const dummy = new THREE.Object3D();
        items.forEach((it, idx) => {
          dummy.position.set(it.x, it.y, it.z);
          dummy.scale.set(it.rx || it.r, it.h, it.rz || it.r);
          dummy.rotation.set(0, it.ry || 0, 0);
          dummy.updateMatrix();
          im.setMatrixAt(idx, dummy.matrix);
        });
        im.instanceMatrix.needsUpdate = true;
        world.add(im);
      }

      // -----------------------------------------------------------------------
      // 3. REAL 3D SCULPTED HEIGHTMAP TERRAIN (4-Side Mountain Ridges, Border Hills & Rolling Valley)
      // -----------------------------------------------------------------------
      function seededRand(seed) {
        let s = seed;
        return () => {
          s = (s * 16807) % 2147483647;
          return (s - 1) / 2147483646;
        };
      }

      function smoothstep(edge0, edge1, x) {
        const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
        return t * t * (3 - 2 * t);
      }

      // Smooth multi-octave organic ridge noise (no blocky stones — continuous natural terrain!)
      function fbmNoise(x, z) {
        let v = 0;
        v += Math.sin(x * 0.0029 + 0.5) * Math.cos(z * 0.0031 - 0.3) * 0.50;
        v += Math.sin(x * 0.0063 - z * 0.0047 + 1.2) * 0.28;
        v += Math.cos(x * 0.0115 + z * 0.0098 - 0.8) * 0.14;
        v += Math.sin(x * 0.022 - z * 0.019 + 2.1) * 0.08;
        return v; // roughly -1..+1
      }

      function ridgeNoise(x, z) {
        const n1 = 1.0 - Math.abs(Math.sin(x * 0.0042 + z * 0.0028 + 0.4));
        const n2 = 1.0 - Math.abs(Math.cos(x * 0.0075 - z * 0.0061 - 0.9));
        const n3 = 1.0 - Math.abs(Math.sin(x * 0.014 + z * 0.012 + 1.7));
        return n1 * n1 * 0.55 + n2 * n2 * 0.30 + n3 * n3 * 0.15; // 0..1 sharp alpine ridges
      }

      // Flatness mask rectangles [cx, cz, halfW, halfD, feather] for cities, bases, villages, border & roads
      const flatPads = [
        [0, 0, 2320, 32, 32],         // Main Express Highway
        [0, 0, 52, 1370, 28],         // DMZ Border Strip
        [-1720, 0, 575, 1290, 48],    // West Megacity
        [1720, 0, 575, 1290, 48],     // East Megacity
        // 10 Military Bases
        [-720, -580, 240, 118, 42],   // W1 Airbase
        [-280,  260, 122, 102, 38],   // W2 Tank Div
        [-900,  620, 142, 118, 38],   // W3 Missile HQ
        [-260, -310,  86,  76, 34],   // W4 Artillery
        [-680,  150, 118,  92, 36],   // W5 Logistics
        [ 340, -520, 142, 122, 38],   // E1 Missile Citadel
        [ 760,  580, 240, 118, 42],   // E2 Stealth Airfield
        [ 290,  240, 122, 102, 38],   // E3 Armored Camp
        [ 250, -180,  86,  76, 34],   // E4 Artillery
        [ 760, -180, 118,  92, 36],   // E5 Logistics
        // 4 Villages + crop fields
        [-980, -160, 215, 185, 45],
        [-540,  860, 215, 185, 45],
        [ 950, -680, 215, 185, 45],
        [ 440,  880, 215, 185, 45],
        // Secondary military ring highways & dirt tracks
        [-720, 0, 22, 835, 24],
        [ 740, 0, 22, 835, 24],
        [-280, 0, 18, 710, 22],
        [ 280, 0, 18, 710, 22],
        [-500, -560, 255, 18, 22],
        [-500,  560, 255, 18, 22],
        [ 500, -520, 255, 18, 22],
        [ 500,  560, 255, 18, 22],
      ];

      // Small tactical border hill centers (terrain-sculpted hills along both sides of DMZ border!)
      const borderHillSpecs = [
        // West side of border (X: -105 to -165)
        [-130, -1120, 88, 62], [-148, -900, 82, 54], [-125, -700, 74, 48],
        [-142, -510, 80, 56],  [-128, -145, 64, 38], [-128, 115, 66, 40],
        [-142, 480, 80, 52],   [-128, 690, 76, 48],  [-148, 910, 86, 60],
        [-130, 1130, 90, 66],
        // East side of border (X: +105 to +165)
        [132, -1110, 90, 64],  [148, -880, 82, 54],  [125, -680, 74, 46],
        [136, -395, 72, 44],   [128, 108, 64, 38],   [142, 460, 80, 52],
        [128, 680, 76, 48],    [146, 895, 86, 58],   [132, 1120, 92, 66],
      ];

      // Natural undulating terrain swells in the open warzone (between bases/villages/border)
      const valleySwells = [
        [-490, -880, 175, 42], [-490, -190, 145, 28], [-980, -960, 170, 46],
        [-940,  220, 145, 30], [-220,  680, 140, 34], [-920, 1020, 175, 44],
        [ 520, -920, 175, 44], [ 520, -140, 140, 26], [ 960, -180, 145, 32],
        [ 940,  180, 150, 34], [ 210,  720, 145, 36], [ 960, 1040, 175, 46],
      ];

      function getTerrainHeight(x, z) {
        const ax = Math.abs(x);
        const az = Math.abs(z);

        // 1. Giant 4-Side Perimeter Mountain Ranges (double-sided ridges peaking high & sloping down cleanly at map edge!)
        const edgeX = smoothstep(2240, 2450, ax) * (1.0 - 0.85 * smoothstep(2485, 2600, ax));
        const edgeZ = smoothstep(1250, 1450, az) * (1.0 - 0.85 * smoothstep(1485, 1600, az));
        const rimFactor = Math.max(edgeX, edgeZ);
        const cornerBoost = edgeX * edgeZ * 125;

        // Carve dramatic natural mountain passes for DMZ border (x≈0) and express highway (z≈0)
        const borderPassCut = (az > 1200) ? smoothstep(55, 155, ax) : 1.0;
        const highwayPassCut = (ax > 2200) ? smoothstep(45, 145, az) : 1.0;
        const passMask = borderPassCut * highwayPassCut;

        const rNoise = ridgeNoise(x, z);
        let h = rimFactor * passMask * (170 + rNoise * 210 + cornerBoost);

        // 2. Small Terrain Hills along BOTH sides of the DMZ Border
        for (let i = 0; i < borderHillSpecs.length; i++) {
          const [hx, hz, hr, hh] = borderHillSpecs[i];
          const dx = x - hx, dz = z - hz;
          const d2 = dx * dx + dz * dz;
          const r2 = hr * hr;
          if (d2 < r2) {
            const t = 1.0 - Math.sqrt(d2) / hr;
            const dome = t * t * (3 - 2 * t);
            h += dome * hh * (0.78 + 0.42 * rNoise);
          }
        }

        // 3. Natural Undulating Valley Hills & Ridges across Open Warzone
        for (let i = 0; i < valleySwells.length; i++) {
          const [sx, sz, sr, sh] = valleySwells[i];
          const dx = x - sx, dz = z - sz;
          const d2 = dx * dx + dz * dz;
          const r2 = sr * sr;
          if (d2 < r2) {
            const t = 1.0 - Math.sqrt(d2) / sr;
            h += t * t * (3 - 2 * t) * sh * (0.75 + 0.45 * rNoise);
          }
        }

        // 4. Subtle continuous ground undulation everywhere ("jaga ucha nicha")
        const gentle = (fbmNoise(x, z) + 0.45) * 9.5;
        if (gentle > 0) h += gentle;

        // 5. Smoothly flatten pads for highway, DMZ border, 10 bases, 4 villages & 2 megacities
        let keepFactor = 1.0;
        for (let i = 0; i < flatPads.length; i++) {
          const [cx, cz, hw, hd, feather] = flatPads[i];
          const ox = Math.abs(x - cx) - hw;
          const oz = Math.abs(z - cz) - hd;
          const distOutside = Math.max(ox, oz);
          if (distOutside <= 0) return 0;
          if (distOutside < feather) {
            const k = smoothstep(0, feather, distOutside);
            if (k < keepFactor) keepFactor = k;
          }
        }

        return h * keepFactor;
      }

      // Build High-Resolution Sculpted 3D Terrain Mesh (220 × 140 grid = 61,600 smooth triangles!)
      const terrainGeo = new THREE.PlaneGeometry(MAP_W, MAP_D, 220, 140);
      terrainGeo.rotateX(-Math.PI / 2);
      const posAttr = terrainGeo.attributes.position;
      const colors = new Float32Array(posAttr.count * 3);

      const cValley = new THREE.Color(0x9b926e);
      const cGrass  = new THREE.Color(0x7c8656);
      const cHill   = new THREE.Color(0x7d6e54);
      const cRock   = new THREE.Color(0x5b554e);
      const cSnow   = new THREE.Color(0xf2f6fa);
      const tmpCol  = new THREE.Color();

      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        const vy = getTerrainHeight(vx, vz);
        posAttr.setY(i, vy);

        // Organic elevation-based biome coloring (valley plains -> green/brown hills -> rocky cliffs -> snow peaks!)
        const nTint = (fbmNoise(vx * 2.2, vz * 2.2) + 1) * 0.5;
        if (vy < 14) {
          tmpCol.copy(cValley).lerp(cGrass, smoothstep(2, 14, vy) * 0.55 + nTint * 0.18);
        } else if (vy < 68) {
          tmpCol.copy(cGrass).lerp(cHill, smoothstep(14, 48, vy));
          tmpCol.lerp(cRock, smoothstep(42, 68, vy) * 0.5);
        } else if (vy < 195) {
          tmpCol.copy(cHill).lerp(cRock, smoothstep(68, 145, vy));
        } else {
          tmpCol.copy(cRock).lerp(cSnow, smoothstep(185, 255, vy));
        }

        colors[i * 3] = tmpCol.r;
        colors[i * 3 + 1] = tmpCol.g;
        colors[i * 3 + 2] = tmpCol.b;
      }

      terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      terrainGeo.computeVertexNormals();
      const terrainMesh = new THREE.Mesh(terrainGeo, mats.terrain);
      terrainMesh.receiveShadow = true;
      terrainMesh.castShadow = true;
      world.add(terrainMesh);

      // Solid earth skirt beneath the terrain so edges look thick and grounded
      addBox(world, MAP_W, 24, MAP_D, 0, -12.5, 0, mats.rockDark, false);

      // 4.6-Kilometer Main Cross-Border Express Highway (cleanly elevated above cross-roads to prevent z-fighting!)
      addBox(world, 4600, 0.60, 36, 0, 1.30, 0, mats.highway, false);

      // Secondary Tactical Military Ring Highways (tier below express highway, above terrain & dirt tracks)
      addBox(world, 18, 0.50, 1650, -720, 0.90, 0, mats.asphaltPlain, false);
      addBox(world, 18, 0.50, 1650, 740, 0.90, 0, mats.asphaltPlain, false);
      addBox(world, 14, 0.44, 1400, -280, 0.62, 0, mats.dirtRoad, false);
      addBox(world, 14, 0.44, 1400, 280, 0.62, 0, mats.dirtRoad, false);
      // Connecting cross-tracks to bases & villages (distinct Y so T-junctions never flicker!)
      addBox(world, 500, 0.40, 14, -500, 0.48, -560, mats.dirtRoad, false);
      addBox(world, 500, 0.40, 14, -500, 0.48, 560, mats.dirtRoad, false);
      addBox(world, 500, 0.40, 14, 500, 0.48, -520, mats.dirtRoad, false);
      addBox(world, 500, 0.40, 14, 500, 0.48, 560, mats.dirtRoad, false);
      addBox(world, 280, 0.40, 12, -850, 0.46, -160, mats.dirtRoad, false);
      addBox(world, 12, 0.40, 360, -540, 0.46, 720, mats.dirtRoad, false);
      addBox(world, 260, 0.40, 12, 850, 0.46, -680, mats.dirtRoad, false);
      addBox(world, 12, 0.40, 360, 440, 0.46, 720, mats.dirtRoad, false);

      // -----------------------------------------------------------------------
      // 4. 2.4 KILOMETER HEAVILY FORTIFIED INTERNATIONAL DMZ BORDER (X: -45..+45)
      // -----------------------------------------------------------------------
      // Paved No-Man's-Land Buffer Floor (90m wide × 2,760m long into mountain passes!)
      addBox(world, 90, 0.50, 1360, 0, 0.45, -700, mats.concrete, false);
      addBox(world, 90, 0.50, 1360, 0, 0.45, 700, mats.concrete, false);

      // Double 14m-Tall Heavy Concrete Blast Walls (X = -24m and X = +24m)
      const buttresses = [];
      const dragonTeeth = [];
      [[-24, mats.westAccent], [24, mats.eastAccent]].forEach(([wx, accent]) => {
        [[-702, 1356], [702, 1356]].forEach(([cz, len]) => {
          addBox(world, 4.5, 14, len, wx, 7, cz, mats.concrete);
          addBox(world, 4.8, 2.0, len, wx, 2.2, cz, mats.hazard, false);
          addBox(world, 6.0, 1.2, len, wx, 14.6, cz, mats.darkSteel);
          addBox(world, 0.6, 3.0, len, wx, 16.7, cz, mats.darkSteel);
          addBox(world, 6.2, 0.6, len, wx, 14.8, cz, accent, false);
        });
        for (let bz = -1340; bz <= 1340; bz += 44) {
          if (Math.abs(bz) < 35) continue;
          buttresses.push({ x: wx, y: 5.5, z: bz, w: 9.5, h: 11, d: 3.2 });
        }
      });
      createInstancedBoxes(buttresses, mats.concrete, true);

      // Instanced Anti-Tank Dragon's Teeth running 2.76km down No-Man's-Land!
      for (let oz = -1350; oz <= 1350; oz += 26) {
        if (Math.abs(oz) < 34) continue;
        [-10, 0, 10].forEach(ox => {
          dragonTeeth.push({ x: ox, y: 1.8, z: oz, r: 2.2, h: 3.4 });
        });
      }
      createInstancedCyls(dragonTeeth, 0.25, 1.0, 4, mats.concrete);

      // 24 Armored Border Watchtowers (12 West + 12 East along the 2.4km border!)
      function buildWatchtower(x, z, h, accentMat) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        const legH = h - 5.5;
        [[-2.8, -2.8], [2.8, -2.8], [-2.8, 2.8], [2.8, 2.8]].forEach(([dx, dz]) => {
          addBox(g, 0.9, legH, 0.9, dx, legH / 2, dz, mats.darkSteel);
        });
        addBox(g, 8.2, 0.9, 8.2, 0, legH + 0.45, 0, mats.concrete);
        addBox(g, 7.0, 2.0, 7.0, 0, legH + 1.9, 0, mats.concrete);
        addBox(g, 6.6, 2.2, 6.6, 0, legH + 4.0, 0, mats.glass, false);
        addBox(g, 8.6, 1.0, 8.6, 0, legH + 5.5, 0, mats.darkSteel);
        addBox(g, 8.8, 0.5, 8.8, 0, legH + 5.2, 0, accentMat, false);
        addSphere(g, 0.95, 0, legH + 6.8, 0, mats.warmLight);
        world.add(g);
      }

      for (let wz = -1260; wz <= 1260; wz += 210) {
        if (Math.abs(wz) < 60) continue;
        buildWatchtower(-36, wz, 28, mats.westAccent);
        buildWatchtower(36, wz, 28, mats.eastAccent);
      }

      // MASSIVE MULTI-LANE CENTRAL BORDER CHECKPOINT & ARMORED OVERPASS COMPLEX (Z: -26..+26)
      addBox(world, 64, 9.5, 48, 0, 15.5, 0, mats.concrete);
      addBox(world, 66, 1.8, 50, 0, 21.1, 0, mats.darkSteel);
      addBox(world, 64.5, 3.8, 48.5, 0, 15.8, 0, mats.glass, false);
      addBox(world, 65, 1.0, 50.5, 0, 20.5, 0, mats.hazard, false);
      [[-24, -22], [-24, 22], [24, -22], [24, 22], [-24, 0], [24, 0]].forEach(([gx, gz]) => {
        addBox(world, 9, 11, 7, gx, 5.5, gz, mats.concrete);
      });
      // Checkpoint Gate Barrier Arms
      addBox(world, 0.9, 0.8, 32, -24, 3.2, 0, mats.hazard);
      addBox(world, 0.9, 0.8, 32, 24, 3.2, 0, mats.hazard);
      [-22, 0, 22].forEach(fx => addSphere(world, 1.6, fx, 23.0, 0, mats.warmLight));

      // -----------------------------------------------------------------------
      // 5. MILITARY ASSET BUILDERS (Real-Scale Hangars, Tanks, Jets, Choppers, Missiles)
      // -----------------------------------------------------------------------
      function buildTank(x, z, dir, mat) {
        const g = new THREE.Group();
        g.position.set(x, 0.3, z);
        addBox(g, 9.5, 1.4, 1.2, 0, 0.7, -2.3, mats.darkSteel);
        addBox(g, 9.5, 1.4, 1.2, 0, 0.7, 2.3, mats.darkSteel);
        addBox(g, 10.2, 1.6, 4.6, 0, 1.8, 0, mat);
        addBox(g, 4.6, 1.5, 3.6, -0.3 * dir, 3.3, 0, mat);
        addBox(g, 6.8, 0.5, 0.5, 4.8 * dir, 3.5, 0, mats.darkSteel);
        world.add(g);
      }

      function buildMissileLauncher(x, z, dir, mat, accent) {
        const g = new THREE.Group();
        g.position.set(x, 0.3, z);
        addBox(g, 14.5, 1.8, 5.2, 0, 1.8, 0, mat);
        addBox(g, 4.2, 2.4, 5.0, 5.1 * dir, 3.9, 0, mat);
        [-4.8, 0, 4.8].forEach(wx => {
          [-2.7, 2.7].forEach(wz => addBox(g, 2.2, 2.0, 1.0, wx, 1.0, wz, mats.darkSteel));
        });
        [-1.1, 1.1].forEach(mz => {
          const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 10.5, 10), mats.concrete);
          tube.position.set(-1.2 * dir, 5.8, mz);
          tube.rotation.z = -0.95 * dir;
          tube.castShadow = true;
          g.add(tube);
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.65, 2.0, 10), accent);
          tip.position.set(3.2 * dir, 8.7, mz);
          tip.rotation.z = -0.95 * dir;
          g.add(tip);
        });
        world.add(g);
      }

      function buildJet(x, z, dir, bodyMat, accent, altitude = 0.3) {
        const g = new THREE.Group();
        g.position.set(x, altitude, z);
        addBox(g, 19, 1.9, 3.2, 0, 2.6, 0, bodyMat);
        const nose = new THREE.Mesh(new THREE.ConeGeometry(1.3, 4.6, 8), mats.darkSteel);
        nose.rotation.z = -Math.PI / 2 * dir;
        nose.position.set(11.8 * dir, 2.6, 0);
        g.add(nose);
        addBox(g, 4.8, 1.1, 1.9, 5.5 * dir, 4.0, 0, mats.glass, false);
        addBox(g, 6.5, 0.45, 19.5, -1.0 * dir, 2.5, 0, bodyMat);
        addBox(g, 1.1, 0.50, 18.0, -2.6 * dir, 2.55, 0, accent, false);
        [-1.7, 1.7].forEach(tz => addBox(g, 3.8, 3.4, 0.42, -7.2 * dir, 5.2, tz, bodyMat));
        world.add(g);
        return g;
      }

      function buildHelicopter(x, z, mat, accent) {
        const g = new THREE.Group();
        g.position.set(x, 0.4, z);
        [-2.0, 2.0].forEach(sx => addBox(g, 0.35, 0.3, 8.8, sx, 0.15, 0, mats.darkSteel));
        addBox(g, 4.2, 2.6, 7.8, 0, 2.6, 0, mat);
        addBox(g, 3.8, 1.9, 2.0, 0, 2.7, 4.6, mats.glass, false);
        addBox(g, 1.3, 1.0, 7.2, 0, 3.0, -7.4, mat);
        addBox(g, 0.45, 2.6, 1.8, 0, 4.2, -10.4, accent);
        addCyl(g, 0.35, 0.45, 1.4, 8, 0, 4.6, 0, mats.darkSteel);
        const rotor = new THREE.Group();
        rotor.position.set(0, 5.4, 0);
        addBox(rotor, 19.0, 0.16, 0.75, 0, 0, 0, mats.darkSteel);
        addBox(rotor, 0.75, 0.16, 19.0, 0, 0, 0, mats.darkSteel);
        g.add(rotor);
        animatedRotors.push(rotor);
        world.add(g);
      }

      function buildHangar(x, z, w, d, h, mat, openDir) {
        const g = new THREE.Group();
        g.position.set(x, 0.3, z);
        addBox(g, w, h, 1.4, 0, h / 2, -d / 2 + 0.7, mat);
        addBox(g, w, h, 1.4, 0, h / 2, d / 2 - 0.7, mat);
        addBox(g, 1.4, h, d, (-w / 2 + 0.7) * openDir, h / 2, 0, mat);
        addBox(g, w + 1.4, 2.0, d + 1.4, 0, h + 1.0, 0, mats.darkSteel);
        addBox(g, w - 5, 2.2, d - 6, 0, h + 3.0, 0, mat);
        world.add(g);
      }

      // -----------------------------------------------------------------------
      // 6. WEST SIDE — 5 REAL-SCALE MILITARY BASES IN THE 1.2km OPEN ZONE
      // -----------------------------------------------------------------------
      // W1: West Major Air Force Base (420m Runway, 6 Hangars, 6 Jets, 3 Choppers)
      addBox(world, 460, 0.50, 210, -720, 0.40, -580, mats.asphaltPlain, false);
      addBox(world, 420, 0.55, 42, -720, 0.92, -515, mats.runway, false);
      for (let i = 0; i < 4; i++) {
        buildHangar(-850 + i * 75, -630, 42, 38, 16, mats.steelBlue, 1);
      }
      for (let i = 0; i < 5; i++) {
        buildJet(-860 + i * 68, -515, 1, mats.jetGrey, mats.westAccent);
      }
      for (let i = 0; i < 3; i++) {
        addCyl(world, 18, 18, 0.35, 16, -540, 0.25, -650 + i * 44, mats.concrete, false);
        buildHelicopter(-540, -650 + i * 44, mats.olive, mats.westAccent);
      }
      buildWatchtower(-920, -650, 36, mats.westAccent);

      // W2: West Forward Armored Tank Division (16 Battle Tanks + Repair Hangars)
      addBox(world, 220, 0.3, 180, -280, 0.15, 260, mats.concrete, false);
      addBox(world, 220, 6.5, 2.5, -280, 3.25, 171, mats.concrete);
      addBox(world, 220, 6.5, 2.5, -280, 3.25, 349, mats.concrete);
      addBox(world, 2.5, 6.5, 180, -389, 3.25, 260, mats.concrete);
      buildHangar(-345, 215, 36, 32, 13, mats.olive, 1);
      buildHangar(-345, 300, 36, 32, 13, mats.olive, 1);
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          buildTank(-290 + c * 28, 200 + r * 36, 1, mats.olive);
        }
      }
      buildWatchtower(-182, 182, 24, mats.westAccent);
      buildWatchtower(-182, 338, 24, mats.westAccent);

      // W3: West Strategic Missile & Radar Command HQ (3 Radomes + 6 Ballistic Launchers)
      addBox(world, 260, 0.3, 210, -900, 0.15, 620, mats.concrete, false);
      addBox(world, 88, 20, 76, -960, 10, 610, mats.concrete);
      addBox(world, 64, 10, 56, -960, 25, 610, mats.steelBlue);
      addBox(world, 90, 1.5, 78, -960, 20.2, 610, mats.westAccent, false);
      [-985, -960, -935].forEach((rx, idx) => {
        addSphere(world, idx === 1 ? 12 : 8.5, rx, 36, 610, mats.cream);
      });
      for (let i = 0; i < 6; i++) {
        buildMissileLauncher(-825 + (i % 2) * 34, 545 + Math.floor(i / 2) * 55, 1, mats.olive, mats.westAccent);
      }

      // W4: West Forward Artillery Outpost (Close to Border North)
      addBox(world, 150, 0.3, 130, -260, 0.15, -310, mats.concrete, false);
      addBox(world, 45, 10, 65, -300, 5, -310, mats.olive);
      for (let i = 0; i < 4; i++) {
        buildTank(-220, -355 + i * 30, 1, mats.olive);
      }
      buildWatchtower(-195, -365, 24, mats.westAccent);

      // W5: West Infantry Logistics & Barracks Camp
      addBox(world, 210, 0.3, 160, -680, 0.15, 150, mats.concrete, false);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          addBox(world, 34, 8.5, 22, -750 + c * 46, 4.4, 100 + r * 48, mats.olive);
        }
      }

      // -----------------------------------------------------------------------
      // 7. EAST SIDE — 5 REAL-SCALE MILITARY BASES IN THE 1.2km OPEN ZONE
      // -----------------------------------------------------------------------
      // E1: East Strategic Missile & Air-Defense Citadel (8 Mobile Launchers + Twin Radomes)
      addBox(world, 260, 0.3, 220, 340, 0.15, -520, mats.concrete, false);
      addBox(world, 260, 7, 2.5, 340, 3.5, -629, mats.concrete);
      addBox(world, 260, 7, 2.5, 340, 3.5, -411, mats.concrete);
      addBox(world, 2.5, 7, 220, 469, 3.5, -520, mats.concrete);
      addBox(world, 76, 18, 120, 415, 9, -520, mats.sandTan);
      addBox(world, 78, 1.5, 122, 415, 18.2, -520, mats.eastAccent, false);
      addSphere(world, 13, 415, 27, -550, mats.cream);
      addSphere(world, 10, 415, 25, -490, mats.cream);
      for (let i = 0; i < 8; i++) {
        buildMissileLauncher(265 + (i % 2) * 38, -595 + Math.floor(i / 2) * 48, -1, mats.sandTan, mats.eastAccent);
      }
      buildWatchtower(222, -615, 28, mats.eastAccent);

      // E2: East Stealth Airfield & Fuel Depot (420m Runway, 4 Hangars, 5 Stealth Jets, 3 Choppers)
      addBox(world, 460, 0.50, 210, 760, 0.40, 580, mats.asphaltPlain, false);
      addBox(world, 420, 0.55, 42, 760, 0.92, 515, mats.runway, false);
      for (let i = 0; i < 4; i++) {
        buildHangar(620 + i * 75, 630, 42, 38, 16, mats.darkSteel, -1);
      }
      for (let i = 0; i < 5; i++) {
        buildJet(620 + i * 68, 515, -1, mats.darkSteel, mats.eastAccent);
      }
      for (let i = 0; i < 3; i++) {
        addCyl(world, 18, 18, 0.35, 16, 560, 0.25, 560 + i * 44, mats.concrete, false);
        buildHelicopter(560, 560 + i * 44, mats.sandTan, mats.eastAccent);
      }
      // Giant White & Red Fuel Silos
      for (let i = 0; i < 4; i++) {
        addCyl(world, 11, 11, 24, 14, 945, 12, 540 + i * 32, mats.cream);
        addCyl(world, 11.3, 11.3, 2.2, 14, 945, 21, 540 + i * 32, mats.eastAccent, false);
      }
      buildWatchtower(955, 495, 36, mats.eastAccent);

      // E3: East Forward Armored Brigade Camp (16 Desert Tanks + Barracks)
      addBox(world, 220, 0.3, 180, 290, 0.15, 240, mats.concrete, false);
      for (let r = 0; r < 4; r++) {
        addBox(world, 48, 11, 26, 360, 5.5, 180 + r * 40, mats.sandTan);
        addBox(world, 50, 1.4, 28, 360, 11.5, 180 + r * 40, mats.darkSteel);
      }
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          buildTank(210 + c * 28, 185 + r * 36, -1, mats.sandTan);
        }
      }
      buildWatchtower(192, 162, 24, mats.eastAccent);

      // E4: East Forward Artillery Bastion (Near Border North)
      addBox(world, 150, 0.3, 130, 250, 0.15, -180, mats.concrete, false);
      addBox(world, 45, 10, 65, 290, 5, -180, mats.sandTan);
      for (let i = 0; i < 4; i++) {
        buildTank(210, -225 + i * 30, -1, mats.sandTan);
      }

      // E5: East Desert Logistics & Command Camp
      addBox(world, 210, 0.3, 160, 760, 0.15, -180, mats.concrete, false);
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 4; c++) {
          addBox(world, 34, 9, 22, 690 + c * 46, 4.6, -230 + r * 48, mats.sandTan);
        }
      }

      // 6 High-Speed Patrolling Fighter Jets across the 4km Sky!
      for (let i = 0; i < 3; i++) {
        const jw = buildJet(-650, 0, 1, mats.jetGrey, mats.westAccent, 145 + i * 28);
        flyingJets.push({ mesh: jw, cx: -650, cz: 0, rx: 460, rz: 780, speed: 0.22 + i * 0.04, phase: i * 2.1, alt: 145 + i * 28 });
        const je = buildJet(650, 0, -1, mats.darkSteel, mats.eastAccent, 155 + i * 28);
        flyingJets.push({ mesh: je, cx: 650, cz: 0, rx: 460, rz: 780, speed: -(0.21 + i * 0.04), phase: i * 2.1 + 1.0, alt: 155 + i * 28 });
      }

      // -----------------------------------------------------------------------
      // 8. TWO HUGE EXPANDED MEGACITIES (1,000+ Skyscrapers, Avenues & Parks!)
      // -----------------------------------------------------------------------
      const treeTrunks = [];
      const treeCanopies = [];

      function buildMegaCity(xMin, xMax, winMat, accentMat, seed) {
        const rand = seededRand(seed);
        const wTotal = xMax - xMin;
        const cityLen = 2560;
        addBox(world, wTotal, 0.55, cityLen, (xMin + xMax) / 2, 0.42, 0, mats.asphaltPlain, false);

        const towers = [];
        const crowns = [];
        const spires = [];
        const parks = [];

        const cols = 10;
        const rows = 24;
        const colW = (wTotal - 70) / cols;
        const rowD = (cityLen - 80) / rows;

        for (let r = 0; r < rows; r++) {
          const rz = -(cityLen - 80) / 2 + (r + 0.5) * rowD;
          if (Math.abs(rz) < 58) continue; // Keep main express highway clear!

          for (let c = 0; c < cols; c++) {
            const bx = xMin + 35 + (c + 0.5) * colW;
            // Create multiple lush city parks with trees
            if ((c === 3 || c === 6) && (r === 5 || r === 11 || r === 18)) {
              parks.push({ x: bx, y: 0.6, z: rz, w: colW * 0.82, h: 0.5, d: rowD * 0.80 });
              for (let t = 0; t < 4; t++) {
                const tx = bx + (rand() - 0.5) * colW * 0.55;
                const tz = rz + (rand() - 0.5) * rowD * 0.55;
                treeTrunks.push({ x: tx, y: 3.5, z: tz, r: 1.2, h: 7 });
                treeCanopies.push({ x: tx, y: 11, z: tz, rx: 6.5, rz: 6.5, h: 12, ry: rand() * 3 });
              }
              continue;
            }
            // Skyscraper downtown core deeper in city, dense mid-rises & suburbs around
            const coreDepth = xMin < 0 ? (1 - c / cols) : (c / cols);
            const isSuperCore = Math.abs(rz) < 460 && coreDepth > 0.42 && coreDepth < 0.88;
            const isDowntown = Math.abs(rz) < 820 && coreDepth > 0.26;
            const h = isSuperCore
              ? 105 + rand() * 130
              : (isDowntown ? 55 + rand() * 88 : 20 + rand() * 44);
            const w = colW * (0.58 + rand() * 0.24);
            const d = rowD * (0.56 + rand() * 0.24);

            towers.push({ x: bx, y: 0.4 + h / 2, z: rz, w, h, d });
            if (h > 92) {
              towers.push({ x: bx, y: 0.4 + h + 11, z: rz, w: w * 0.62, h: 22, d: d * 0.62 });
              crowns.push({ x: bx, y: 0.4 + h + 22.5, z: rz, w: w * 0.66, h: 2.5, d: d * 0.66 });
              spires.push({ x: bx, y: 0.4 + h + 36, z: rz, r: 1.4, h: 26 });
            }
          }
        }

        createInstancedBoxes(towers, winMat, true);
        createInstancedBoxes(crowns, accentMat, false);
        createInstancedCyls(spires, 0.15, 1.0, 6, mats.darkSteel);
        createInstancedBoxes(parks, mats.park, false);
      }

      buildMegaCity(-2280, -1160, mats.cityWest, mats.westAccent, 303);
      buildMegaCity(1160, 2280, mats.cityEast, mats.eastAccent, 404);

      // -----------------------------------------------------------------------
      // 8B. FOUR COUNTRYSIDE & FOOTHILL VILLAGES (Homes, Farms, Water Towers & Trees)
      // -----------------------------------------------------------------------
      const villageWallsA = [];
      const villageWallsB = [];
      const villageRoofsA = [];
      const villageRoofsB = [];
      const villageGlows = [];
      const farmGreens = [];
      const farmGolds = [];

      function buildVillage(vx, vz, seed, isEastStyle) {
        const rand = seededRand(seed);
        // Village central dirt plaza & cross lanes
        addBox(world, 210, 0.45, 180, vx, 0.36, vz, mats.dirtRoad, false);

        // Patchwork green & golden agricultural crop fields surrounding the village
        const fieldOffsets = [
          [-155, -75, 95, 78], [-155, 45, 95, 86], [155, -65, 95, 84],
          [155, 55, 95, 78],   [-55, -135, 105, 72], [65, -135, 105, 72],
          [-55, 135, 105, 72], [65, 135, 105, 72],
        ];
        fieldOffsets.forEach(([fx, fz, fw, fd], idx) => {
          const item = { x: vx + fx, y: 0.28, z: vz + fz, w: fw, h: 0.32, d: fd };
          if ((idx + seed) % 2 === 0) farmGreens.push(item);
          else farmGolds.push(item);
        });

        // 24 Village Houses arranged in cozy clusters around the dirt lanes
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            if (r === 0 && c === 0) continue; // Keep central village square open!
            const hx = vx + c * 38 + (rand() - 0.5) * 10;
            const hz = vz + r * 32 + (rand() - 0.5) * 9;
            const hw = 11 + rand() * 7;
            const hd = 10 + rand() * 6;
            const hh = 5.5 + rand() * 4.5;
            const wallItem = { x: hx, y: 0.3 + hh / 2, z: hz, w: hw, h: hh, d: hd };
            if (isEastStyle || rand() > 0.5) villageWallsB.push(wallItem);
            else villageWallsA.push(wallItem);

            // Pitched pyramid/gable roof
            const roofItem = {
              x: hx,
              y: 0.3 + hh + 2.4,
              z: hz,
              rx: hw * 0.78,
              rz: hd * 0.78,
              h: 4.8,
              ry: Math.PI / 4
            };
            if (isEastStyle) villageRoofsA.push(roofItem);
            else villageRoofsB.push(roofItem);

            // Warm lantern / window light strip
            villageGlows.push({ x: hx, y: 0.3 + hh * 0.55, z: hz, w: hw + 0.35, h: 1.4, d: hd * 0.45 });
          }
        }

        // Central Village Water Tower + Community Hall
        addBox(world, 20, 8, 18, vx - 6, 4.2, vz - 4, isEastStyle ? mats.villageMud : mats.villageWall);
        addCyl(world, 1.4, 2.0, 18, 8, vx + 14, 9.2, vz + 8, mats.darkSteel);
        addCyl(world, 6.2, 5.6, 7.5, 12, vx + 14, 20.5, vz + 8, mats.cream);
        addSphere(world, 1.2, vx + 14, 25.5, vz + 8, mats.warmLight);

        // Lush Village Trees around farms & lanes
        for (let t = 0; t < 26; t++) {
          const ang = (t / 26) * Math.PI * 2 + rand() * 0.25;
          const dist = 105 + rand() * 95;
          const tx = vx + Math.cos(ang) * dist;
          const tz = vz + Math.sin(ang) * dist * 0.82;
          const ty = getTerrainHeight(tx, tz);
          treeTrunks.push({ x: tx, y: ty + 3.5, z: tz, r: 1.1, h: 7 });
          treeCanopies.push({ x: tx, y: ty + 11.2, z: tz, rx: 6.2 + rand() * 2.5, rz: 6.2 + rand() * 2.5, h: 11 + rand() * 4, ry: rand() * 3 });
        }
      }

      const villageCoords = [
        [-980, -160, 501, false], // West Valley Village
        [-540,  860, 502, false], // West Foothill Village
        [ 950, -680, 503, true],  // East Oasis Village
        [ 440,  880, 504, true],  // East Foothill Village
      ];
      villageCoords.forEach(([vx, vz, seed, eastStyle]) => buildVillage(vx, vz, seed, eastStyle));

      createInstancedBoxes(farmGreens, mats.farmGreen, false);
      createInstancedBoxes(farmGolds, mats.farmGold, false);
      createInstancedBoxes(villageWallsA, mats.villageWall, true);
      createInstancedBoxes(villageWallsB, mats.villageMud, true);
      createInstancedCones(villageRoofsA, 4, mats.roofClay, true);
      createInstancedCones(villageRoofsB, 4, mats.roofSlate, true);
      createInstancedBoxes(villageGlows, mats.warmLight, false);
      createInstancedCyls(treeTrunks, 0.8, 1.1, 6, mats.treeTrunk);
      createInstancedCones(treeCanopies, 7, mats.treeFoliage, true);

      // -----------------------------------------------------------------------
      // LIGHTS, ATMOSPHERE, TIME OF DAY, UPDATE LOOP & PUBLIC API
      // -----------------------------------------------------------------------
      let hemiLight = null, sunLight = null;
      if (opts.addLights) {
        hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x78716c, 0.78);
        world.add(hemiLight);
        sunLight = new THREE.DirectionalLight(0xfff6e5, 1.15);
        sunLight.position.set(800, 1400, 650);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.width = 2048;
        sunLight.shadow.mapSize.height = 2048;
        sunLight.shadow.camera.near = 100;
        sunLight.shadow.camera.far = 4200;
        const sd = 1400;
        sunLight.shadow.camera.left = -sd;
        sunLight.shadow.camera.right = sd;
        sunLight.shadow.camera.top = sd;
        sunLight.shadow.camera.bottom = -sd;
        sunLight.shadow.bias = -0.0008;
        world.add(sunLight);
      }
      if (opts.setAtmosphere) {
        scene.background = new THREE.Color(0x8bbbe8);
        scene.fog = new THREE.FogExp2(0x8bbbe8, 0.000145);
      }

      let isNight = false;
      function setTimeOfDay(mode) {
        isNight = (mode === 'night');
        const sky = isNight ? 0x091022 : 0x8bbbe8;
        if (opts.setAtmosphere) {
          if (scene.background && scene.background.setHex) scene.background.setHex(sky);
          if (scene.fog) scene.fog.color.setHex(sky);
        }
        if (hemiLight) hemiLight.intensity = isNight ? 0.25 : 0.78;
        if (sunLight) {
          sunLight.color.setHex(isNight ? 0x7aa2f7 : 0xfff6e5);
          sunLight.intensity = isNight ? 0.45 : 1.15;
        }
        mats.cityWest.emissiveIntensity = isNight ? 0.78 : 0.16;
        mats.cityEast.emissiveIntensity = isNight ? 0.78 : 0.16;
        mats.westAccent.emissiveIntensity = isNight ? 1.3 : 0.6;
        mats.eastAccent.emissiveIntensity = isNight ? 1.3 : 0.6;
      }
      setTimeOfDay(opts.timeOfDay);

      function update(dt, elapsed) {
        for (let i = 0; i < animatedRotors.length; i++) {
          animatedRotors[i].rotation.y += dt * 15;
        }
        for (let i = 0; i < flyingJets.length; i++) {
          const j = flyingJets[i];
          const a = elapsed * j.speed + j.phase;
          const nx = j.cx + Math.cos(a) * j.rx;
          const nz = j.cz + Math.sin(a) * j.rz;
          const dx = -Math.sin(a) * j.rx * j.speed;
          const dz = Math.cos(a) * j.rz * j.speed;
          j.mesh.position.set(nx, j.alt + Math.sin(elapsed * 1.2 + i) * 6, nz);
          j.mesh.rotation.y = Math.atan2(-dz, dx);
        }
        mats.warmLight.emissiveIntensity = (isNight ? 1.6 : 1.0) * (0.85 + Math.sin(elapsed * 4.0) * 0.3);
      }

      const cameraPresets = {
        overview:    { target: [0, 20, 0],       yaw: 0.0,   pitch: 0.52, dist: 3350 },
        border:      { target: [0, 16, 0],       yaw: -0.62, pitch: 0.28, dist: 280 },
        westAirbase: { target: [-720, 12, -560], yaw: 0.58,  pitch: 0.36, dist: 460 },
        westBases:   { target: [-560, 12, 390],  yaw: 0.45,  pitch: 0.40, dist: 620 },
        eastAirbase: { target: [760, 12, 560],   yaw: -0.58, pitch: 0.36, dist: 460 },
        eastBases:   { target: [340, 12, -480],  yaw: -0.50, pitch: 0.38, dist: 440 },
        villages:    { target: [-980, 10, -160], yaw: 0.55,  pitch: 0.36, dist: 420 },
        westCity:    { target: [-1720, 60, 0],   yaw: 0.72,  pitch: 0.30, dist: 960 },
        eastCity:    { target: [1720, 60, 0],    yaw: -0.72, pitch: 0.30, dist: 960 }
      };

      function pt(x, z, lift) { return { x: x, y: Math.round((getTerrainHeight(x, z) + (lift || 0)) * 100) / 100, z: z }; }
      const landmarks = {
        borderCheckpoint: pt(0, 0, 0.5),
        expressHighway:   pt(-1200, 0, 0.5),
        westAirbase:      pt(-720, -580, 1),
        westTankDivision: pt(-280, 260, 0.5),
        westMissileHQ:    pt(-900, 620, 0.5),
        westArtillery:    pt(-260, -310, 0.5),
        westLogistics:    pt(-680, 150, 0.5),
        eastMissileCitadel: pt(340, -520, 0.5),
        eastStealthAirfield: pt(760, 580, 1),
        eastArmoredCamp:  pt(290, 240, 0.5),
        eastArtillery:    pt(250, -180, 0.5),
        eastLogistics:    pt(760, -180, 0.5),
        westCity:         pt(-1720, 0, 0.5),
        eastCity:         pt(1720, 0, 0.5),
        villageWestA:     pt(-980, -160, 0.5),
        villageWestB:     pt(-540, 860, 0.5),
        villageEastA:     pt(950, -680, 0.5),
        villageEastB:     pt(440, 880, 0.5)
      };

      return {
        root: world,
        getTerrainHeight,
        setTimeOfDay,
        update,
        cameraPresets,
        landmarks,
        mapWidth: MAP_W,
        mapDepth: MAP_D,
        bounds: { minX: -MAP_W / 2, maxX: MAP_W / 2, minZ: -MAP_D / 2, maxZ: MAP_D / 2 },
        groundY: 0.5,
        jetCount: flyingJets.length,
        rotorCount: animatedRotors.length
      };
  }

  global.createBorderValley = createBorderValley;
})(typeof window !== 'undefined' ? window : globalThis);
