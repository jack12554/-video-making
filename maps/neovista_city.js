/**
 * NeoVista 3D City & Village Map Module (Three.js r128+)
 * Extracted from: NeoVista 3D — Ultra Aerial City & Village Explorer
 *
 * Usage:
 *   const city = createNeoVistaCity(scene, { timeOfDay: 'day', clearRoadZ: [-10] });
 *   // Inside your requestAnimationFrame loop:
 *   city.update(dt, elapsedTime);
 *   // Switch lighting anytime:
 *   city.setTimeOfDay('sunset'); // 'day' | 'sunset' | 'night'
 */
(function (global) {
  'use strict';

  function createNeoVistaCity(scene, options) {
    if (typeof THREE === 'undefined') {
      throw new Error('createNeoVistaCity requires Three.js (THREE) to be loaded first.');
    }
    const opts = Object.assign({
      timeOfDay: 'day',
      clearRoadZ: [],
      maxAniso: 4
    }, options || {});

    const maxAniso = opts.maxAniso;
    const clearRoadZ = Array.isArray(opts.clearRoadZ) ? opts.clearRoadZ : [];
    const cityGroup = new THREE.Group();
    cityGroup.name = 'NeoVistaCity';
    scene.add(cityGroup);

      // ============================================================
      // 2. HIGH-RESOLUTION PROCEDURAL PBR & CANVAS TEXTURES
      // ============================================================
      function createBuildingTexture(style, seed) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 1024;
        const ctx = canvas.getContext('2d');

        const palettes = {
          glassBlue:   { wall: '#16253c', mullion: '#0c1524', litA: '#7dd3fc', litB: '#fef08a', dark: '#0a1628', lobby: '#fbbf24' },
          glassTeal:   { wall: '#122b33', mullion: '#09181d', litA: '#5eead4', litB: '#fde68a', dark: '#081b21', lobby: '#38bdf8' },
          concrete:    { wall: '#4d5b6e', mullion: '#2c3645', litA: '#fde68a', litB: '#fed7aa', dark: '#1e293b', lobby: '#fdba74' },
          warmStone:   { wall: '#85705e', mullion: '#544538', litA: '#fef3c7', litB: '#fdba74', dark: '#29221d', lobby: '#fde68a' },
          modernWhite: { wall: '#d5dde7', mullion: '#8e9eb2', litA: '#bae6fd', litB: '#fef9c3', dark: '#2d3b4e', lobby: '#7dd3fc' },
          brick:       { wall: '#824136', mullion: '#51251e', litA: '#fde68a', litB: '#fbbf24', dark: '#281613', lobby: '#fcd34d' }
        };
        const p = palettes[style] || palettes.glassBlue;

        // Vertical architectural gradient
        const grad = ctx.createLinearGradient(0, 0, 0, 1024);
        grad.addColorStop(0, p.wall);
        grad.addColorStop(1, p.mullion);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 1024);

        let s = seed * 9301 + 49297;
        const rand = () => {
          s = (s * 9301 + 49297) % 233280;
          return s / 233280;
        };

        const isGlass = style.startsWith('glass');
        const cols = isGlass ? 10 : 8;
        const rows = isGlass ? 26 : 18;
        const padX = isGlass ? 5 : 9;
        const padY = isGlass ? 6 : 10;
        const cellW = 512 / cols;
        const cellH = 960 / rows;

        // Floor slabs & vertical mullions
        ctx.fillStyle = p.mullion;
        for (let r = 0; r <= rows; r++) {
          ctx.fillRect(0, r * cellH, 512, isGlass ? 4 : 6);
        }
        for (let c = 0; c <= cols; c++) {
          ctx.fillRect(c * cellW - 2, 0, 4, 960);
        }

        // Windows with interior blinds & diagonal glass sheen
        for (let r = 0; r < rows; r++) {
          const floorBias = rand();
          for (let c = 0; c < cols; c++) {
            const x = c * cellW + padX;
            const y = r * cellH + padY;
            const w = cellW - padX * 2;
            const h = cellH - padY * 1.6;

            const roll = rand();
            if (roll < 0.34 + floorBias * 0.28) {
              ctx.fillStyle = rand() > 0.42 ? p.litB : p.litA;
              ctx.fillRect(x, y, w, h);
              // Interior horizontal blind hint
              ctx.fillStyle = 'rgba(0,0,0,0.14)';
              ctx.fillRect(x, y, w, h * 0.32);
            } else {
              ctx.fillStyle = p.dark;
              ctx.fillRect(x, y, w, h);
            }

            if (isGlass) {
              ctx.fillStyle = 'rgba(255,255,255,0.14)';
              ctx.beginPath();
              ctx.moveTo(x, y);
              ctx.lineTo(x + w * 0.55, y);
              ctx.lineTo(x + w * 0.2, y + h);
              ctx.lineTo(x, y + h);
              ctx.closePath();
              ctx.fill();
            } else if (r % 2 === 0) {
              // Subtle balcony sill shadow
              ctx.fillStyle = 'rgba(15,23,42,0.45)';
              ctx.fillRect(x - 2, y + h - 3, w + 4, 5);
            }
          }
        }

        // Ground-floor glowing storefront / lobby arcade
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 960, 512, 64);
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = p.lobby;
          ctx.fillRect(c * 128 + 14, 972, 100, 46);
          ctx.fillStyle = 'rgba(255,255,255,0.28)';
          ctx.fillRect(c * 128 + 14, 972, 34, 46);
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = maxAniso;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      function createEmissiveWindowTexture(seed) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 1024;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, 512, 1024);

        let s = seed * 7127 + 1337;
        const rand = () => {
          s = (s * 9301 + 49297) % 233280;
          return s / 233280;
        };

        const cols = 10;
        const rows = 26;
        const cellW = 512 / cols;
        const cellH = 960 / rows;

        for (let r = 0; r < rows; r++) {
          const rowChance = rand() * 0.68;
          for (let c = 0; c < cols; c++) {
            if (rand() < rowChance) {
              const warm = rand() > 0.30;
              ctx.fillStyle = warm ? '#ffd17a' : '#7dd3fc';
              ctx.fillRect(c * cellW + 7, r * cellH + 7, cellW - 14, cellH - 14);
            }
          }
        }
        // Lobby glow
        for (let c = 0; c < 4; c++) {
          ctx.fillStyle = '#fde68a';
          ctx.fillRect(c * 128 + 16, 974, 96, 42);
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = maxAniso;
        return tex;
      }

      function createRoadTexture(isVertical) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#232832';
        ctx.fillRect(0, 0, 512, 512);

        // Tire wear tracks + fine asphalt grain
        ctx.fillStyle = 'rgba(15, 20, 28, 0.25)';
        if (isVertical) {
          ctx.fillRect(105, 0, 52, 512);
          ctx.fillRect(355, 0, 52, 512);
        } else {
          ctx.fillRect(0, 105, 512, 52);
          ctx.fillRect(0, 355, 512, 52);
        }
        for (let i = 0; i < 1600; i++) {
          const v = 30 + Math.floor(Math.random() * 24);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
          ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
        }

        if (isVertical) {
          ctx.fillStyle = 'rgba(241, 245, 249, 0.78)';
          ctx.fillRect(24, 0, 7, 512);
          ctx.fillRect(481, 0, 7, 512);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(247, 0, 6, 512);
          ctx.fillRect(260, 0, 6, 512);
          ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
          for (let y = 16; y < 512; y += 84) {
            ctx.fillRect(136, y, 6, 42);
            ctx.fillRect(370, y, 6, 42);
          }
        } else {
          ctx.fillStyle = 'rgba(241, 245, 249, 0.78)';
          ctx.fillRect(0, 24, 512, 7);
          ctx.fillRect(0, 481, 512, 7);
          ctx.fillStyle = '#facc15';
          ctx.fillRect(0, 247, 512, 6);
          ctx.fillRect(0, 260, 512, 6);
          ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
          for (let x = 16; x < 512; x += 84) {
            ctx.fillRect(x, 136, 42, 6);
            ctx.fillRect(x, 370, 42, 6);
          }
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = maxAniso;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      function createGrassTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#3b8249';
        ctx.fillRect(0, 0, 512, 512);
        const shades = ['#2f6f3e', '#459352', '#4ea058', '#347843', '#56a65d'];
        for (let i = 0; i < 3200; i++) {
          ctx.fillStyle = shades[i % shades.length];
          ctx.globalAlpha = 0.25 + (i % 5) * 0.08;
          ctx.fillRect(Math.random() * 512, Math.random() * 512, 6 + Math.random() * 14, 6 + Math.random() * 14);
        }
        ctx.globalAlpha = 1;
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(6, 6);
        tex.anisotropy = maxAniso;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      function createCropTexture(baseCol, stripeCol) {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = baseCol;
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = stripeCol;
        for (let y = 0; y < 256; y += 16) {
          ctx.fillRect(0, y, 256, 7);
        }
        for (let i = 0; i < 400; i++) {
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(3, 3);
        tex.anisotropy = maxAniso;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      function createDirtRoadTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#a88d68';
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 1200; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#917653' : '#bfa57f';
          ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = maxAniso;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      function createGlowSpriteTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 128;
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
        g.addColorStop(0, 'rgba(255, 240, 180, 0.95)');
        g.addColorStop(0.35, 'rgba(255, 210, 110, 0.42)');
        g.addColorStop(1, 'rgba(255, 190, 80, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 128, 128);
        return new THREE.CanvasTexture(canvas);
      }

      function createBillboardTexture(title, subtitle, bg1, bg2, accent) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        const grad = ctx.createLinearGradient(0, 0, 512, 256);
        grad.addColorStop(0, bg1);
        grad.addColorStop(1, bg2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 256);

        ctx.strokeStyle = accent;
        ctx.lineWidth = 10;
        ctx.strokeRect(12, 12, 488, 232);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 54px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, 256, 122);

        ctx.fillStyle = accent;
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText(subtitle, 256, 178);

        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      function createHelipadTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(128, 128, 96, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 126px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('H', 128, 134);
        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
      }

      const grassTex = createGrassTexture();
      const dirtRoadTex = createDirtRoadTexture();
      const wheatTex = createCropTexture('#d9a441', '#b88328');
      const vegCropTex = createCropTexture('#3b8c42', '#26632c');
      const soilCropTex = createCropTexture('#6b4c35', '#523724');
      const glowTex = createGlowSpriteTexture();

      // ============================================================
      // 3. LIGHTING, SKY & ATMOSPHERE
      // ============================================================
      const hemiLight = new THREE.HemisphereLight(0xffd7b5, 0x263449, 0.78);
      cityGroup.add(hemiLight);

      const sunLight = new THREE.DirectionalLight(0xffb870, 1.62);
      sunLight.position.set(130, 115, 95);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 2048;
      sunLight.shadow.mapSize.height = 2048;
      sunLight.shadow.camera.near = 20;
      sunLight.shadow.camera.far = 580;
      const dShadow = 245;
      sunLight.shadow.camera.left = -dShadow;
      sunLight.shadow.camera.right = dShadow;
      sunLight.shadow.camera.top = dShadow;
      sunLight.shadow.camera.bottom = -dShadow;
      sunLight.shadow.bias = -0.00045;
      cityGroup.add(sunLight);

      const fillLight = new THREE.DirectionalLight(0x60a5fa, 0.38);
      fillLight.position.set(-140, 75, -100);
      cityGroup.add(fillLight);

      // Sky Dome
      const skyGeo = new THREE.SphereGeometry(680, 32, 20);
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          topColor: { value: new THREE.Color(0x1b2b52) },
          midColor: { value: new THREE.Color(0xd96b43) },
          bottomColor: { value: new THREE.Color(0xfbbf6b) }
        },
        vertexShader: `
          varying vec3 vWorldPosition;
          void main() {
            vec4 worldPosition = modelMatrix * vec4(position, 1.0);
            vWorldPosition = worldPosition.xyz;
            gl_Position = projectionMatrix * viewMatrix * worldPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 topColor;
          uniform vec3 midColor;
          uniform vec3 bottomColor;
          varying vec3 vWorldPosition;
          void main() {
            float h = normalize(vWorldPosition).y;
            vec3 col = h > 0.12
              ? mix(midColor, topColor, clamp((h - 0.12) / 0.55, 0.0, 1.0))
              : mix(bottomColor, midColor, clamp((h + 0.05) / 0.17, 0.0, 1.0));
            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
      const skyDome = new THREE.Mesh(skyGeo, skyMat);
      cityGroup.add(skyDome);

      // Night Stars
      const starGeo = new THREE.BufferGeometry();
      const starCount = 850;
      const starPos = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.random() * Math.PI * 0.42;
        const r = 600;
        starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = r * Math.cos(phi) + 20;
        starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      }
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2.0, transparent: true, opacity: 0.25 });
      const stars = new THREE.Points(starGeo, starMat);
      cityGroup.add(stars);

      const sunDisc = new THREE.Mesh(
        new THREE.SphereGeometry(14, 20, 20),
        new THREE.MeshBasicMaterial({ color: 0xffd28a })
      );
      sunDisc.position.set(280, 125, 190);
      cityGroup.add(sunDisc);

      scene.fog = new THREE.FogExp2(0x4b3648, 0.00145);

      // ============================================================
      // 4. TERRAIN, WATER, ISLANDS & DISTANT SCENIC HILLS
      // ============================================================
      const waterGeo = new THREE.PlaneGeometry(1250, 1250, 56, 56);
      waterGeo.rotateX(-Math.PI / 2);
      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x0e4a6f,
        roughness: 0.14,
        metalness: 0.76,
        flatShading: true
      });
      const waterMesh = new THREE.Mesh(waterGeo, waterMat);
      waterMesh.position.y = -1.6;
      waterMesh.receiveShadow = true;
      cityGroup.add(waterMesh);
      const waterBaseY = Float32Array.from(waterGeo.attributes.position.array);

      // Main City Island Platform (Center)
      const mainLandMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9, metalness: 0.06 });
      const mainLand = new THREE.Mesh(new THREE.BoxGeometry(204, 3.2, 204), mainLandMat);
      mainLand.position.set(-14, -1.6, -10);
      mainLand.receiveShadow = true;
      cityGroup.add(mainLand);

      const seawallMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.8 });
      const seawall = new THREE.Mesh(new THREE.BoxGeometry(207, 2.2, 207), seawallMat);
      seawall.position.set(-14, -2.0, -10);
      seawall.receiveShadow = true;
      cityGroup.add(seawall);

      // East Harbor Island (Marina & Ferris Wheel)
      const eastIsland = new THREE.Mesh(new THREE.BoxGeometry(74, 3.2, 170), mainLandMat);
      eastIsland.position.set(158, -1.6, -8);
      eastIsland.receiveShadow = true;
      cityGroup.add(eastIsland);

      const eastSeawall = new THREE.Mesh(new THREE.BoxGeometry(77, 2.2, 173), seawallMat);
      eastSeawall.position.set(158, -2.0, -8);
      cityGroup.add(eastSeawall);

      const promMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
      const eastPromenade = new THREE.Mesh(new THREE.BoxGeometry(8, 0.25, 198), promMat);
      eastPromenade.position.set(85, 0.12, -10);
      eastPromenade.receiveShadow = true;
      cityGroup.add(eastPromenade);

      // West Countryside & Village Peninsula (Lush Green Meadow + Sandy Riverbank)
      const villageLandMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0.02 });
      const villageIsland = new THREE.Mesh(new THREE.BoxGeometry(118, 3.2, 204), villageLandMat);
      villageIsland.position.set(-196, -1.6, -10);
      villageIsland.receiveShadow = true;
      cityGroup.add(villageIsland);

      // Sandy riverbank shore around Village Island
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xd6b888, roughness: 0.95 });
      const villageShore = new THREE.Mesh(new THREE.BoxGeometry(123, 1.9, 209), sandMat);
      villageShore.position.set(-196, -2.15, -10);
      villageShore.receiveShadow = true;
      cityGroup.add(villageShore);

      // Rolling Green Hills & Scenic Mountain Backdrop behind the Village (Far West/North-West)
      const hillMat1 = new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.95, flatShading: true });
      const hillMat2 = new THREE.MeshStandardMaterial({ color: 0x3b7a57, roughness: 0.95, flatShading: true });
      const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8, flatShading: true });

      const scenicHills = [
        { x: -242, z: -78, r: 28, h: 32, snow: false },
        { x: -248, z: -32, r: 34, h: 46, snow: true },
        { x: -246, z: 22,  r: 30, h: 38, snow: false },
        { x: -238, z: 72,  r: 26, h: 28, snow: false },
        { x: -215, z: -96, r: 24, h: 24, snow: false }
      ];
      scenicHills.forEach((hl, idx) => {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry(hl.r, hl.h, 8),
          idx % 2 === 0 ? hillMat1 : hillMat2
        );
        cone.position.set(hl.x, hl.h / 2 - 1.2, hl.z);
        cone.rotation.y = idx * 0.7;
        cone.castShadow = true;
        cone.receiveShadow = true;
        cityGroup.add(cone);

        if (hl.snow) {
          const cap = new THREE.Mesh(new THREE.ConeGeometry(hl.r * 0.34, hl.h * 0.34, 8), snowCapMat);
          cap.position.set(hl.x, hl.h - hl.h * 0.17 - 1.15, hl.z);
          cap.rotation.y = idx * 0.7;
          cityGroup.add(cap);
        }
      });

      // ============================================================
      // 5. ROAD GRID, INTERSECTIONS & TRAFFIC LIGHTS
      // ============================================================
      const roadTexV = createRoadTexture(true);
      const roadTexH = createRoadTexture(false);

      const roadXs = [-90, -52, -14, 24, 62];
      const roadZs = [-86, -48, -10, 28, 66];
      const roadW = 10;

      const roadGroup = new THREE.Group();
      cityGroup.add(roadGroup);

      roadZs.forEach((z) => {
        const tex = roadTexH.clone();
        tex.needsUpdate = true;
        tex.repeat.set(18, 1);
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(188, roadW),
          new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(-14, 0.06, z);
        mesh.receiveShadow = true;
        roadGroup.add(mesh);
      });

      roadXs.forEach((x) => {
        const tex = roadTexV.clone();
        tex.needsUpdate = true;
        tex.repeat.set(1, 18);
        const mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(roadW, 188),
          new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })
        );
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(x, 0.07, -10);
        mesh.receiveShadow = true;
        roadGroup.add(mesh);
      });

      const interMat = new THREE.MeshStandardMaterial({ color: 0x232832, roughness: 0.88 });
      const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
      const trafficLights = [];

      roadXs.forEach((x, xi) => {
        roadZs.forEach((z, zi) => {
          const sq = new THREE.Mesh(new THREE.PlaneGeometry(roadW + 0.4, roadW + 0.4), interMat);
          sq.rotation.x = -Math.PI / 2;
          sq.position.set(x, 0.085, z);
          sq.receiveShadow = true;
          roadGroup.add(sq);

          for (let s = -3.2; s <= 3.2; s += 1.6) {
            const bar1 = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 2.2), stripeMat);
            bar1.rotation.x = -Math.PI / 2;
            bar1.position.set(x + s, 0.092, z + roadW * 0.5 + 1.2);
            roadGroup.add(bar1);

            const bar2 = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.7), stripeMat);
            bar2.rotation.x = -Math.PI / 2;
            bar2.position.set(x + roadW * 0.5 + 1.2, 0.092, z + s);
            roadGroup.add(bar2);
          }

          if (xi > 0 && xi < roadXs.length - 1 && zi > 0 && zi < roadZs.length - 1) {
            const poleGroup = new THREE.Group();
            poleGroup.position.set(x + 5.8, 0, z + 5.8);
            const pole = new THREE.Mesh(
              new THREE.CylinderGeometry(0.14, 0.18, 5.2, 6),
              new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.3 })
            );
            pole.position.y = 2.6;
            poleGroup.add(pole);

            const box = new THREE.Mesh(
              new THREE.BoxGeometry(0.65, 1.5, 0.65),
              new THREE.MeshStandardMaterial({ color: 0x0f172a })
            );
            box.position.y = 4.9;
            poleGroup.add(box);

            const bulbMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), bulbMat);
            bulb.position.set(0, 4.9, 0.36);
            poleGroup.add(bulb);

            cityGroup.add(poleGroup);
            trafficLights.push({ mat: bulbMat, offset: (xi + zi) % 2 });
          }
        });
      });

      // ============================================================
      // 6. BRIDGES: CABLE-STAYED BRIDGE (EAST) & STONE ARCH BRIDGE (VILLAGE WEST)
      // ============================================================
      const bridgeGroup = new THREE.Group();
      cityGroup.add(bridgeGroup);
      const bridgeZ = -10;

      // --- East Cable-Stayed Bridge ---
      const bridgeRoadTex = roadTexH.clone();
      bridgeRoadTex.needsUpdate = true;
      bridgeRoadTex.repeat.set(9, 1);
      const bridgeDeck = new THREE.Mesh(
        new THREE.BoxGeometry(74, 1.4, 11.5),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 })
      );
      bridgeDeck.position.set(108, 2.2, bridgeZ);
      bridgeDeck.castShadow = true;
      bridgeDeck.receiveShadow = true;
      bridgeGroup.add(bridgeDeck);

      const bridgeSurface = new THREE.Mesh(
        new THREE.PlaneGeometry(74, 10),
        new THREE.MeshStandardMaterial({ map: bridgeRoadTex, roughness: 0.85 })
      );
      bridgeSurface.rotation.x = -Math.PI / 2;
      bridgeSurface.position.set(108, 2.95, bridgeZ);
      bridgeGroup.add(bridgeSurface);

      const rampGeo = new THREE.BoxGeometry(16, 1.2, 11.2);
      const rampMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
      const rampL = new THREE.Mesh(rampGeo, rampMat);
      rampL.position.set(65, 1.0, bridgeZ);
      rampL.rotation.z = 0.14;
      bridgeGroup.add(rampL);

      const rampR = new THREE.Mesh(rampGeo, rampMat);
      rampR.position.set(151, 1.0, bridgeZ);
      rampR.rotation.z = -0.14;
      bridgeGroup.add(rampR);

      const pylonMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.3 });
      const cableMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

      [90, 126].forEach((px) => {
        [-5.2, 5.2].forEach((pz) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(1.8, 36, 1.8), pylonMat);
          leg.position.set(px, 16, bridgeZ + pz);
          leg.castShadow = true;
          bridgeGroup.add(leg);
        });
        const cross1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 12), pylonMat);
        cross1.position.set(px, 24, bridgeZ);
        bridgeGroup.add(cross1);
        const cross2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 11), pylonMat);
        cross2.position.set(px, 32, bridgeZ);
        bridgeGroup.add(cross2);

        [-5.0, 5.0].forEach((pz) => {
          for (let k = 1; k <= 5; k++) {
            [-1, 1].forEach((dir) => {
              const start = new THREE.Vector3(px, 32 - k * 1.4, bridgeZ + pz);
              const end = new THREE.Vector3(px + dir * (k * 4.2), 2.9, bridgeZ + pz);
              const dist = start.distanceTo(end);
              const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, dist, 5), cableMat);
              cable.position.copy(start).add(end).multiplyScalar(0.5);
              cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(start).normalize());
              bridgeGroup.add(cable);
            });
          }
        });
      });

      // --- West Stone Arch Bridge connecting City to Village ---
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88 });
      const vBridgeX = -126.5;
      const vBridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(27, 1.3, 9.2), stoneMat);
      vBridgeDeck.position.set(vBridgeX, 1.1, bridgeZ);
      vBridgeDeck.castShadow = true;
      vBridgeDeck.receiveShadow = true;
      bridgeGroup.add(vBridgeDeck);

      const vBridgeRoad = new THREE.Mesh(
        new THREE.PlaneGeometry(27, 7.6),
        new THREE.MeshStandardMaterial({ map: dirtRoadTex, roughness: 0.92 })
      );
      vBridgeRoad.rotation.x = -Math.PI / 2;
      vBridgeRoad.position.set(vBridgeX, 1.78, bridgeZ);
      bridgeGroup.add(vBridgeRoad);

      // Stone side parapets & support piers
      [-4.2, 4.2].forEach((pz) => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(27, 1.1, 0.65), stoneMat);
        wall.position.set(vBridgeX, 2.2, bridgeZ + pz);
        wall.castShadow = true;
        bridgeGroup.add(wall);
      });
      [-133, -126.5, -120].forEach((px) => {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.5, 8.8), stoneMat);
        pier.position.set(px, -1.2, bridgeZ);
        bridgeGroup.add(pier);
      });

      // ============================================================
      // 7. CITY DISTRICTS & ULTRA PROCEDURAL ARCHITECTURE
      // ============================================================
      const buildingStyles = ['glassBlue', 'glassTeal', 'concrete', 'warmStone', 'modernWhite', 'brick'];
      const buildingTextures = buildingStyles.map((st, idx) => createBuildingTexture(st, idx + 11));
      const emissiveTextures = [1, 2, 3, 4].map((s) => createEmissiveWindowTexture(s * 17));
      const helipadTex = createHelipadTexture();

      const cityMaterials = [];
      const beaconLights = [];
      const neonMaterials = [];
      const glowSprites = [];

      function getBuildingMat(styleIdx, emIdx, nightBoost) {
        const mat = new THREE.MeshStandardMaterial({
          map: buildingTextures[styleIdx % buildingTextures.length],
          emissive: new THREE.Color(0xffffff),
          emissiveMap: emissiveTextures[emIdx % emissiveTextures.length],
          emissiveIntensity: nightBoost || 0.5,
          roughness: styleIdx < 2 ? 0.18 : 0.68,
          metalness: styleIdx < 2 ? 0.72 : 0.14
        });
        cityMaterials.push(mat);
        return mat;
      }

      let citySeed = 4219;
      function cRand() {
        citySeed = (citySeed * 16807) % 2147483647;
        return (citySeed - 1) / 2147483646;
      }

      function addSidewalkBlock(cx, cz, w, d, color) {
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(w, 0.28, d),
          new THREE.MeshStandardMaterial({ color: color || 0x64748b, roughness: 0.88 })
        );
        pad.position.set(cx, 0.14, cz);
        pad.receiveShadow = true;
        cityGroup.add(pad);
      }

      // Reusable High-Detail Multi-Layered Tree Builder
      const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 2.0, 7);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.95 });
      const foliageGeo1 = new THREE.DodecahedronGeometry(1.45, 1);
      const foliageGeo2 = new THREE.ConeGeometry(1.45, 3.2, 8);
      const foliageMats = [
        new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.88 }),
        new THREE.MeshStandardMaterial({ color: 0x40916c, roughness: 0.88 }),
        new THREE.MeshStandardMaterial({ color: 0x52b788, roughness: 0.88 }),
        new THREE.MeshStandardMaterial({ color: 0x388e3c, roughness: 0.88 })
      ];

      function addTree(x, z, scale) {
        const g = new THREE.Group();
        g.position.set(x, 0.28, z);
        const trunk = new THREE.Mesh(trunkGeo, trunkMat);
        trunk.position.y = 1.0 * scale;
        trunk.scale.setScalar(scale);
        trunk.castShadow = true;
        g.add(trunk);

        const isPine = cRand() > 0.52;
        const fMat = foliageMats[Math.floor(cRand() * foliageMats.length)];
        if (isPine) {
          const c1 = new THREE.Mesh(foliageGeo2, fMat);
          c1.position.y = 2.4 * scale;
          c1.scale.setScalar(scale);
          c1.castShadow = true;
          g.add(c1);

          const c2 = new THREE.Mesh(foliageGeo2, fMat);
          c2.position.y = 3.6 * scale;
          c2.scale.setScalar(scale * 0.72);
          c2.castShadow = true;
          g.add(c2);
        } else {
          const c1 = new THREE.Mesh(foliageGeo1, fMat);
          c1.position.y = 2.45 * scale;
          c1.scale.set(scale * 1.05, scale * 0.9, scale * 1.05);
          c1.castShadow = true;
          g.add(c1);

          const c2 = new THREE.Mesh(foliageGeo1, foliageMats[(Math.floor(cRand() * foliageMats.length))]);
          c2.position.set(0.55 * scale, 2.95 * scale, 0.35 * scale);
          c2.scale.setScalar(scale * 0.65);
          g.add(c2);
        }
        cityGroup.add(g);
      }

      const solarPanelMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.8, roughness: 0.18 });
      const metalRoofMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.35 });

      function createSkyscraper(x, z, w, d, h, styleIdx, hasHelipad, hasSpire) {
        const grp = new THREE.Group();
        grp.position.set(x, 0.28, z);

        const mat = getBuildingMat(styleIdx, Math.floor(cRand() * 4), 0.52);
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        body.position.y = h / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        grp.add(body);

        // Roof parapet rim
        const rim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.55, d + 0.3), metalRoofMat);
        rim.position.y = h + 0.22;
        grp.add(rim);

        let topY = h + 0.45;
        if (h > 26) {
          const crownH = 4.5 + cRand() * 7.5;
          const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, crownH, d * 0.72), mat);
          crown.position.y = h + crownH / 2;
          crown.castShadow = true;
          grp.add(crown);
          topY = h + crownH;

          const trimCol = styleIdx % 2 === 0 ? 0x38bdf8 : 0xf472b6;
          const trimMat = new THREE.MeshBasicMaterial({ color: trimCol });
          neonMaterials.push(trimMat);
          const trim = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.45, d * 0.74), trimMat);
          trim.position.y = topY - 0.3;
          grp.add(trim);
        }

        if (hasHelipad) {
          const pad = new THREE.Mesh(
            new THREE.PlaneGeometry(Math.min(w, d) * 0.62, Math.min(w, d) * 0.62),
            new THREE.MeshBasicMaterial({ map: helipadTex })
          );
          pad.rotation.x = -Math.PI / 2;
          pad.position.y = topY + 0.08;
          grp.add(pad);
        } else {
          // Rooftop HVAC + Solar Panels
          const hvac = new THREE.Mesh(new THREE.BoxGeometry(w * 0.26, 1.4, d * 0.22), metalRoofMat);
          hvac.position.set(w * 0.16, topY + 0.7, -d * 0.12);
          grp.add(hvac);

          const solar = new THREE.Mesh(new THREE.BoxGeometry(w * 0.32, 0.15, d * 0.28), solarPanelMat);
          solar.position.set(-w * 0.16, topY + 0.35, d * 0.12);
          solar.rotation.x = 0.22;
          grp.add(solar);
        }

        if (hasSpire) {
          const spireH = 8 + cRand() * 10;
          const spire = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.38, spireH, 8),
            new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.82, roughness: 0.18 })
          );
          spire.position.y = topY + spireH / 2;
          grp.add(spire);

          const beacon = new THREE.Mesh(
            new THREE.SphereGeometry(0.45, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0xff2244 })
          );
          beacon.position.y = topY + spireH + 0.3;
          grp.add(beacon);
          beaconLights.push({ mesh: beacon, phase: cRand() * Math.PI * 2 });
        }

        cityGroup.add(grp);
      }

      // Iconic Centerpiece Supertall Tower ("NeoVista Spire")
      function buildLandmarkTower(x, z) {
        const grp = new THREE.Group();
        grp.position.set(x, 0.28, z);

        const glassMat = getBuildingMat(0, 0, 0.68);
        const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.18 });

        const pod = new THREE.Mesh(new THREE.BoxGeometry(15.5, 7, 15.5), steelMat);
        pod.position.y = 3.5;
        pod.castShadow = true;
        grp.add(pod);

        const tiers = [
          { w: 12.2, h: 32, y: 23 },
          { w: 9.2, h: 24, y: 51 },
          { w: 6.4, h: 16, y: 71 }
        ];
        tiers.forEach((t) => {
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), glassMat);
          mesh.position.y = t.y;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          grp.add(mesh);

          const ringMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
          neonMaterials.push(ringMat);
          const ring = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.45, 0.55, t.w + 0.45), ringMat);
          ring.position.y = t.y + t.h / 2;
          grp.add(ring);
        });

        const obs = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 3.6, 3.4, 18), glassMat);
        obs.position.y = 80.7;
        grp.add(obs);

        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.6, 18, 10), steelMat);
        spire.position.y = 91;
        grp.add(spire);

        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.6, 10, 10),
          new THREE.MeshBasicMaterial({ color: 0xff2244 })
        );
        beacon.position.y = 100.3;
        grp.add(beacon);
        beaconLights.push({ mesh: beacon, phase: 0 });

        cityGroup.add(grp);
      }

      // Central Park
      const fountainParticles = [];
      function buildCentralPark(cx, cz) {
        const grass = new THREE.Mesh(
          new THREE.BoxGeometry(27, 0.32, 27),
          new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94 })
        );
        grass.position.set(cx, 0.16, cz);
        grass.receiveShadow = true;
        cityGroup.add(grass);

        const pathMat = new THREE.MeshStandardMaterial({ color: 0xd6cbb8, roughness: 0.9 });
        const p1 = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 26.8), pathMat);
        p1.rotation.x = -Math.PI / 2;
        p1.position.set(cx, 0.34, cz);
        cityGroup.add(p1);

        const p2 = new THREE.Mesh(new THREE.PlaneGeometry(26.8, 2.6), pathMat);
        p2.rotation.x = -Math.PI / 2;
        p2.position.set(cx, 0.34, cz);
        cityGroup.add(p2);

        const basinRim = new THREE.Mesh(
          new THREE.CylinderGeometry(5.6, 5.9, 0.7, 24),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.6 })
        );
        basinRim.position.set(cx, 0.45, cz);
        cityGroup.add(basinRim);

        const pond = new THREE.Mesh(
          new THREE.CylinderGeometry(5.1, 5.1, 0.55, 24),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.12, metalness: 0.65 })
        );
        pond.position.set(cx, 0.52, cz);
        cityGroup.add(pond);

        const ped = new THREE.Mesh(
          new THREE.CylinderGeometry(0.9, 1.3, 2.2, 12),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
        );
        ped.position.set(cx, 1.4, cz);
        cityGroup.add(ped);

        const dropGeo = new THREE.SphereGeometry(0.22, 6, 6);
        const dropMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
        for (let i = 0; i < 18; i++) {
          const drop = new THREE.Mesh(dropGeo, dropMat);
          const angle = (i / 18) * Math.PI * 2;
          cityGroup.add(drop);
          fountainParticles.push({
            mesh: drop,
            cx, cz,
            angle,
            speed: 1.6 + (i % 3) * 0.35,
            phase: (i / 18) * Math.PI * 2
          });
        }

        const gazX = cx - 8.5, gazZ = cz - 8.5;
        const gazFloor = new THREE.Mesh(
          new THREE.CylinderGeometry(2.4, 2.6, 0.4, 8),
          new THREE.MeshStandardMaterial({ color: 0x92400e })
        );
        gazFloor.position.set(gazX, 0.5, gazZ);
        cityGroup.add(gazFloor);
        const gazRoof = new THREE.Mesh(
          new THREE.ConeGeometry(2.8, 1.8, 8),
          new THREE.MeshStandardMaterial({ color: 0x0f766e })
        );
        gazRoof.position.set(gazX, 3.3, gazZ);
        gazRoof.castShadow = true;
        cityGroup.add(gazRoof);

        const treeCoords = [
          [-9, 8], [-6, 10], [-10, 4], [8, 9], [10, 5], [6, 10],
          [9, -8], [6, -10], [10, -4], [-4, -9], [-10, -3]
        ];
        treeCoords.forEach(([ox, oz]) => addTree(cx + ox, cz + oz, 1.0 + cRand() * 0.45));
      }

      // Open-Air Sports Stadium
      function buildStadium(cx, cz) {
        const grp = new THREE.Group();
        grp.position.set(cx, 0.28, cz);

        const pitch = new THREE.Mesh(
          new THREE.BoxGeometry(16, 0.3, 21),
          new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.9 })
        );
        pitch.position.y = 0.15;
        pitch.receiveShadow = true;
        grp.add(pitch);

        const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const midLine = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.25), lineMat);
        midLine.rotation.x = -Math.PI / 2;
        midLine.position.y = 0.33;
        grp.add(midLine);

        const standMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.2 });
        const seatMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.7 });

        const outerWall = new THREE.Mesh(new THREE.CylinderGeometry(13.2, 11.8, 6.8, 28, 1, true), standMat);
        outerWall.scale.set(0.95, 1, 1.15);
        outerWall.position.y = 3.4;
        outerWall.castShadow = true;
        grp.add(outerWall);

        const roofRing = new THREE.Mesh(new THREE.TorusGeometry(11.4, 1.6, 8, 28), standMat);
        roofRing.rotation.x = Math.PI / 2;
        roofRing.scale.set(0.95, 1.15, 0.45);
        roofRing.position.y = 7.0;
        roofRing.castShadow = true;
        grp.add(roofRing);

        const seatRing = new THREE.Mesh(new THREE.TorusGeometry(9.6, 1.5, 6, 24), seatMat);
        seatRing.rotation.x = Math.PI / 2;
        seatRing.scale.set(0.95, 1.15, 0.6);
        seatRing.position.y = 2.4;
        grp.add(seatRing);

        const floodMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
        [[-10, -11], [10, -11], [-10, 11], [10, 11]].forEach(([fx, fz]) => {
          const mast = new THREE.Mesh(
            new THREE.CylinderGeometry(0.25, 0.4, 14, 6),
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7 })
          );
          mast.position.set(fx, 7, fz);
          grp.add(mast);

          const head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 0.8), floodMat);
          head.position.set(fx, 14.2, fz);
          head.lookAt(cx, 2, cz);
          grp.add(head);
        });

        cityGroup.add(grp);
      }

      // Marina, Ferris Wheel & East Island
      let ferrisWheelRotor = null;
      const boats = [];

      function createBoat(hullColor, stripeColor) {
        const g = new THREE.Group();
        const hull = new THREE.Mesh(
          new THREE.BoxGeometry(2.2, 1.0, 5.4),
          new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.35 })
        );
        hull.position.y = 0.4;
        g.add(hull);
        const cabin = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 0.95, 2.2),
          new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.3 })
        );
        cabin.position.set(0, 1.25, -0.4);
        g.add(cabin);
        return g;
      }

      function buildMarinaAndEastIsland() {
        const fwX = 134, fwZ = 28;
        const fwGroup = new THREE.Group();
        fwGroup.position.set(fwX, 0.28, fwZ);

        const legMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.3 });
        [-3.5, 3.5].forEach((offset) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 22, 8), legMat);
          leg.position.set(0, 10, offset);
          leg.rotation.x = offset > 0 ? 0.16 : -0.16;
          fwGroup.add(leg);
        });

        ferrisWheelRotor = new THREE.Group();
        ferrisWheelRotor.position.set(0, 19, 0);

        const rimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        neonMaterials.push(rimMat);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.38, 8, 32), rimMat);
        ferrisWheelRotor.add(rim);

        const innerRim = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.22, 6, 24), legMat);
        ferrisWheelRotor.add(innerRim);

        const cabinColors = [0xf43f5e, 0x38bdf8, 0xfacc15, 0x34d399, 0xa78bfa];
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2;
          const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 27, 5), legMat);
          spoke.rotation.z = ang;
          ferrisWheelRotor.add(spoke);

          const cab = new THREE.Mesh(
            new THREE.BoxGeometry(1.7, 1.8, 1.7),
            new THREE.MeshBasicMaterial({ color: cabinColors[i % cabinColors.length] })
          );
          cab.position.set(Math.cos(ang) * 13.5, Math.sin(ang) * 13.5, 0);
          ferrisWheelRotor.add(cab);
        }

        fwGroup.add(ferrisWheelRotor);
        cityGroup.add(fwGroup);

        const eastBuildings = [
          { x: 158, z: -58, w: 14, d: 14, h: 34, st: 0 },
          { x: 176, z: -42, w: 12, d: 14, h: 26, st: 4 },
          { x: 156, z: -34, w: 14, d: 12, h: 22, st: 1 },
          { x: 174, z: 16, w: 13, d: 15, h: 28, st: 4 },
          { x: 162, z: 46, w: 15, d: 14, h: 19, st: 3 },
          { x: 178, z: -6, w: 12, d: 12, h: 16, st: 2 }
        ];
        eastBuildings.forEach((b) => createSkyscraper(b.x, b.z, b.w, b.d, b.h, b.st, b.h > 30, b.h > 30));

        for (let i = 0; i < 24; i++) {
          const tx = 132 + cRand() * 52;
          const tz = -80 + cRand() * 145;
          if (Math.abs(tz - bridgeZ) > 12 && Math.hypot(tx - fwX, tz - fwZ) > 14) {
            addTree(tx, tz, 0.9 + cRand() * 0.5);
          }
        }

        const pierMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
        for (let i = 0; i < 4; i++) {
          const pz = 22 + i * 16;
          const pier = new THREE.Mesh(new THREE.BoxGeometry(14, 0.45, 2.4), pierMat);
          pier.position.set(95, -0.6, pz);
          cityGroup.add(pier);

          const yacht = createBoat(0xf8fafc, 0x0284c7);
          yacht.position.set(100 + (i % 2) * 3, -1.25, pz + 3.2);
          yacht.rotation.y = Math.PI * 0.5;
          cityGroup.add(yacht);
          boats.push({ mesh: yacht, baseY: -1.25, phase: i * 1.3, moving: false });
        }

        for (let i = 0; i < 3; i++) {
          const cruiser = createBoat(0xfef3c7, 0xe11d48);
          cruiser.position.set(108 + (i - 1) * 8, -1.2, -90 + i * 70);
          cityGroup.add(cruiser);
          boats.push({ mesh: cruiser, baseY: -1.2, phase: i * 2.1, moving: true, speed: 5 + i * 1.8 });
        }

        const lhX = 128, lhZ = 68;
        const lhBody = new THREE.Mesh(
          new THREE.CylinderGeometry(1.6, 2.8, 16, 12),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
        );
        lhBody.position.set(lhX, 8, lhZ);
        lhBody.castShadow = true;
        cityGroup.add(lhBody);

        const lhStripe = new THREE.Mesh(
          new THREE.CylinderGeometry(2.05, 2.35, 4, 12),
          new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
        );
        lhStripe.position.set(lhX, 10, lhZ);
        cityGroup.add(lhStripe);

        const lhLamp = new THREE.Mesh(
          new THREE.CylinderGeometry(1.5, 1.5, 2.2, 12),
          new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        lhLamp.position.set(lhX, 17, lhZ);
        cityGroup.add(lhLamp);
      }

      // ============================================================
      // 7B. SCENIC VILLAGE AREA (GREENFIELD VILLAGE — WEST VALLEY)
      // ============================================================
      const windmillRotors = [];
      const smokePuffs = [];
      const villageWindowMats = [];

      function buildVillageArea() {
        const vGroup = new THREE.Group();
        cityGroup.add(vGroup);

        // Winding Dirt / Cobblestone Village Main Road & Cross Lane
        const vRoadMain = new THREE.Mesh(
          new THREE.PlaneGeometry(88, 6.2),
          new THREE.MeshStandardMaterial({ map: dirtRoadTex, roughness: 0.94 })
        );
        vRoadMain.rotation.x = -Math.PI / 2;
        vRoadMain.position.set(-182, 0.08, -10);
        vRoadMain.receiveShadow = true;
        vGroup.add(vRoadMain);

        const vRoadCross = new THREE.Mesh(
          new THREE.PlaneGeometry(5.6, 142),
          new THREE.MeshStandardMaterial({ map: dirtRoadTex, roughness: 0.94 })
        );
        vRoadCross.rotation.x = -Math.PI / 2;
        vRoadCross.position.set(-178, 0.09, -8);
        vRoadCross.receiveShadow = true;
        vGroup.add(vRoadCross);

        // Central Village Square (Chowk) with Stone Paving & Wishing Well
        const chowk = new THREE.Mesh(
          new THREE.CylinderGeometry(11.5, 12, 0.24, 24),
          new THREE.MeshStandardMaterial({ color: 0xc2b29b, roughness: 0.92 })
        );
        chowk.position.set(-178, 0.12, -10);
        chowk.receiveShadow = true;
        vGroup.add(chowk);

        // Stone Wishing Well in Chowk
        const wellBase = new THREE.Mesh(
          new THREE.CylinderGeometry(1.7, 1.9, 1.4, 12),
          new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 })
        );
        wellBase.position.set(-178, 0.9, -10);
        wellBase.castShadow = true;
        vGroup.add(wellBase);

        const wellWater = new THREE.Mesh(
          new THREE.CylinderGeometry(1.35, 1.35, 0.2, 12),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.15, metalness: 0.6 })
        );
        wellWater.position.set(-178, 1.52, -10);
        vGroup.add(wellWater);

        const wellRoof = new THREE.Mesh(
          new THREE.ConeGeometry(2.3, 1.5, 6),
          new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.85 })
        );
        wellRoof.position.set(-178, 3.6, -10);
        wellRoof.castShadow = true;
        vGroup.add(wellRoof);

        [-1.3, 1.3].forEach((ox) => {
          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.12, 2.2, 6),
            new THREE.MeshStandardMaterial({ color: 0x5c3a21 })
          );
          post.position.set(-178 + ox, 2.3, -10);
          vGroup.add(post);
        });

        // Colorful Village Market Stalls around Chowk
        const stallColors = [0xdc2626, 0xea580c, 0x0284c7, 0x16a34a];
        [[-186, -16, 0.3], [-186, -4, -0.3], [-170, -17, -0.4], [-170, -3, 0.4]].forEach(([sx, sz, rot], idx) => {
          const sg = new THREE.Group();
          sg.position.set(sx, 0.2, sz);
          sg.rotation.y = rot;
          const table = new THREE.Mesh(
            new THREE.BoxGeometry(3.2, 1.1, 1.8),
            new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.9 })
          );
          table.position.y = 0.55;
          table.castShadow = true;
          sg.add(table);

          const awning = new THREE.Mesh(
            new THREE.BoxGeometry(3.5, 0.22, 2.3),
            new THREE.MeshStandardMaterial({ color: stallColors[idx % stallColors.length], roughness: 0.8 })
          );
          awning.position.set(0, 2.35, 0);
          awning.rotation.x = 0.14;
          awning.castShadow = true;
          sg.add(awning);
          vGroup.add(sg);
        });

        // Village Temple / Heritage Shrine (North of Chowk)
        const tx = -160, tz = -30;
        const tBase = new THREE.Mesh(
          new THREE.BoxGeometry(10.5, 1.2, 10.5),
          new THREE.MeshStandardMaterial({ color: 0xe7d8c3, roughness: 0.85 })
        );
        tBase.position.set(tx, 0.6, tz);
        tBase.castShadow = true;
        vGroup.add(tBase);

        const tHall = new THREE.Mesh(
          new THREE.BoxGeometry(7.2, 4.8, 7.2),
          new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 })
        );
        tHall.position.set(tx, 3.6, tz);
        tHall.castShadow = true;
        vGroup.add(tHall);

        const tDome = new THREE.Mesh(
          new THREE.ConeGeometry(4.6, 6.2, 8),
          new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55 })
        );
        tDome.position.set(tx, 9.1, tz);
        tDome.castShadow = true;
        vGroup.add(tDome);

        const tKalash = new THREE.Mesh(
          new THREE.SphereGeometry(0.65, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 })
        );
        tKalash.position.set(tx, 12.6, tz);
        vGroup.add(tKalash);

        // Cozy Village Cottages with Terracotta / Thatched Roofs, Warm Windows & Chimneys
        function createCottage(x, z, rotY, wallHex, roofHex, hasSmoke) {
          const cg = new THREE.Group();
          cg.position.set(x, 0.08, z);
          cg.rotation.y = rotY;

          const w = 6.2 + cRand() * 1.8;
          const d = 5.4 + cRand() * 1.6;
          const h = 3.2 + cRand() * 1.1;

          const wall = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.88 })
          );
          wall.position.y = h / 2;
          wall.castShadow = true;
          wall.receiveShadow = true;
          cg.add(wall);

          // Pitched Roof
          const roof = new THREE.Mesh(
            new THREE.ConeGeometry(Math.max(w, d) * 0.78, 2.8, 4),
            new THREE.MeshStandardMaterial({ color: roofHex, roughness: 0.85 })
          );
          roof.position.y = h + 1.35;
          roof.rotation.y = Math.PI / 4;
          roof.castShadow = true;
          cg.add(roof);

          // Front Wooden Door
          const door = new THREE.Mesh(
            new THREE.BoxGeometry(1.15, 2.0, 0.16),
            new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 })
          );
          door.position.set(0, 1.0, d / 2 + 0.04);
          cg.add(door);

          // Warm Glowing Cottage Windows
          const winMat = new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            emissive: new THREE.Color(0xffb74d),
            emissiveIntensity: 0.65,
            roughness: 0.3
          });
          villageWindowMats.push(winMat);
          [-w * 0.28, w * 0.28].forEach((wx) => {
            const win = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.0, 0.16), winMat);
            win.position.set(wx, h * 0.55, d / 2 + 0.04);
            cg.add(win);
          });

          // Chimney + Animated Smoke Puffs
          if (hasSmoke) {
            const chim = new THREE.Mesh(
              new THREE.BoxGeometry(0.85, 2.4, 0.85),
              new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.9 })
            );
            chim.position.set(w * 0.25, h + 1.8, -d * 0.15);
            cg.add(chim);

            const worldX = x + Math.cos(rotY) * (w * 0.25) - Math.sin(rotY) * (-d * 0.15);
            const worldZ = z - Math.sin(rotY) * (w * 0.25) + Math.cos(rotY) * (-d * 0.15);
            for (let p = 0; p < 3; p++) {
              const puff = new THREE.Mesh(
                new THREE.DodecahedronGeometry(0.55, 0),
                new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.52, roughness: 1 })
              );
              cityGroup.add(puff);
              smokePuffs.push({ mesh: puff, bx: worldX, by: h + 3.1, bz: worldZ, phase: p * 0.33 + cRand() });
            }
          }

          vGroup.add(cg);
        }

        const cottageSpecs = [
          [-156, 8, -0.2, 0xfef3c7, 0xb45309, true],
          [-164, 24, 0.4, 0xfde68a, 0x9a3412, false],
          [-152, 36, -0.5, 0xf1f5f9, 0x7f1d1d, true],
          [-194, -26, 0.2, 0xfed7aa, 0x9a3412, true],
          [-206, -42, 0.8, 0xfef9c3, 0xb45309, false],
          [-196, 12, -0.3, 0xf5f5f4, 0x7c2d12, true],
          [-210, 26, 0.5, 0xfde68a, 0x92400e, false],
          [-162, -52, -0.6, 0xfef3c7, 0x9a3412, true],
          [-194, 48, 0.15, 0xfed7aa, 0xb45309, false],
          [-158, 62, -0.4, 0xf1f5f9, 0x7f1d1d, true]
        ];
        cottageSpecs.forEach((c) => createCottage(c[0], c[1], c[2], c[3], c[4], c[5]));

        // Patchwork Agricultural Farmland (Wheat, Green Crops, Plowed Soil) + Hay Bales
        const farmPlots = [
          { x: -206, z: -72, w: 28, d: 22, tex: wheatTex },
          { x: -174, z: -74, w: 26, d: 20, tex: vegCropTex },
          { x: -214, z: -12, w: 24, d: 26, tex: wheatTex },
          { x: -212, z: 62,  w: 28, d: 24, tex: vegCropTex },
          { x: -182, z: 72,  w: 24, d: 20, tex: soilCropTex }
        ];
        farmPlots.forEach((fp) => {
          const plot = new THREE.Mesh(
            new THREE.BoxGeometry(fp.w, 0.22, fp.d),
            new THREE.MeshStandardMaterial({ map: fp.tex, roughness: 0.95 })
          );
          plot.position.set(fp.x, 0.11, fp.z);
          plot.receiveShadow = true;
          vGroup.add(plot);

          // Wooden fence border posts
          const fMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
          const rail1 = new THREE.Mesh(new THREE.BoxGeometry(fp.w, 0.2, 0.2), fMat);
          rail1.position.set(fp.x, 0.75, fp.z + fp.d / 2);
          vGroup.add(rail1);
          const rail2 = new THREE.Mesh(new THREE.BoxGeometry(fp.w, 0.2, 0.2), fMat);
          rail2.position.set(fp.x, 0.75, fp.z - fp.d / 2);
          vGroup.add(rail2);
        });

        // Golden Hay Bales
        const hayMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.95 });
        [[-198, -68], [-195, -66], [-208, -6], [-211, -9], [-186, 68]].forEach(([hx, hz]) => {
          const bale = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.7, 10), hayMat);
          bale.rotation.z = Math.PI / 2;
          bale.position.set(hx, 1.0, hz);
          bale.castShadow = true;
          vGroup.add(bale);
        });

        // Red Farm Barn, Grain Silo & Parked Tractor
        const bx = -194, bz = -52;
        const barn = new THREE.Mesh(
          new THREE.BoxGeometry(10.5, 5.4, 7.6),
          new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.8 })
        );
        barn.position.set(bx, 2.7, bz);
        barn.castShadow = true;
        vGroup.add(barn);

        const barnRoof = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 6.8, 3.2, 4),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
        );
        barnRoof.position.set(bx, 7.0, bz);
        barnRoof.rotation.y = Math.PI / 4;
        barnRoof.scale.set(1.25, 1, 0.9);
        barnRoof.castShadow = true;
        vGroup.add(barnRoof);

        const silo = new THREE.Mesh(
          new THREE.CylinderGeometry(2.4, 2.4, 11, 14),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.45, roughness: 0.45 })
        );
        silo.position.set(bx + 7.6, 5.5, bz - 1.5);
        silo.castShadow = true;
        vGroup.add(silo);
        const siloDome = new THREE.Mesh(
          new THREE.SphereGeometry(2.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.55, roughness: 0.35 })
        );
        siloDome.position.set(bx + 7.6, 11, bz - 1.5);
        vGroup.add(siloDome);

        // Tractor near Barn
        const trac = new THREE.Group();
        trac.position.set(bx - 7.5, 0.2, bz + 5);
        trac.rotation.y = 0.6;
        const tBody = new THREE.Mesh(
          new THREE.BoxGeometry(1.7, 1.3, 3.0),
          new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 })
        );
        tBody.position.y = 1.1;
        trac.add(tBody);
        const tCab = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 1.2, 1.2),
          new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
        );
        tCab.position.set(0, 2.2, -0.6);
        trac.add(tCab);
        vGroup.add(trac);

        // 2 Rotating Classic Village Windmills
        [[-222, -46], [-224, 34]].forEach(([wx, wz], idx) => {
          const wm = new THREE.Group();
          wm.position.set(wx, 0.2, wz);

          const tower = new THREE.Mesh(
            new THREE.CylinderGeometry(1.6, 3.1, 15, 10),
            new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.78 })
          );
          tower.position.y = 7.5;
          tower.castShadow = true;
          wm.add(tower);

          const cap = new THREE.Mesh(
            new THREE.ConeGeometry(1.9, 2.6, 10),
            new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.8 })
          );
          cap.position.y = 16.3;
          wm.add(cap);

          const rotor = new THREE.Group();
          rotor.position.set(2.0, 14.2, 0);
          rotor.rotation.y = Math.PI / 2;
          const bladeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
          for (let b = 0; b < 4; b++) {
            const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 7.6, 0.14), bladeMat);
            const ang = (b / 4) * Math.PI * 2;
            blade.position.set(Math.cos(ang) * 4.0, Math.sin(ang) * 4.0, 0);
            blade.rotation.z = ang + Math.PI / 2;
            rotor.add(blade);
          }
          wm.add(rotor);
          windmillRotors.push({ mesh: rotor, speed: 0.65 + idx * 0.18 });
          vGroup.add(wm);
        });

        // Serene Village Pond + Wooden Dock + Grazing Cows
        const vPond = new THREE.Mesh(
          new THREE.CylinderGeometry(10.5, 10.5, 0.3, 24),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.14, metalness: 0.65 })
        );
        vPond.scale.set(1.2, 1, 0.85);
        vPond.position.set(-158, 0.12, 46);
        vGroup.add(vPond);

        // Grazing Cows in Pasture
        const cowBodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 });
        const cowSpotMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
        [[-188, 32], [-183, 36], [-192, 37], [-174, 48]].forEach(([cx, cz], idx) => {
          const cow = new THREE.Group();
          cow.position.set(cx, 0.2, cz);
          cow.rotation.y = idx * 1.4;
          const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.8), cowBodyMat);
          body.position.y = 0.85;
          cow.add(body);
          const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), cowSpotMat);
          head.position.set(0.95, 1.0, 0);
          cow.add(head);
          vGroup.add(cow);
        });

        // Lush Village Trees & Orchards
        for (let i = 0; i < 42; i++) {
          const tx = -238 + cRand() * 94;
          const tz = -96 + cRand() * 176;
          // Keep clear of village roads & pond
          if (Math.abs(tz - bridgeZ) < 6.5) continue;
          if (Math.abs(tx + 178) < 6.5) continue;
          if (Math.hypot(tx + 158, tz - 46) < 13) continue;
          if (Math.hypot(tx + 178, tz + 10) < 14) continue;
          addTree(tx, tz, 0.85 + cRand() * 0.65);
        }
      }

      // Add Neon Billboards on Downtown Towers
      function addBillboard(x, y, z, rotY, title, sub, bg1, bg2, accent) {
        const tex = createBillboardTexture(title, sub, bg1, bg2, accent);
        const mat = new THREE.MeshBasicMaterial({ map: tex });
        const board = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 4.3), mat);
        board.position.set(x, y, z);
        board.rotation.y = rotY;
        cityGroup.add(board);
      }

      // Populate All 16 Main City Blocks
      for (let xi = 0; xi < roadXs.length - 1; xi++) {
        for (let zi = 0; zi < roadZs.length - 1; zi++) {
          const cx = (roadXs[xi] + roadXs[xi + 1]) / 2;
          const cz = (roadZs[zi] + roadZs[zi + 1]) / 2;
          const blockW = 28;
          const blockD = 28;

          if (xi === 1 && zi === 2) {
            buildCentralPark(cx, cz);
            continue;
          }
          if (xi === 0 && zi === 0) {
            addSidewalkBlock(cx, cz, blockW, blockD, 0x475569);
            buildStadium(cx, cz);
            continue;
          }
          if (xi === 2 && zi === 1) {
            addSidewalkBlock(cx, cz, blockW, blockD, 0x94a3b8);
            buildLandmarkTower(cx, cz);
            addTree(cx - 10, cz - 10, 0.95);
            addTree(cx + 10, cz - 10, 0.95);
            addTree(cx - 10, cz + 10, 0.95);
            addTree(cx + 10, cz + 10, 0.95);
            continue;
          }

          addSidewalkBlock(cx, cz, blockW, blockD, 0x64748b);

          const distFromCore = Math.hypot(cx - 5, cz + 29);
          const isDowntown = distFromCore < 52;
          const isSuburb = xi === 0 && zi >= 2;

          if (isSuburb) {
            const villaColors = [0xe2e8f0, 0xfde68a, 0xfed7aa, 0xcbd5e1, 0xfecdd3];
            const roofColors = [0x9a3412, 0x334155, 0x0f766e, 0x7f1d1d];
            for (let gx = -1; gx <= 1; gx += 2) {
              for (let gz = -1; gz <= 1; gz += 2) {
                const vx = cx + gx * 6.8;
                const vz = cz + gz * 6.8;
                const lawn = new THREE.Mesh(
                  new THREE.BoxGeometry(11.5, 0.14, 11.5),
                  new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 })
                );
                lawn.position.set(vx, 0.34, vz);
                cityGroup.add(lawn);

                const vh = 3.6 + cRand() * 2.4;
                const vw = 5.4 + cRand() * 1.4;
                const vd = 5.2 + cRand() * 1.4;
                const house = new THREE.Mesh(
                  new THREE.BoxGeometry(vw, vh, vd),
                  new THREE.MeshStandardMaterial({ color: villaColors[Math.floor(cRand() * villaColors.length)], roughness: 0.75 })
                );
                house.position.set(vx, 0.4 + vh / 2, vz);
                house.castShadow = true;
                house.receiveShadow = true;
                cityGroup.add(house);

                const roof = new THREE.Mesh(
                  new THREE.ConeGeometry(Math.max(vw, vd) * 0.74, 2.4, 4),
                  new THREE.MeshStandardMaterial({ color: roofColors[Math.floor(cRand() * roofColors.length)], roughness: 0.8 })
                );
                roof.position.set(vx, 0.4 + vh + 1.2, vz);
                roof.rotation.y = Math.PI / 4;
                roof.castShadow = true;
                cityGroup.add(roof);

                addTree(vx + 3.8, vz - 3.4, 0.78);
              }
            }
          } else {
            for (let gx = -1; gx <= 1; gx += 2) {
              for (let gz = -1; gz <= 1; gz += 2) {
                const bx = cx + gx * 6.6;
                const bz = cz + gz * 6.6;
                const bw = 9.2 + cRand() * 2.8;
                const bd = 9.2 + cRand() * 2.8;
                const bh = isDowntown ? 22 + cRand() * 35 : 10 + cRand() * 18;
                const styleIdx = isDowntown
                  ? Math.floor(cRand() * 3)
                  : Math.floor(cRand() * buildingStyles.length);
                const helipad = bh > 42 && cRand() > 0.55;
                const spire = bh > 38 && !helipad && cRand() > 0.5;
                createSkyscraper(bx, bz, bw, bd, bh, styleIdx, helipad, spire);
              }
            }
          }
        }
      }

      addBillboard(24, 18, -22, 0, 'NEOVISTA', 'SMART METROPOLIS', '#0f172a', '#1d4ed8', '#38bdf8');
      addBillboard(-14, 20, -40, Math.PI / 2, 'SKYLINE AI', 'FUTURE LIVING', '#3b0764', '#be185d', '#f472b6');
      addBillboard(44, 15, 16, -Math.PI / 2, 'GRAND MARINA', 'WATERFRONT PLAZA', '#064e3b', '#0284c7', '#34d399');

      buildMarinaAndEastIsland();
      buildVillageArea();

      // ============================================================
      // 8. STREET LAMPS + WARM GLOW HALOS (CITY & VILLAGE)
      // ============================================================
      const lampPositions = [];
      roadXs.forEach((x) => {
        for (let z = -80; z <= 62; z += 19) {
          if (roadZs.some((rz) => Math.abs(z - rz) < 6.5)) continue;
          lampPositions.push([x + 5.6, z]);
        }
      });
      // Village wooden lanterns along main lane
      for (let vx = -215; vx <= -145; vx += 18) {
        lampPositions.push([vx, -5.5]);
      }

      const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 4.4, 5);
      const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 });
      const bulbGeo = new THREE.SphereGeometry(0.32, 6, 6);
      const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

      const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);
      const bulbInst = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampPositions.length);
      const dummy = new THREE.Object3D();

      const glowMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffd166,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });

      lampPositions.forEach(([lx, lz], i) => {
        dummy.position.set(lx, 2.2, lz);
        dummy.updateMatrix();
        poleInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(lx, 4.5, lz);
        dummy.updateMatrix();
        bulbInst.setMatrixAt(i, dummy.matrix);

        if (i % 2 === 0) {
          const sp = new THREE.Sprite(glowMat);
          sp.position.set(lx, 4.5, lz);
          sp.scale.set(4.5, 4.5, 1);
          cityGroup.add(sp);
          glowSprites.push(sp);
        }
      });
      cityGroup.add(poleInst);
      cityGroup.add(bulbInst);

      // ============================================================
      // 9. LIVING TRAFFIC (CARS, BUSES) & AERIAL CRAFT
      // ============================================================
      const vehicles = [];
      const carColors = [0xef4444, 0x3b82f6, 0xfacc15, 0xf8fafc, 0x10b981, 0xf97316, 0x8b5cf6, 0x38bdf8];

      function createVehicle(isBus) {
        const g = new THREE.Group();
        const col = isBus ? 0xeab308 : carColors[Math.floor(cRand() * carColors.length)];
        const len = isBus ? 4.4 : 2.3;
        const h = isBus ? 1.45 : 0.72;
        const w = isBus ? 1.35 : 1.15;

        const body = new THREE.Mesh(
          new THREE.BoxGeometry(w, h, len),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.28, metalness: 0.45 })
        );
        body.position.y = h / 2 + 0.25;
        body.castShadow = true;
        g.add(body);

        if (!isBus) {
          const cabin = new THREE.Mesh(
            new THREE.BoxGeometry(w * 0.85, 0.55, len * 0.52),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.8 })
          );
          cabin.position.set(0, h + 0.42, -0.1);
          g.add(cabin);
        }

        const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
        const tlMat = new THREE.MeshBasicMaterial({ color: 0xff2233 });
        [-0.36, 0.36].forEach((ox) => {
          const hl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.1), hlMat);
          hl.position.set(ox, 0.55, len / 2 + 0.03);
          g.add(hl);
          const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.1), tlMat);
          tl.position.set(ox, 0.55, -len / 2 - 0.03);
          g.add(tl);
        });

        return g;
      }

      roadZs.forEach((z) => {
        if (clearRoadZ.indexOf(z) !== -1) return;
        for (let i = 0; i < 4; i++) {
          const dir = i % 2 === 0 ? 1 : -1;
          const v = createVehicle(i === 0);
          const x = -98 + cRand() * 170;
          const laneZ = z + (dir === 1 ? 2.4 : -2.4);
          v.position.set(x, 0.08, laneZ);
          v.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
          cityGroup.add(v);
          vehicles.push({
            mesh: v,
            axis: 'x',
            dir,
            speed: 9 + cRand() * 9,
            min: z === bridgeZ ? -215 : -102,
            max: z === bridgeZ ? 175 : 76,
            isBridge: z === bridgeZ
          });
        }
      });

      roadXs.forEach((x) => {
        for (let i = 0; i < 4; i++) {
          const dir = i % 2 === 0 ? 1 : -1;
          const v = createVehicle(i === 3);
          const z = -96 + cRand() * 170;
          const laneX = x + (dir === 1 ? -2.4 : 2.4);
          v.position.set(laneX, 0.08, z);
          v.rotation.y = dir === 1 ? 0 : Math.PI;
          cityGroup.add(v);
          vehicles.push({ mesh: v, axis: 'z', dir, speed: 8 + cRand() * 10, min: -98, max: 78, isBridge: false });
        }
      });

      // Patrol Helicopter
      const heliGroup = new THREE.Group();
      const heliBody = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 1.4, 3.8),
        new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.6, roughness: 0.25 })
      );
      heliGroup.add(heliBody);
      const heliTail = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.45, 3.2),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0 })
      );
      heliTail.position.set(0, 0.2, -3.1);
      heliGroup.add(heliTail);

      const heliRotor = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 0.08, 0.38),
        new THREE.MeshBasicMaterial({ color: 0x1e293b })
      );
      heliRotor.position.y = 1.05;
      heliGroup.add(heliRotor);

      const heliLight = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
      );
      heliLight.position.set(0, -0.8, 1.4);
      heliGroup.add(heliLight);
      cityGroup.add(heliGroup);

      // Soft Drifting Clouds
      const clouds = [];
      const cloudMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 1.0,
        transparent: true,
        opacity: 0.72
      });
      for (let i = 0; i < 18; i++) {
        const cg = new THREE.Group();
        const puffs = 3 + Math.floor(cRand() * 3);
        for (let p = 0; p < puffs; p++) {
          const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(4.8 + cRand() * 3.5, 1), cloudMat);
          puff.position.set((p - 1.5) * 4.5, cRand() * 1.6, (cRand() - 0.5) * 3.5);
          puff.scale.set(1.4, 0.55, 1.1);
          cg.add(puff);
        }
        cg.position.set(-320 + cRand() * 620, 125 + cRand() * 30, -220 + cRand() * 440);
        cityGroup.add(cg);
        clouds.push({ mesh: cg, speed: 1.4 + cRand() * 1.8 });
      }



    // Time-of-day themes
    const timeThemes = {
      day: {
        top: 0x1d6fd6, mid: 0x67b7f7, bottom: 0xdbeafe,
        fog: 0xaad4f5, fogDensity: 0.0011,
        sunColor: 0xfff8e7, sunInt: 1.75, sunPos: [110, 145, 95],
        hemiSky: 0xdbeafe, hemiGround: 0x475569, hemiInt: 0.92,
        water: 0x0c6b9e, emissive: 0.12, villageWin: 0.08, stars: 0.0,
        lampCol: 0xfffbeb, haloOp: 0.08, sunDiscCol: 0xfff7cc
      },
      sunset: {
        top: 0x1b2b52, mid: 0xd96b43, bottom: 0xfbbf6b,
        fog: 0x4b3648, fogDensity: 0.00145,
        sunColor: 0xffb870, sunInt: 1.62, sunPos: [130, 88, 95],
        hemiSky: 0xffd7b5, hemiGround: 0x263449, hemiInt: 0.78,
        water: 0x145073, emissive: 0.56, villageWin: 0.68, stars: 0.22,
        lampCol: 0xfde68a, haloOp: 0.52, sunDiscCol: 0xffcf7a
      },
      night: {
        top: 0x040814, mid: 0x0b1630, bottom: 0x1e293b,
        fog: 0x0b1326, fogDensity: 0.0017,
        sunColor: 0x93c5fd, sunInt: 0.75, sunPos: [-90, 110, 80],
        hemiSky: 0x3b82f6, hemiGround: 0x0f172a, hemiInt: 0.55,
        water: 0x071d36, emissive: 1.15, villageWin: 1.1, stars: 0.85,
        lampCol: 0xfde047, haloOp: 0.85, sunDiscCol: 0xe2e8f0
      }
    };

    function setTimeOfDay(mode) {
      const tm = timeThemes[mode];
      if (!tm) return;
      skyMat.uniforms.topColor.value.setHex(tm.top);
      skyMat.uniforms.midColor.value.setHex(tm.mid);
      skyMat.uniforms.bottomColor.value.setHex(tm.bottom);
      scene.fog.color.setHex(tm.fog);
      scene.fog.density = tm.fogDensity;

      sunLight.color.setHex(tm.sunColor);
      sunLight.intensity = tm.sunInt;
      sunLight.position.set(tm.sunPos[0], tm.sunPos[1], tm.sunPos[2]);
      sunDisc.position.set(tm.sunPos[0] * 2.1, tm.sunPos[1] * 1.4, tm.sunPos[2] * 2.1);
      sunDisc.material.color.setHex(tm.sunDiscCol);

      hemiLight.color.setHex(tm.hemiSky);
      hemiLight.groundColor.setHex(tm.hemiGround);
      hemiLight.intensity = tm.hemiInt;

      waterMat.color.setHex(tm.water);
      starMat.opacity = tm.stars;
      lampBulbMat.color.setHex(tm.lampCol);
      glowMat.opacity = tm.haloOp;

      cityMaterials.forEach((m) => { m.emissiveIntensity = tm.emissive; });
      villageWindowMats.forEach((m) => { m.emissiveIntensity = tm.villageWin; });
    }

    function update(dt, t) {
      // Water shimmer
      const posAttr = waterGeo.attributes.position;
      for (let i = 0; i < posAttr.count; i++) {
        const ix = i * 3;
        const wx = waterBaseY[ix];
        const wz = waterBaseY[ix + 2];
        posAttr.array[ix + 1] = Math.sin(wx * 0.045 + t * 1.4) * 0.22 + Math.cos(wz * 0.045 + t * 1.1) * 0.22;
      }
      posAttr.needsUpdate = true;

      // Traffic movement
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        if (v.axis === 'x') {
          v.mesh.position.x += v.dir * v.speed * dt;
          if (v.mesh.position.x > v.max) v.mesh.position.x = v.min;
          if (v.mesh.position.x < v.min) v.mesh.position.x = v.max;
          const bx = v.mesh.position.x;
          if (v.isBridge && bx > 64 && bx < 152) {
            if (bx < 73) v.mesh.position.y = 0.08 + ((bx - 64) / 9) * 2.88;
            else if (bx > 143) v.mesh.position.y = 0.08 + ((152 - bx) / 9) * 2.88;
            else v.mesh.position.y = 2.96;
          } else if (v.isBridge && bx < -112 && bx > -141) {
            v.mesh.position.y = 1.82;
          } else {
            v.mesh.position.y = 0.08;
          }
        } else {
          v.mesh.position.z += v.dir * v.speed * dt;
          if (v.mesh.position.z > v.max) v.mesh.position.z = v.min;
          if (v.mesh.position.z < v.min) v.mesh.position.z = v.max;
        }
      }

      // Traffic lights
      const lightPhase = Math.floor(t * 0.35) % 3;
      for (let i = 0; i < trafficLights.length; i++) {
        const tl = trafficLights[i];
        const p = (lightPhase + tl.offset) % 3;
        tl.mat.color.setHex(p === 0 ? 0x22c55e : p === 1 ? 0xfacc15 : 0xef4444);
      }

      // Helicopter patrol
      const hAng = t * 0.24;
      heliGroup.position.set(-30 + Math.cos(hAng) * 125, 70 + Math.sin(t * 1.4) * 2.2, -12 + Math.sin(hAng) * 72);
      heliGroup.rotation.y = -hAng;
      heliRotor.rotation.y += dt * 24;

      // Ferris wheel & windmills
      if (ferrisWheelRotor) ferrisWheelRotor.rotation.z += dt * 0.22;
      for (let i = 0; i < windmillRotors.length; i++) {
        windmillRotors[i].mesh.rotation.z -= dt * windmillRotors[i].speed;
      }

      // Village chimney smoke
      for (let i = 0; i < smokePuffs.length; i++) {
        const sp = smokePuffs[i];
        const cycle = (t * 0.28 + sp.phase) % 1;
        sp.mesh.position.set(
          sp.bx + Math.sin(t * 1.5 + sp.phase * 6) * 0.6 + cycle * 1.4,
          sp.by + cycle * 6.5,
          sp.bz + cycle * 0.8
        );
        sp.mesh.scale.setScalar(0.6 + cycle * 1.5);
        sp.mesh.material.opacity = (1 - cycle) * 0.5;
      }

      // Boats
      for (let i = 0; i < boats.length; i++) {
        const b = boats[i];
        b.mesh.position.y = b.baseY + Math.sin(t * 2.2 + b.phase) * 0.14;
        b.mesh.rotation.z = Math.sin(t * 1.7 + b.phase) * 0.04;
        if (b.moving) {
          b.mesh.position.z += b.speed * dt;
          if (b.mesh.position.z > 135) b.mesh.position.z = -125;
        }
      }

      // Central Park fountain
      for (let i = 0; i < fountainParticles.length; i++) {
        const fp = fountainParticles[i];
        const cycle = (t * fp.speed + fp.phase) % 1;
        const dist = cycle * 3.4;
        const height = 2.4 + Math.sin(cycle * Math.PI) * 3.2;
        fp.mesh.position.set(fp.cx + Math.cos(fp.angle) * dist, height, fp.cz + Math.sin(fp.angle) * dist);
      }

      // Aviation beacons
      for (let i = 0; i < beaconLights.length; i++) {
        const bl = beaconLights[i];
        bl.mesh.visible = Math.sin(t * 3.5 + bl.phase) > 0.25;
      }

      // Clouds
      for (let i = 0; i < clouds.length; i++) {
        const c = clouds[i];
        c.mesh.position.x += c.speed * dt;
        if (c.mesh.position.x > 320) c.mesh.position.x = -320;
      }
    }

    setTimeOfDay(opts.timeOfDay);

    return {
      root: cityGroup,
      setTimeOfDay,
      update,
      roadXs: roadXs.slice(),
      roadZs: roadZs.slice(),
      groundY: 0.09,
      landmarks: {
        downtownAvenue: { x: 5, y: 0.09, z: -10 },
        landmarkTower: { x: 5, y: 0.28, z: -29 },
        centralPark: { x: -33, y: 0.28, z: 9 },
        stadium: { x: -71, y: 0.28, z: -67 },
        villageCenter: { x: -190, y: 0.1, z: -10 }
      }
    };
  }

  global.createNeoVistaCity = createNeoVistaCity;
})(typeof window !== 'undefined' ? window : globalThis);
