/**
 * Roblox Character Studio — Core 3D Engine (Three.js r128+)
 * Shared builder used by all 70+ character presets in roblox_presets.js.
 *
 * Exposes:
 *   window.ROBLOX_ENGINE = { mkStd, bx, cy, sp, cone, torus, ROBLOX_FACES, ROBLOX_HATS }
 *   window.createRobloxCharacter(presetName, options)
 */
(function (global) {
  'use strict';

  const ROBLOX_FACES = {
    'Happy':      { eyes: 'round',  brows: 'raised',  mouth: 'smile' },
    'Laugh':      { eyes: 'happy',  brows: 'raised',  mouth: 'laugh' },
    'Big Grin':   { eyes: 'round',  brows: 'raised',  mouth: 'grin' },
    'Sad':        { eyes: 'round',  brows: 'sad',     mouth: 'frown' },
    'Cry':        { eyes: 'closed', brows: 'sad',     mouth: 'shout', tears: 1 },
    'Angry':      { eyes: 'round',  brows: 'angry',   mouth: 'frown' },
    'Rage':       { eyes: 'wide',   brows: 'angry',   mouth: 'shout' },
    'Surprised':  { eyes: 'wide',   brows: 'raised',  mouth: 'o' },
    'Wink':       { eyes: 'wink',   brows: 'raised',  mouth: 'smirk' },
    'Love':       { eyes: 'heart',  brows: 'none',    mouth: 'smile', blush: 1 },
    'Cool':       { eyes: 'shades', brows: 'none',    mouth: 'smirk' },
    'Scared':     { eyes: 'wide',   brows: 'worried', mouth: 'wavy',  sweat: 1 },
    'Sleepy':     { eyes: 'sleepy', brows: 'flat',    mouth: 'flat' },
    'Smirk':      { eyes: 'sleepy', brows: 'angry',   mouth: 'smirk' },
    'Tongue':     { eyes: 'happy',  brows: 'raised',  mouth: 'tongue' },
    'Dead':       { eyes: 'x',      brows: 'none',    mouth: 'flat' },
    'Starstruck': { eyes: 'star',   brows: 'raised',  mouth: 'grin' },
    'Shy':        { eyes: 'closed', brows: 'worried', mouth: 'cat',   blush: 1 },
    'Cute':       { eyes: 'round',  brows: 'none',    mouth: 'cat',   blush: 1 },
    'Neutral':    { eyes: 'dot',    brows: 'none',    mouth: 'smile' }
  };

  function mkStd(color, roughness, metalness) {
    return new THREE.MeshStandardMaterial({
      color: color,
      roughness: roughness == null ? 0.5 : roughness,
      metalness: metalness == null ? 0 : metalness
    });
  }

  function roundedBoxGeo(w, h, d, r) {
    const gm = new THREE.BoxGeometry(w, h, d, 6, 6, 6);
    const p = gm.attributes.position;
    const u = gm.attributes.uv;
    const nm = gm.attributes.normal;
    const v = new THREE.Vector3();
    const c = new THREE.Vector3();
    const ix = w / 2 - r;
    const iy = h / 2 - r;
    const iz = d / 2 - r;
    for (let i = 0; i < p.count; i++) {
      const z0 = p.getZ(i);
      v.set(p.getX(i), p.getY(i), z0);
      if (Math.abs(z0 - d / 2) < 1e-6) u.setXY(i, v.x / w + 0.5, v.y / h + 0.5);
      c.set(
        Math.max(-ix, Math.min(ix, v.x)),
        Math.max(-iy, Math.min(iy, v.y)),
        Math.max(-iz, Math.min(iz, v.z))
      );
      v.sub(c);
      if (v.lengthSq() > 1e-10) {
        v.setLength(r);
        nm.setXYZ(i, v.x / r, v.y / r, v.z / r);
      }
      p.setXYZ(i, c.x + v.x, c.y + v.y, c.z + v.z);
    }
    return gm;
  }

  function bx(w, h, d, mat, x, y, z, r) {
    const rr = r == null ? 0.05 : Math.min(r, w / 2.2, h / 2.2, d / 2.2);
    const o = new THREE.Mesh(roundedBoxGeo(w, h, d, rr), mat);
    o.position.set(x || 0, y || 0, z || 0);
    o.castShadow = true;
    o.receiveShadow = true;
    return o;
  }

  function cy(r, h, mat, x, y, z, seg) {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg || 14), mat);
    o.position.set(x || 0, y || 0, z || 0);
    o.castShadow = true;
    return o;
  }

  function sp(r, mat, x, y, z) {
    const o = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
    o.position.set(x || 0, y || 0, z || 0);
    o.castShadow = true;
    return o;
  }

  function cone(r, h, mat, x, y, z, seg) {
    const o = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 12), mat);
    o.position.set(x || 0, y || 0, z || 0);
    o.castShadow = true;
    return o;
  }

  function torus(r, tube, mat, x, y, z, arc) {
    const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 22, arc || Math.PI * 2), mat);
    o.position.set(x || 0, y || 0, z || 0);
    o.castShadow = true;
    return o;
  }

  function buildHat(hatG, style, M) {
    while (hatG.children.length) hatG.remove(hatG.children[0]);
    if (!style || style === 'none') return;

    if (style === 'hair') {
      hatG.add(bx(1.38, 0.38, 1.28, M.hair, 0, 0.1, 0, 0.1));
      hatG.add(bx(1.38, 1.0, 0.3, M.hair, 0, -0.4, -0.5, 0.08));
      hatG.add(bx(0.2, 0.6, 1.0, M.hair, -0.6, -0.2, 0, 0.06));
      hatG.add(bx(0.2, 0.6, 1.0, M.hair, 0.6, -0.2, 0, 0.06));
      hatG.add(bx(1.2, 0.18, 0.3, M.hair, 0, -0.1, 0.55, 0.06));
    } else if (style === 'longhair') {
      hatG.add(bx(1.42, 0.42, 1.32, M.hair, 0, 0.12, 0, 0.12));
      hatG.add(bx(1.42, 1.85, 0.34, M.hair, 0, -0.82, -0.52, 0.1));
      hatG.add(bx(0.26, 1.45, 0.72, M.hair, -0.64, -0.58, -0.15, 0.08));
      hatG.add(bx(0.26, 1.45, 0.72, M.hair, 0.64, -0.58, -0.15, 0.08));
      hatG.add(bx(1.24, 0.22, 0.28, M.hair, 0, -0.08, 0.56, 0.06));
    } else if (style === 'ponytail') {
      hatG.add(bx(1.38, 0.38, 1.28, M.hair, 0, 0.1, 0, 0.1));
      hatG.add(bx(1.36, 0.85, 0.28, M.hair, 0, -0.35, -0.5, 0.08));
      hatG.add(bx(0.45, 1.3, 0.42, M.hair, 0, -0.55, -0.82, 0.14));
      hatG.add(cy(0.26, 0.14, M.accent, 0, -0.05, -0.66));
    } else if (style === 'spiky') {
      hatG.add(bx(1.36, 0.3, 1.26, M.hair, 0, 0.06, 0, 0.08));
      [-0.42, 0, 0.42].forEach((x, idx) => {
        const c = cone(0.28, 0.65 + (idx === 1 ? 0.15 : 0), M.hair, x, 0.45, 0.1, 5);
        c.rotation.x = 0.18;
        hatG.add(c);
      });
      [-0.3, 0.3].forEach((x) => {
        const c = cone(0.26, 0.55, M.hair, x, 0.4, -0.32, 5);
        c.rotation.x = -0.2;
        hatG.add(c);
      });
    } else if (style === 'bun') {
      hatG.add(bx(1.38, 0.36, 1.28, M.hair, 0, 0.08, 0, 0.1));
      hatG.add(sp(0.44, M.hair, 0, 0.42, -0.38));
    } else if (style === 'bald_sides') {
      hatG.add(bx(1.38, 0.42, 0.32, M.hair, 0, -0.35, -0.5, 0.08));
      hatG.add(bx(0.22, 0.42, 0.9, M.hair, -0.62, -0.32, -0.08, 0.06));
      hatG.add(bx(0.22, 0.42, 0.9, M.hair, 0.62, -0.32, -0.08, 0.06));
    } else if (style === 'cap') {
      hatG.add(bx(1.42, 0.48, 1.32, M.accent, 0, 0.2, 0, 0.14));
      hatG.add(bx(1.22, 0.1, 0.78, M.accent, 0, 0.02, 0.88, 0.04));
    } else if (style === 'cap_back') {
      hatG.add(bx(1.42, 0.48, 1.32, M.accent, 0, 0.2, 0, 0.14));
      hatG.add(bx(1.22, 0.1, 0.78, M.accent, 0, 0.02, -0.88, 0.04));
    } else if (style === 'beanie') {
      hatG.add(bx(1.44, 0.52, 1.34, M.accent, 0, 0.22, 0, 0.2));
      hatG.add(bx(1.48, 0.18, 1.38, M.dark, 0, 0.02, 0, 0.06));
      hatG.add(sp(0.2, M.white, 0, 0.56, 0));
    } else if (style === 'turban') {
      hatG.add(cy(0.76, 0.58, M.accent, 0, 0.28, 0, 14));
      hatG.add(torus(0.68, 0.16, M.accent, 0, 0.18, 0));
      hatG.add(bx(0.22, 0.22, 0.08, M.gold, 0, 0.34, 0.74, 0.04));
    } else if (style === 'crown') {
      hatG.add(cy(0.58, 0.46, M.gold, 0, 0.23, 0, 6));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        hatG.add(cone(0.12, 0.35, M.gold, Math.sin(a) * 0.54, 0.62, Math.cos(a) * 0.54, 4));
      }
    } else if (style === 'tophat') {
      hatG.add(cy(0.95, 0.1, M.dark, 0, 0.04, 0));
      hatG.add(cy(0.64, 0.95, M.dark, 0, 0.54, 0));
      hatG.add(cy(0.66, 0.16, M.accent, 0, 0.18, 0));
    } else if (style === 'helmet') {
      hatG.add(bx(1.48, 0.62, 1.42, M.accent, 0, 0.24, 0, 0.25));
      hatG.add(bx(1.5, 0.14, 1.44, M.dark, 0, -0.04, 0, 0.05));
    } else if (style === 'headphones') {
      buildHat(hatG, 'hair', M);
      const band = torus(0.76, 0.07, M.accent, 0, -0.15, 0, Math.PI);
      hatG.add(band);
      hatG.add(bx(0.22, 0.52, 0.46, M.accent, -0.78, -0.55, 0, 0.08));
      hatG.add(bx(0.22, 0.52, 0.46, M.accent, 0.78, -0.55, 0, 0.08));
    } else if (style === 'ears') {
      buildHat(hatG, 'hair', M);
      [-0.45, 0.45].forEach((x) => hatG.add(cone(0.28, 0.6, M.accent, x, 0.42, 0, 4)));
    }
  }

  function createRobloxCharacter(presetName, options) {
    if (typeof THREE === 'undefined') {
      throw new Error('createRobloxCharacter requires Three.js (THREE) to be loaded first.');
    }
    const opts = Object.assign({
      scale: 0.46,
      face: null,
      position: null,
      rotationY: 0
    }, options || {});

    const M = {
      skin:   mkStd('#f4c27a', 0.5),
      shirt:  mkStd('#e2231a', 0.55),
      pants:  mkStd('#2b4a9a', 0.6),
      hair:   mkStd('#3a2412', 0.45),
      shoe:   mkStd('#222222', 0.5),
      accent: mkStd('#f59e0b', 0.45),
      gold:   mkStd('#ffcc33', 0.28, 0.8),
      silver: mkStd('#cfd5de', 0.28, 0.6),
      dark:   mkStd('#14161c', 0.5),
      white:  mkStd('#ffffff', 0.5)
    };

    const root = new THREE.Group();
    root.name = 'Roblox_' + (presetName || 'Normal');

    const hip = new THREE.Group();
    root.add(hip);

    const torso = new THREE.Group();
    torso.position.y = 3;
    hip.add(torso);
    torso.add(bx(2, 2, 1, M.shirt));
    torso.add(bx(2.03, 0.26, 1.03, M.dark, 0, -0.86, 0, 0.03));
    torso.add(bx(0.32, 0.19, 0.04, M.gold, 0, -0.86, 0.52, 0.02));
    const emb = bx(0.78, 0.78, 0.03, M.white, 0, 0.2, 0.51, 0.01);
    emb.rotation.z = Math.PI / 4;
    torso.add(emb);
    torso.add(bx(1.08, 0.1, 1.04, M.white, 0, 0.95, 0, 0.03));

    const headP = new THREE.Group();
    headP.position.y = 1;
    torso.add(headP);

    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const g = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 4;
    const faceM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 });
    const head = new THREE.Mesh(roundedBoxGeo(1.3, 1.2, 1.2, 0.1), [M.skin, M.skin, M.skin, M.skin, faceM, M.skin]);
    head.position.y = 0.6;
    head.castShadow = true;
    headP.add(head);

    const hatG = new THREE.Group();
    hatG.position.y = 1.2;
    headP.add(hatG);

    function makeArm(x) {
      const p = new THREE.Group();
      p.position.set(x * 2 / 3, 1, 0);
      p.add(bx(1, 1.4, 1, M.shirt, x / 3, -0.7, 0));
      p.add(bx(1.04, 0.12, 1.04, M.white, x / 3, -1.34, 0, 0.03));
      p.add(bx(1, 0.6, 1, M.skin, x / 3, -1.7, 0));
      torso.add(p);
      return p;
    }

    function makeLeg(x) {
      const p = new THREE.Group();
      p.position.set(x, 2, 0);
      p.add(bx(1, 1.6, 1, M.pants, 0, -0.8, 0));
      p.add(bx(1.04, 0.36, 1.12, M.shoe, 0, -1.76, 0.06, 0.1));
      p.add(bx(1.06, 0.1, 1.14, M.white, 0, -1.95, 0.06, 0.03));
      hip.add(p);
      return p;
    }

    const armL = makeArm(-1.5);
    const armR = makeArm(1.5);
    const legL = makeLeg(-0.5);
    const legR = makeLeg(0.5);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.5, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    root.add(shadow);

    let currentFace = ROBLOX_FACES.Happy;
    let extras = [];

    function drawFace(faceInput) {
      const f = typeof faceInput === 'string'
        ? (ROBLOX_FACES[faceInput] || ROBLOX_FACES.Happy)
        : Object.assign({}, ROBLOX_FACES.Happy, faceInput || {});
      currentFace = f;
      const D = '#1a1a1a';
      g.fillStyle = M.skin.color.getStyle();
      g.fillRect(0, 0, 256, 256);
      g.lineCap = g.lineJoin = 'round';

      if (f.blush) {
        const bl = (x, y) => {
          const r = g.createRadialGradient(x, y, 2, x, y, 26);
          r.addColorStop(0, 'rgba(255,80,105,.55)');
          r.addColorStop(1, 'rgba(255,80,105,0)');
          g.fillStyle = r;
          g.fillRect(x - 30, y - 30, 60, 60);
        };
        bl(56, 150); bl(200, 150);
      }

      function eye(x, y, k, s) {
        g.fillStyle = g.strokeStyle = D;
        g.lineWidth = 9;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        if (k === 'round') {
          g.beginPath(); g.ellipse(x, y, 14, 20, 0, 0, 7); g.fill();
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(x + 4, y - 8, 6, 0, 7); g.fill();
          g.beginPath(); g.arc(x - 4, y + 7, 3, 0, 7); g.fill();
        } else if (k === 'wide') {
          g.fillStyle = '#fff';
          g.beginPath(); g.ellipse(x, y, 24, 28, 0, 0, 7); g.fill();
          g.lineWidth = 5; g.stroke();
          g.fillStyle = D;
          g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill();
          g.fillStyle = '#fff';
          g.beginPath(); g.arc(x + 3, y - 4, 3.5, 0, 7); g.fill();
        } else if (k === 'happy') {
          g.beginPath(); g.arc(x, y + 10, 18, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
        } else if (k === 'closed') {
          g.beginPath(); g.arc(x, y - 8, 18, Math.PI * 0.15, Math.PI * 0.85); g.stroke();
        } else if (k === 'sleepy') {
          g.beginPath(); g.ellipse(x, y, 15, 17, 0, 0, Math.PI); g.fill();
          g.beginPath(); g.moveTo(x - 20, y); g.lineTo(x + 20, y); g.stroke();
        } else if (k === 'x') {
          g.beginPath(); g.moveTo(x - 15, y - 15); g.lineTo(x + 15, y + 15);
          g.moveTo(x + 15, y - 15); g.lineTo(x - 15, y + 15); g.stroke();
        } else if (k === 'heart') {
          g.fillStyle = '#e8284a'; g.font = 'bold 62px sans-serif'; g.fillText('\u2665', x, y);
        } else if (k === 'star') {
          g.fillStyle = '#ffb800'; g.font = 'bold 64px sans-serif'; g.fillText('\u2605', x, y);
        } else if (k === 'shades') {
          g.fillStyle = '#111'; g.fillRect(x - 30, y - 18, 60, 36);
          g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x - 22, y - 12, 16, 8);
          if (s < 0) { g.fillStyle = '#111'; g.fillRect(x + 28, y - 14, 24, 7); }
        } else if (k === 'glow_red') {
          g.fillStyle = '#ff1e38'; g.beginPath(); g.ellipse(x, y, 16, 12, 0, 0, 7); g.fill();
          g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
        } else if (k === 'dot') {
          g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
        }
      }

      [[88, 105, -1], [168, 105, 1]].forEach(([x, y, s], i) => {
        eye(x, y, f.eyes === 'wink' ? (i ? 'happy' : 'round') : f.eyes, s);
      });

      const B = { flat: [68, 0], angry: [66, 22], sad: [68, -22], raised: [50, 0], worried: [60, -12] }[f.brows];
      if (B) {
        g.strokeStyle = M.hair.color.getStyle();
        g.lineWidth = 11;
        [[88, -1], [168, 1]].forEach(([x, s]) => {
          g.beginPath();
          g.moveTo(x + s * 24, B[0] - B[1] / 2);
          g.lineTo(x - s * 24, B[0] + B[1] / 2);
          g.stroke();
        });
      }

      g.strokeStyle = D; g.fillStyle = D; g.lineWidth = 9;
      const arc = (cyPos, r, a, b) => { g.beginPath(); g.arc(128, cyPos, r, Math.PI * a, Math.PI * b); g.stroke(); };
      if (f.mouth === 'smile') arc(160, 38, 0.15, 0.85);
      else if (f.mouth === 'frown') arc(212, 36, 1.15, 1.85);
      else if (f.mouth === 'grin') { g.beginPath(); g.arc(128, 155, 46, 0, Math.PI); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 7; g.stroke(); }
      else if (f.mouth === 'laugh') { g.beginPath(); g.arc(128, 150, 52, 0, Math.PI); g.closePath(); g.fillStyle = '#3a0d12'; g.fill(); g.save(); g.clip(); g.fillStyle = '#ee5a74'; g.beginPath(); g.ellipse(128, 198, 24, 16, 0, 0, 7); g.fill(); g.restore(); g.lineWidth = 7; g.stroke(); }
      else if (f.mouth === 'o') { g.beginPath(); g.ellipse(128, 182, 17, 24, 0, 0, 7); g.fill(); }
      else if (f.mouth === 'shout') { g.beginPath(); g.ellipse(128, 184, 36, 30, 0, 0, 7); g.fillStyle = '#3a0d12'; g.fill(); g.fillStyle = '#fff'; g.fillRect(100, 158, 56, 10); }
      else if (f.mouth === 'tongue') { g.fillStyle = '#ff6a86'; g.beginPath(); g.ellipse(128, 200, 15, 19, 0, 0, 7); g.fill(); arc(160, 38, 0.15, 0.85); }
      else if (f.mouth === 'smirk') { g.beginPath(); g.moveTo(96, 188); g.quadraticCurveTo(140, 200, 168, 168); g.stroke(); }
      else if (f.mouth === 'flat') { g.beginPath(); g.moveTo(98, 186); g.lineTo(158, 186); g.stroke(); }
      else if (f.mouth === 'wavy') { g.beginPath(); g.moveTo(88, 186); g.quadraticCurveTo(102, 168, 116, 186); g.quadraticCurveTo(130, 204, 144, 186); g.quadraticCurveTo(154, 176, 168, 186); g.stroke(); }
      else if (f.mouth === 'cat') { g.lineWidth = 7; g.beginPath(); g.arc(114, 172, 14, 0, Math.PI); g.stroke(); g.beginPath(); g.arc(142, 172, 14, 0, Math.PI); g.stroke(); }

      if (f.tears) { g.fillStyle = '#4aa8ff'; [78, 178].forEach((x) => { g.beginPath(); g.ellipse(x, 152, 6, 24, 0, 0, 7); g.fill(); }); }
      if (f.sweat) { g.fillStyle = '#6cc8ff'; g.beginPath(); g.moveTo(212, 34); g.quadraticCurveTo(236, 68, 212, 82); g.quadraticCurveTo(188, 68, 212, 34); g.fill(); }
      tex.needsUpdate = true;
    }

    function applyAccessories(accList) {
      const X = (p, m) => { p.add(m); extras.push(m); return m; };
      (accList || []).forEach((a) => {
        if (a === 'glasses') {
          X(head, bx(0.46, 0.34, 0.08, M.dark, -0.3, 0.08, 0.62, 0.03));
          X(head, bx(0.46, 0.34, 0.08, M.dark, 0.3, 0.08, 0.62, 0.03));
          X(head, bx(0.2, 0.07, 0.06, M.dark, 0, 0.1, 0.62, 0.02));
        } else if (a === 'mustache') {
          X(head, bx(0.74, 0.14, 0.14, M.hair, 0, -0.22, 0.62, 0.04));
        } else if (a === 'beard') {
          X(head, bx(0.95, 0.52, 0.25, M.hair, 0, -0.52, 0.52, 0.1));
        } else if (a === 'tie') {
          X(torso, bx(0.22, 1.05, 0.05, M.accent, 0, 0.32, 0.53, 0.02));
        } else if (a === 'bowtie') {
          X(torso, bx(0.55, 0.22, 0.08, M.accent, 0, 0.82, 0.54, 0.04));
        } else if (a === 'badge') {
          X(torso, bx(0.3, 0.34, 0.04, M.gold, 0.54, 0.45, 0.52, 0.02));
        } else if (a === 'backpack') {
          X(torso, bx(1.45, 1.55, 0.58, M.accent, 0, 0.05, -0.78, 0.12));
          X(torso, bx(1.1, 0.55, 0.16, M.dark, 0, -0.3, -1.08, 0.06));
        } else if (a === 'cape') {
          X(torso, bx(1.9, 2.85, 0.1, M.accent, 0, -0.45, -0.58, 0.04));
        } else if (a === 'apron') {
          X(torso, bx(1.62, 1.65, 0.07, M.white, 0, -0.2, 0.53, 0.03));
        } else if (a === 'vest') {
          X(torso, bx(2.08, 1.65, 1.08, M.accent, 0, 0.05, 0, 0.05));
          X(torso, bx(2.1, 0.18, 1.1, M.silver, 0, -0.25, 0, 0.03));
        } else if (a === 'scarf') {
          X(torso, bx(1.55, 0.32, 1.22, M.accent, 0, 0.92, 0, 0.08));
          X(torso, bx(0.36, 0.95, 0.16, M.accent, 0.45, 0.38, 0.56, 0.05));
        } else if (a === 'stethoscope') {
          const st = torus(0.4, 0.045, M.dark, 0, 0.6, 0.53, Math.PI);
          st.rotation.z = Math.PI;
          X(torso, st);
          X(torso, bx(0.18, 0.18, 0.08, M.silver, 0, 0.16, 0.55, 0.04));
        } else if (a === 'medcross') {
          X(torso, bx(0.36, 0.11, 0.04, mkStd('#dc2626'), -0.56, 0.56, 0.52, 0.01));
          X(torso, bx(0.11, 0.36, 0.04, mkStd('#dc2626'), -0.56, 0.56, 0.52, 0.01));
        } else if (a === 'ninja_mask') {
          const b = mkStd('#101015', 0.6);
          X(head, bx(1.36, 0.62, 1.26, b, 0, -0.36, 0, 0.1));
          X(head, bx(1.38, 0.22, 1.28, b, 0, 0.52, 0, 0.08));
          X(head, bx(1.38, 0.16, 1.28, M.accent, 0, 0.38, 0, 0.04));
        } else if (a === 'katana') {
          const sw = new THREE.Group();
          sw.add(bx(0.12, 2.2, 0.06, M.silver, 0, 0, 0, 0.02));
          sw.add(bx(0.14, 0.5, 0.1, M.dark, 0, -1.2, 0, 0.03));
          sw.add(bx(0.4, 0.08, 0.14, M.gold, 0, -0.9, 0, 0.02));
          sw.position.set(0, 0.3, -0.62); sw.rotation.z = 0.7;
          X(torso, sw);
        } else if (a === 'boxing_gloves') {
          X(armL, sp(0.65, M.accent, -0.5, -1.85, 0.08));
          X(armR, sp(0.65, M.accent, 0.5, -1.85, 0.08));
        } else if (a === 'bat') {
          X(armR, cy(0.14, 2.4, mkStd('#c69253', 0.6), 0.52, -1.9, 0.7));
        } else if (a === 'staff') {
          X(armR, bx(0.12, 3.4, 0.12, mkStd('#6b4a2a'), 0.5, -1.5, 0.65, 0.03));
          X(armR, sp(0.24, new THREE.MeshStandardMaterial({ color: '#7dd3fc', emissive: '#38bdf8', emissiveIntensity: 0.8 }), 0.5, 0.35, 0.65));
        } else if (a === 'space_helmet') {
          const gl = new THREE.Mesh(
            new THREE.SphereGeometry(1.12, 20, 16),
            new THREE.MeshStandardMaterial({ color: '#9ad0ff', transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.3, depthWrite: false })
          );
          gl.position.y = 0.6;
          X(headP, gl);
          X(torso, bx(1.48, 1.75, 0.68, M.silver, 0, -0.1, -0.84, 0.12));
        } else if (a === 'eyepatch') {
          X(head, bx(0.36, 0.26, 0.05, M.dark, -0.22, 0.1, 0.62, 0.02));
          X(head, bx(1.34, 0.06, 1.24, M.dark, 0, 0.28, 0, 0.02));
        } else if (a === 'horns') {
          [-0.4, 0.4].forEach((x) => X(hatG, cone(0.18, 0.65, M.accent, x, 0.45, 0.1, 6)));
        } else if (a === 'antenna') {
          [-0.36, 0.36].forEach((x) => {
            X(hatG, cy(0.05, 0.65, M.skin, x, 0.38, 0));
            X(hatG, sp(0.15, M.accent, x, 0.72, 0));
          });
        } else if (a === 'clown_nose') {
          X(head, sp(0.16, mkStd('#ef4444'), 0, -0.05, 0.66));
        } else if (a === 'oxygen_tank') {
          X(torso, cy(0.32, 1.5, M.silver, 0.42, 0, -0.78));
          X(torso, cy(0.32, 1.5, M.silver, -0.42, 0, -0.78));
        } else if (a === 'armor_plate') {
          X(torso, bx(2.12, 1.45, 1.14, M.silver, 0, 0.25, 0, 0.08));
          X(armL, bx(1.12, 0.5, 1.12, M.silver, -0.5, -0.2, 0, 0.08));
          X(armR, bx(1.12, 0.5, 1.12, M.silver, 0.5, -0.2, 0, 0.08));
        } else if (a === 'gold_chain') {
          const ch = torus(0.42, 0.055, M.gold, 0, 0.58, 0.52, Math.PI);
          ch.rotation.z = Math.PI;
          X(torso, ch);
        } else if (a === 'chef_hat') {
          X(hatG, cy(0.55, 0.5, M.white, 0, 0.25, 0));
          const pf = sp(0.68, M.white, 0, 0.82, 0); pf.scale.y = 0.8; X(hatG, pf);
        } else if (a === 'wizard_hat') {
          X(hatG, cone(0.75, 1.7, M.accent, 0, 0.85, 0, 14));
          X(hatG, cy(1.0, 0.08, M.accent, 0, 0.02, 0));
          X(hatG, cy(0.72, 0.14, M.gold, 0, 0.2, 0));
        } else if (a === 'police_hat') {
          X(hatG, bx(1.45, 0.4, 1.35, M.pants, 0, 0.2, 0, 0.12));
          X(hatG, bx(1.2, 0.07, 0.6, M.dark, 0, 0.03, 0.85, 0.03));
          X(hatG, bx(0.3, 0.3, 0.03, M.gold, 0, 0.22, 0.7, 0.02));
        } else if (a === 'santa_hat') {
          X(hatG, cy(0.72, 0.22, M.white, 0, 0.1, 0));
          const c = cone(0.66, 1.25, mkStd('#dc2626'), 0, 0.75, -0.1, 12);
          c.rotation.x = -0.22;
          X(hatG, c);
          X(hatG, sp(0.22, M.white, 0, 1.35, -0.28));
        } else if (a === 'headphones') {
          const band = torus(0.76, 0.07, M.accent, 0, 0.95, 0, Math.PI);
          X(head, band);
          X(head, bx(0.22, 0.52, 0.46, M.accent, -0.78, 0.05, 0, 0.08));
          X(head, bx(0.22, 0.52, 0.46, M.accent, 0.78, 0.05, 0, 0.08));
        } else if (a === 'hood') {
          X(head, bx(1.46, 1.34, 1.32, M.shirt, 0, 0.04, -0.1, 0.14));
        }
      });
    }

    function setPreset(name) {
      const presets = global.ROBLOX_PRESETS || {};
      const p = presets[name] || presets.Normal || {
        c: ['#f4c27a', '#e2231a', '#2b4a9a', '#3a2412', '#222222', '#f59e0b'],
        hat: 'hair',
        acc: [],
        face: 'Happy'
      };
      extras.forEach((m) => m.parent && m.parent.remove(m));
      extras = [];
      const keys = ['skin', 'shirt', 'pants', 'hair', 'shoe', 'accent'];
      keys.forEach((k, i) => { if (p.c[i]) M[k].color.set(p.c[i]); });
      emb.visible = !!p.emb;
      buildHat(hatG, p.hat || 'none', M);
      applyAccessories(p.acc || []);
      drawFace(opts.face || p.face || 'Happy');
    }

    function resetPose() {
      [armL, armR, legL, legR, torso, headP, hip].forEach((o) => o.rotation.set(0, 0, 0));
      hip.position.set(0, 0, 0);
      torso.position.set(0, 3, 0);
      shadow.scale.setScalar(1);
    }

    function pose(action, t) {
      const sn = Math.sin;
      const PI = Math.PI;
      resetPose();
      if (action === 'Idle') {
        torso.position.y = 3 + sn(t * 2) * 0.04;
        armL.rotation.z = -0.07; armR.rotation.z = 0.07;
        headP.rotation.y = sn(t * 0.8) * 0.15;
      } else if (action === 'Walk') {
        const a = sn(t * 6) * 0.55;
        armL.rotation.x = a; armR.rotation.x = -a;
        legL.rotation.x = -a; legR.rotation.x = a;
        hip.position.y = Math.abs(sn(t * 6)) * 0.12;
        torso.rotation.y = sn(t * 6) * 0.08;
      } else if (action === 'Run') {
        const w = t * 11, a = sn(w) * 0.8;
        armL.rotation.x = a * 1.2; armR.rotation.x = -a * 1.2;
        armL.rotation.z = -0.15; armR.rotation.z = 0.15;
        legL.rotation.x = -a * 1.2; legR.rotation.x = a * 1.2;
        hip.rotation.x = 0.22; hip.position.y = Math.abs(sn(w)) * 0.4;
      } else if (action === 'Jump') {
        const u = (t % 1.4) / 1.4, k = sn(Math.min(u / 0.8, 1) * PI);
        hip.position.y = k * 2.5;
        armL.rotation.z = -k * 2.3; armR.rotation.z = k * 2.3;
        legL.rotation.x = -k * 0.5; legR.rotation.x = k * 0.3;
      } else if (action === 'Wave') {
        armR.rotation.x = -2.6; armR.rotation.z = 0.3 + sn(t * 9) * 0.4;
        armL.rotation.z = -0.07;
        headP.rotation.z = sn(t * 2) * 0.06;
      } else if (action === 'Dance') {
        const b = sn(t * 8);
        hip.position.y = Math.abs(b) * 0.3; hip.rotation.y = sn(t * 4) * 0.5;
        armR.rotation.x = -2.3 + b * 0.5; armL.rotation.x = -2.3 - b * 0.5;
        armR.rotation.z = 0.35; armL.rotation.z = -0.35;
        legL.rotation.x = sn(t * 4) * 0.5; legR.rotation.x = -sn(t * 4) * 0.5;
      }
      shadow.scale.setScalar(Math.max(0.4, 1 - hip.position.y * 0.12));
    }

    setPreset(presetName || 'Normal');
    root.scale.setScalar(opts.scale);
    if (opts.position) root.position.set(opts.position.x || 0, opts.position.y || 0, opts.position.z || 0);
    root.rotation.y = opts.rotationY || 0;

    return {
      root,
      materials: M,
      parts: { hip, torso, headP, head, hatG, armL, armR, legL, legR, shadow },
      setPreset,
      setFace: drawFace,
      setHat: (style) => buildHat(hatG, style, M),
      resetPose,
      pose
    };
  }

  global.ROBLOX_FACES = ROBLOX_FACES;
  global.ROBLOX_ENGINE = { mkStd, bx, cy, sp, cone, torus, buildHat };
  global.createRobloxCharacter = createRobloxCharacter;
})(typeof window !== 'undefined' ? window : globalThis);
