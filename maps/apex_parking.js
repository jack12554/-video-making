/**
 * Apex Park 3D — Architectural Parking Lot Map Module (Three.js r128+)
 * Extracted from: Apex Park 3D — High-Quality Three.js Parking Simulator
 *
 * Includes: 54x42m asphalt parking lot, concrete perimeter walls, hazard pillars,
 * 14 painted parking bays, wheel-stops, floodlight poles, entry booth with P sign,
 * distant city skyline, optional parked cars & traffic cones, and Sunset/Night/Day lighting.
 *
 * Usage:
 *   const lot = createApexParking(scene, { timeOfDay: 'sunset', includeParkedCars: true });
 *   lot.setTimeOfDay('night'); // 'sunset' | 'night' | 'day'
 */
(function (global) {
  'use strict';

  function createApexParking(scene, options) {
    if (typeof THREE === 'undefined') {
      throw new Error('createApexParking requires Three.js (THREE) to be loaded first.');
    }
    const opts = Object.assign({
      timeOfDay: 'sunset',
      includeParkedCars: true,
      includeCones: true
    }, options || {});

    const parkingGroup = new THREE.Group();
    parkingGroup.name = 'ApexParkingLot';
    scene.add(parkingGroup);

      function createAsphaltTexture() {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#252932';
        ctx.fillRect(0, 0, 512, 512);
        // Fine aggregate noise
        for (let i = 0; i < 18000; i++) {
          const x = Math.random() * 512;
          const y = Math.random() * 512;
          const v = 26 + Math.floor(Math.random() * 34);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
          ctx.fillRect(x, y, 2, 2);
        }
        // Subtle expansion joints
        ctx.strokeStyle = 'rgba(12,15,22,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(0, 0, 512, 512);
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(16, 16);
        tex.anisotropy = 8;
        return tex;
      }

      function createHazardTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#eab308';
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = '#18181b';
        for (let i = -256; i < 512; i += 48) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + 24, 0);
          ctx.lineTo(i - 100, 256);
          ctx.lineTo(i - 124, 256);
          ctx.closePath();
          ctx.fill();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }

      function createConcreteTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#64748b';
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 5000; i++) {
          const v = 85 + Math.floor(Math.random() * 40);
          ctx.fillStyle = `rgba(${v},${v + 5},${v + 12},0.45)`;
          ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        return tex;
      }

      function createParkingSignTexture(text) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 14;
        ctx.strokeRect(14, 14, 228, 228);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 148px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, 128, 138);
        return new THREE.CanvasTexture(c);
      }



    const asphaltTex = createAsphaltTexture();
    const hazardTex = createHazardTexture();
    const concreteTex = createConcreteTexture();
    const pSignTex = createParkingSignTexture('P');

    const hemiLight = new THREE.HemisphereLight(0xffe0b2, 0x1e293b, 0.75);
    parkingGroup.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xffb470, 1.8);
    sunLight.position.set(28, 36, 22);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 5;
    sunLight.shadow.camera.far = 110;
    const d = 32;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0004;
    parkingGroup.add(sunLight);

    const lampLights = [];
    const lampBulbs = [];
    const staticObstacles = [];

      function buildEnvironment() {
        // Ground asphalt slab
        const ground = new THREE.Mesh(
          new THREE.PlaneGeometry(54, 42),
          new THREE.MeshStandardMaterial({
            map: asphaltTex,
            roughness: 0.84,
            metalness: 0.08
          })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        parkingGroup.add(ground);

        // Outer apron ground
        const outerGround = new THREE.Mesh(
          new THREE.PlaneGeometry(240, 240),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.95 })
        );
        outerGround.rotation.x = -Math.PI / 2;
        outerGround.position.y = -0.06;
        parkingGroup.add(outerGround);

        // Perimeter concrete walls with hazard trim
        const wallMat = new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.8 });
        const trimMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.6 });

        const walls = [
          { x: 0, z: -13.5, w: 40, h: 1.5, d: 0.8 },  // North
          { x: 0, z: 16.5, w: 40, h: 1.5, d: 0.8 },   // South
          { x: -20, z: 1.5, w: 0.8, h: 1.5, d: 30.8 }, // West
          { x: 20, z: 1.5, w: 0.8, h: 1.5, d: 30.8 }   // East
        ];
        walls.forEach(w => {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.w, w.h, w.d), wallMat);
          mesh.position.set(w.x, w.h / 2, w.z);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          parkingGroup.add(mesh);

          // Top coping
          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(w.w + 0.12, 0.14, w.d + 0.12),
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 })
          );
          cap.position.set(w.x, w.h + 0.07, w.z);
          parkingGroup.add(cap);

          staticObstacles.push({ x: w.x, z: w.z, hw: w.w / 2, hl: w.d / 2, yaw: 0, isWall: true });
        });

        // Painted Parking Bay Lines (North row: 7 bays, South row: 7 bays)
        const lineMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
        const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

        for (let i = -3; i <= 4; i++) {
          const lx = -1.8 + i * 3.6;
          // North bay dividers
          const nLine = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 5.6), lineMat);
          nLine.rotation.x = -Math.PI / 2;
          nLine.position.set(lx, 0.015, -6);
          parkingGroup.add(nLine);

          // South bay dividers (skip middle for parallel area visual variety)
          const sLine = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 5.6), lineMat);
          sLine.rotation.x = -Math.PI / 2;
          sLine.position.set(lx, 0.015, 10);
          parkingGroup.add(sLine);
        }

        // Back curb wheel-stops for North bays
        const stopMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 });
        for (let i = -3; i <= 3; i++) {
          const bx = i * 3.6;
          const stop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.24), stopMat);
          stop.position.set(bx, 0.07, -8.5);
          stop.castShadow = true;
          stop.receiveShadow = true;
          parkingGroup.add(stop);
        }

        // Center driving lane dashed line
        for (let x = -16; x <= 16; x += 3.2) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.14), yellowLineMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(x, 0.015, 2.0);
          parkingGroup.add(dash);
        }

        // Concrete Structural Pillars with Hazard Bases
        const pillarCoords = [
          { x: -16.5, z: -10.5 },
          { x: 16.5, z: -10.5 },
          { x: -16.5, z: 13.5 },
          { x: 16.5, z: 13.5 },
          { x: -15.2, z: -6.0 },
          { x: 15.2, z: -6.0 }
        ];
        pillarCoords.forEach(p => {
          const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.1, 1.15), trimMat);
          base.position.set(p.x, 0.55, p.z);
          base.castShadow = true;
          base.receiveShadow = true;
          parkingGroup.add(base);

          const col = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.2, 0.95), wallMat);
          col.position.set(p.x, 3.2, p.z);
          col.castShadow = true;
          parkingGroup.add(col);

          staticObstacles.push({ x: p.x, z: p.z, hw: 0.62, hl: 0.62, yaw: 0 });
        });

        // Street / Parking Floodlight Poles
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
        const lampCoords = [
          { x: -12, z: -12.2 },
          { x: 0, z: -12.2 },
          { x: 12, z: -12.2 },
          { x: -12, z: 15.2 },
          { x: 12, z: 15.2 }
        ];
        lampCoords.forEach(lc => {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 6.8, 10), poleMat);
          pole.position.set(lc.x, 3.4, lc.z);
          pole.castShadow = true;
          parkingGroup.add(pole);

          const armDir = lc.z < 0 ? 1 : -1;
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 1.8), poleMat);
          arm.position.set(lc.x, 6.7, lc.z + armDir * 0.85);
          parkingGroup.add(arm);

          const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff7ed });
          const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.42), bulbMat);
          bulb.position.set(lc.x, 6.6, lc.z + armDir * 1.55);
          parkingGroup.add(bulb);
          lampBulbs.push(bulbMat);

          const pt = new THREE.PointLight(0xffedd5, 0.8, 22, 1.6);
          pt.position.set(lc.x, 6.2, lc.z + armDir * 1.6);
          parkingGroup.add(pt);
          lampLights.push(pt);
        });

        // Entry Booth + P Sign
        const booth = new THREE.Mesh(
          new THREE.BoxGeometry(2.6, 2.7, 2.2),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.2 })
        );
        booth.position.set(-18.2, 1.35, 6.5);
        booth.castShadow = true;
        parkingGroup.add(booth);

        const boothGlass = new THREE.Mesh(
          new THREE.BoxGeometry(2.7, 1.0, 1.7),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.7, transparent: true, opacity: 0.75 })
        );
        boothGlass.position.set(-18.2, 1.85, 6.5);
        parkingGroup.add(boothGlass);

        const signBoard = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 1.5, 0.12),
          new THREE.MeshBasicMaterial({ map: pSignTex })
        );
        signBoard.position.set(-18.2, 3.8, 6.5);
        signBoard.rotation.y = Math.PI / 2;
        parkingGroup.add(signBoard);

        staticObstacles.push({ x: -18.2, z: 6.5, hw: 1.4, hl: 1.2, yaw: 0 });

        // Stylized City Skyline Silhouettes in Distance
        const bldgMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 });
        const winMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
        const skylineRing = [
          { x: -34, z: -28, w: 8, h: 24, d: 8 },
          { x: -18, z: -34, w: 10, h: 32, d: 9 },
          { x: 0, z: -36, w: 12, h: 28, d: 10 },
          { x: 18, z: -32, w: 9, h: 38, d: 9 },
          { x: 34, z: -26, w: 10, h: 22, d: 8 },
          { x: 36, z: 4, w: 9, h: 26, d: 12 },
          { x: -36, z: 2, w: 9, h: 20, d: 11 },
          { x: -24, z: 34, w: 11, h: 24, d: 9 },
          { x: 12, z: 36, w: 12, h: 30, d: 9 },
        ];
        skylineRing.forEach(b => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), bldgMat);
          m.position.set(b.x, b.h / 2 - 0.1, b.z);
          parkingGroup.add(m);
          // Subtle glowing window band
          const band = new THREE.Mesh(new THREE.BoxGeometry(b.w + 0.1, 0.45, b.d + 0.1), winMat);
          band.position.set(b.x, b.h - 2.2, b.z);
          parkingGroup.add(band);
        });
      }


      function createCarMesh({ color = 0xe11d48, type = 'sports', isPlayer = false }) {
        const group = new THREE.Group();

        const bodyMat = new THREE.MeshStandardMaterial({
          color,
          metalness: 0.62,
          roughness: 0.24
        });
        const darkTrimMat = new THREE.MeshStandardMaterial({
          color: 0x111827,
          metalness: 0.3,
          roughness: 0.7
        });
        const glassMat = new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          metalness: 0.9,
          roughness: 0.1,
          transparent: true,
          opacity: 0.85
        });
        const chromeMat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          metalness: 0.95,
          roughness: 0.15
        });

        const isSUV = type === 'suv';
        const isHatch = type === 'hatch';
        const length = isHatch ? 3.85 : isSUV ? 4.45 : 4.35;
        const width = isSUV ? 2.0 : 1.92;
        const bodyH = isSUV ? 0.72 : 0.56;
        const cabinH = isSUV ? 0.72 : 0.52;
        const cabinL = isSUV ? 2.45 : isHatch ? 2.1 : 1.95;

        // Lower chassis
        const lower = new THREE.Mesh(new THREE.BoxGeometry(width, bodyH, length), bodyMat);
        lower.position.y = 0.36 + bodyH / 2;
        lower.castShadow = true;
        lower.receiveShadow = true;
        group.add(lower);

        // Front & Rear bumpers
        const bumperGeo = new THREE.BoxGeometry(width + 0.04, 0.24, 0.26);
        const frontBumper = new THREE.Mesh(bumperGeo, darkTrimMat);
        frontBumper.position.set(0, 0.38, -length / 2 + 0.08);
        group.add(frontBumper);
        const rearBumper = new THREE.Mesh(bumperGeo, darkTrimMat);
        rearBumper.position.set(0, 0.38, length / 2 - 0.08);
        group.add(rearBumper);

        // Cabin greenhouse
        const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, cabinH, cabinL), bodyMat);
        cabin.position.set(0, 0.36 + bodyH + cabinH / 2 - 0.04, isSUV ? 0.15 : 0.22);
        cabin.castShadow = true;
        group.add(cabin);

        // Windshield + Rear glass + Side windows
        const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.78, cabinH * 0.85), glassMat);
        frontGlass.position.set(0, 0.36 + bodyH + cabinH / 2 - 0.02, cabin.position.z - cabinL / 2 - 0.01);
        frontGlass.rotation.y = Math.PI;
        frontGlass.rotation.x = 0.22;
        group.add(frontGlass);

        const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.78, cabinH * 0.82), glassMat);
        rearGlass.position.set(0, 0.36 + bodyH + cabinH / 2 - 0.02, cabin.position.z + cabinL / 2 + 0.01);
        rearGlass.rotation.x = -0.2;
        group.add(rearGlass);

        const sideWinGeo = new THREE.BoxGeometry(width * 0.855, cabinH * 0.65, cabinL * 0.82);
        const sideWin = new THREE.Mesh(sideWinGeo, glassMat);
        sideWin.position.set(0, cabin.position.y + 0.02, cabin.position.z);
        group.add(sideWin);

        // Side mirrors
        [-1, 1].forEach(side => {
          const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.16), bodyMat);
          mirror.position.set(side * (width / 2 + 0.08), 0.36 + bodyH + 0.06, -0.55);
          group.add(mirror);
        });

        // Sports rear spoiler for player
        if (isPlayer) {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 0.06, 0.28), darkTrimMat);
          wing.position.set(0, 0.36 + bodyH + 0.22, length / 2 - 0.25);
          wing.castShadow = true;
          group.add(wing);
          [-0.58, 0.58].forEach(sx => {
            const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.18), darkTrimMat);
            strut.position.set(sx, 0.36 + bodyH + 0.11, length / 2 - 0.25);
            group.add(strut);
          });
        }

        // Front Grille
        const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.48, 0.22, 0.06), darkTrimMat);
        grille.position.set(0, 0.56, -length / 2 - 0.01);
        group.add(grille);

        // Headlights
        const headMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
        [-0.66, 0.66].forEach(hx => {
          const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.06), headMat);
          hl.position.set(hx, 0.68, -length / 2 - 0.01);
          group.add(hl);
        });

        // Taillights & Reverse lights
        const tailMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });
        const revMat = new THREE.MeshBasicMaterial({ color: 0x334155 });
        [-0.66, 0.66].forEach(tx => {
          const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.06), tailMat);
          tl.position.set(tx, 0.68, length / 2 + 0.01);
          group.add(tl);
        });
        [-0.36, 0.36].forEach(rx => {
          const rl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.06), revMat);
          rl.position.set(rx, 0.68, length / 2 + 0.01);
          group.add(rl);
        });

        // Wheels (4 wheels, front pair inside pivot groups for steering)
        const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
        const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 20);
        wheelGeo.rotateZ(Math.PI / 2);
        const rimGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.27, 12);
        rimGeo.rotateZ(Math.PI / 2);

        const wheelZFront = -length * 0.31;
        const wheelZRear = length * 0.31;
        const wheelX = width / 2 - 0.05;

        const frontPivots = [];
        const wheelMeshes = [];

        [
          { x: -wheelX, z: wheelZFront, front: true },
          { x: wheelX, z: wheelZFront, front: true },
          { x: -wheelX, z: wheelZRear, front: false },
          { x: wheelX, z: wheelZRear, front: false }
        ].forEach(wp => {
          const pivot = new THREE.Group();
          pivot.position.set(wp.x, 0.35, wp.z);
          const tire = new THREE.Mesh(wheelGeo, tireMat);
          tire.castShadow = true;
          const rim = new THREE.Mesh(rimGeo, chromeMat);
          tire.add(rim);
          pivot.add(tire);
          group.add(pivot);
          wheelMeshes.push(tire);
          if (wp.front) frontPivots.push(pivot);
        });

        // Player Headlight Ground Beams
        let headSpot = null;
        if (isPlayer) {
          headSpot = new THREE.SpotLight(0xfffbeb, 1.4, 24, Math.PI / 4.2, 0.55, 1.3);
          headSpot.position.set(0, 0.85, -length / 2 + 0.2);
          const targetObj = new THREE.Object3D();
          targetObj.position.set(0, 0, -length / 2 - 12);
          group.add(targetObj);
          headSpot.target = targetObj;
          group.add(headSpot);
        }

        return {
          group,
          bodyMat,
          tailMat,
          revMat,
          headSpot,
          frontPivots,
          wheelMeshes,
          hw: width / 2,
          hl: length / 2
        };
      }


      function createTrafficCone(x, z) {
        const g = new THREE.Group();
        const base = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.06, 0.46),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 })
        );
        base.position.y = 0.03;
        g.add(base);

        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(0.18, 0.62, 12),
          new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.45 })
        );
        cone.position.y = 0.36;
        cone.castShadow = true;
        g.add(cone);

        const stripe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.085, 0.125, 0.14, 12),
          new THREE.MeshBasicMaterial({ color: 0xf8fafc })
        );
        stripe.position.y = 0.4;
        g.add(stripe);

        g.position.set(x, 0, z);
        return g;
      }



    buildEnvironment();

    if (opts.includeParkedCars) {
      const defaultCars = [
        { x: -3.6, z: -6, yaw: 0, color: 0x3b82f6, type: 'sedan' },
        { x: 3.6,  z: -6, yaw: 0, color: 0x94a3b8, type: 'suv' },
        { x: 7.2,  z: -6, yaw: 0, color: 0x10b981, type: 'sedan' },
        { x: -7.2, z: -6, yaw: 0, color: 0xf59e0b, type: 'hatch' },
        { x: -10.8, z: -6, yaw: 0, color: 0x6366f1, type: 'suv' },
        { x: 10.8, z: -6, yaw: 0, color: 0xef4444, type: 'sedan' }
      ];
      defaultCars.forEach((pc) => {
        const c = createCarMesh({ color: pc.color, type: pc.type, isPlayer: false });
        c.group.position.set(pc.x, 0, pc.z);
        c.group.rotation.y = pc.yaw;
        parkingGroup.add(c.group);
      });
    }

    if (opts.includeCones) {
      [{ x: -6, z: 4 }, { x: -6, z: 1 }].forEach((cn) => {
        parkingGroup.add(createTrafficCone(cn.x, cn.z));
      });
    }

    function setTimeOfDay(mode) {
      const m = (mode || 'sunset').toLowerCase();
      if (m === 'night') {
        scene.background = new THREE.Color(0x060913);
        scene.fog = new THREE.FogExp2(0x060913, 0.018);
        sunLight.color.setHex(0x60a5fa);
        sunLight.intensity = 0.45;
        sunLight.position.set(-18, 32, -16);
        hemiLight.color.setHex(0x334155);
        hemiLight.groundColor.setHex(0x090d16);
        hemiLight.intensity = 0.55;
        lampLights.forEach((l) => { l.intensity = 1.65; });
        lampBulbs.forEach((b) => { b.color.setHex(0xffffff); });
      } else if (m === 'day') {
        scene.background = new THREE.Color(0x7dd3fc);
        scene.fog = new THREE.FogExp2(0xbae6fd, 0.008);
        sunLight.color.setHex(0xfffbeb);
        sunLight.intensity = 1.75;
        sunLight.position.set(24, 42, 18);
        hemiLight.color.setHex(0xe0f2fe);
        hemiLight.groundColor.setHex(0x334155);
        hemiLight.intensity = 0.95;
        lampLights.forEach((l) => { l.intensity = 0.0; });
        lampBulbs.forEach((b) => { b.color.setHex(0x94a3b8); });
      } else {
        scene.background = new THREE.Color(0x1e1b2e);
        scene.fog = new THREE.FogExp2(0x1e1b2e, 0.014);
        sunLight.color.setHex(0xffa95e);
        sunLight.intensity = 1.85;
        sunLight.position.set(28, 22, 22);
        hemiLight.color.setHex(0xffd2a1);
        hemiLight.groundColor.setHex(0x1e293b);
        hemiLight.intensity = 0.72;
        lampLights.forEach((l) => { l.intensity = 0.85; });
        lampBulbs.forEach((b) => { b.color.setHex(0xfff3c4); });
      }
    }

    setTimeOfDay(opts.timeOfDay);

    return {
      root: parkingGroup,
      setTimeOfDay,
      createCarMesh,
      createTrafficCone,
      update: function () {},
      groundY: 0,
      landmarks: {
        centerLane: { x: 0, y: 0, z: 2 },
        vipBay:     { x: 0, y: 0, z: -6 },
        entryBooth: { x: -16, y: 0, z: 6.5 },
        southLane:  { x: 0, y: 0, z: 10 }
      }
    };
  }

  global.createApexParking = createApexParking;
})(typeof window !== 'undefined' ? window : globalThis);
