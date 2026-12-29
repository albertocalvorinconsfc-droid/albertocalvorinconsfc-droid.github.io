window.FC27_3D = (() => {
  'use strict';

  // Pitch dimensions in 3D meters (scaled for crisp, exciting arcade-sim gameplay)
  const PITCH_W = 54; // X: -27 .. +27 (goals at X = +-27)
  const PITCH_H = 34; // Z: -17 .. +17
  const GOAL_W = 7.4; // Z: -3.7 .. +3.7
  const GOAL_H = 2.9;
  const BALL_R = 0.29; // Compact, realistic match ball radius

  const WEATHER_MODES = [
    { id: 'night', label: 'NOCHE',  sky: 0x091628, fogNear: 60, fogFar: 148, hemiSky: 0xdbeafe, hemiGround: 0x102d1c, hemiInt: 0.85, sunCol: 0xfffdf5, sunInt: 1.15, fillInt: 0.42, glowOp: 1.0,  pitchTint: 0xffffff, pitchRough: 0.86, damp: 0.82, foulSlip: 0.00 },
    { id: 'sunny', label: 'SOL',    sky: 0x5aa9e6, fogNear: 82, fogFar: 185, hemiSky: 0xe0f2fe, hemiGround: 0x226938, hemiInt: 1.05, sunCol: 0xfff7dd, sunInt: 1.42, fillInt: 0.50, glowOp: 0.12, pitchTint: 0xf7fff0, pitchRough: 0.88, damp: 0.81, foulSlip: 0.00 },
    { id: 'rain',  label: 'LLUVIA', sky: 0x243447, fogNear: 36, fogFar: 108, hemiSky: 0x94a3b8, hemiGround: 0x0d2618, hemiInt: 0.78, sunCol: 0xcbd5e1, sunInt: 0.82, fillInt: 0.36, glowOp: 0.92, pitchTint: 0xb7d1c4, pitchRough: 0.42, damp: 0.88, foulSlip: 0.06 },
    { id: 'snow',  label: 'NIEVE',  sky: 0x7b93ab, fogNear: 30, fogFar: 98,  hemiSky: 0xe2e8f0, hemiGround: 0x3b5949, hemiInt: 0.95, sunCol: 0xf1f5f9, sunInt: 0.92, fillInt: 0.45, glowOp: 0.65, pitchTint: 0xdceae4, pitchRough: 0.94, damp: 0.75, foulSlip: 0.05 },
    { id: 'fog',   label: 'NIEBLA', sky: 0x5b6e80, fogNear: 15, fogFar: 62,  hemiSky: 0xcbd5e1, hemiGround: 0x1e3a2d, hemiInt: 0.86, sunCol: 0xe2e8f0, sunInt: 0.78, fillInt: 0.38, glowOp: 0.78, pitchTint: 0xd4e2dc, pitchRough: 0.84, damp: 0.82, foulSlip: 0.02 }
  ];
  const WEATHER_MAP = Object.fromEntries(WEATHER_MODES.map(w => [w.id, w]));

  function resolveGKAttributes(ovr, rawStats) {
    const base = Math.max(68, Math.min(98, Number(ovr) || 82));
    if (Array.isArray(rawStats) && rawStats.length >= 6) {
      return {
        ovr: base,
        div: Math.max(65, Math.min(99, Number(rawStats[0]) || base)),
        han: Math.max(65, Math.min(99, Number(rawStats[1]) || base - 1)),
        ref: Math.max(65, Math.min(99, Number(rawStats[3]) || base + 1)),
        pos: Math.max(65, Math.min(99, Number(rawStats[5]) || base))
      };
    }
    return {
      ovr: base,
      div: Math.min(99, base + 1),
      han: Math.max(65, base - 1),
      ref: Math.min(99, base + 2),
      pos: base
    };
  }

  // GK / Penalty 3D Zone Coordinates (inside goal at Z = -14 in Goal3DEngine)
  const GOAL_ZONES = {
    tl: { x: -2.45, y: 2.25, label: 'Escuadra Izq.' },
    tc: { x: 0.0,   y: 2.35, label: 'Arriba Centro' },
    tr: { x: 2.45,  y: 2.25, label: 'Escuadra Der.' },
    bl: { x: -2.5,  y: 0.65, label: 'Raso Izq.' },
    bc: { x: 0.0,   y: 0.65, label: 'Centro Bajo' },
    br: { x: 2.5,   y: 0.65, label: 'Raso Der.' }
  };

  const CAMERA_MODES = [
    { id: 'tv',      label: 'TV' },
    { id: 'dynamic', label: 'Dinámica' },
    { id: 'pro',     label: 'Jugador' },
    { id: 'top',     label: 'Táctica' }
  ];

  // ==============================================================
  // PROCEDURAL HIGH-RES REALISTIC TEXTURES (ZERO EXTERNAL ASSETS)
  // ==============================================================
  function makePitchTexture(anisotropy = 8) {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 1280;
    const ctx = c.getContext('2d');

    // Base rich stadium turf + alternating mowed bands
    const stripes = 16;
    const stripeW = c.width / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#186b35' : '#1d7d3f';
      ctx.fillRect(i * stripeW, 0, stripeW + 2, c.height);
    }

    // Subtle horizontal cross-mow bands for authentic broadcast grass sheen
    const hStripes = 10;
    const hStripeH = c.height / hStripes;
    for (let j = 0; j < hStripes; j++) {
      ctx.fillStyle = j % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.032)';
      ctx.fillRect(0, j * hStripeH, c.width, hStripeH);
    }

    // Deterministic fine grass blade texture (fast stipple)
    let seed = 1337;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < 16000; i++) {
      const gx = rand() * c.width;
      const gy = rand() * c.height;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(200,255,140,0.045)' : 'rgba(4,28,12,0.065)';
      ctx.fillRect(gx, gy, 3 + rand() * 3, 2);
    }

    // Subtle realistic turf wear inside 6-yard goalmouths and penalty spots
    const m = 64;
    const playW = c.width - m * 2;
    const playH = c.height - m * 2;
    const cy = c.height / 2;

    const addWear = (x, y, rx, ry, alpha) => {
      const g = ctx.createRadialGradient(x, y, 4, x, y, rx);
      g.addColorStop(0, `rgba(118, 98, 56, ${alpha})`);
      g.addColorStop(1, 'rgba(118, 98, 56, 0)');
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    addWear(m + 42, cy, 85, 110, 0.24);
    addWear(c.width - m - 42, cy, 85, 110, 0.24);
    addWear(m + 205, cy, 34, 34, 0.18);
    addWear(c.width - m - 205, cy, 34, 34, 0.18);

    // Outer darker perimeter turf border
    ctx.fillStyle = 'rgba(7, 36, 18, 0.36)';
    ctx.fillRect(0, 0, c.width, m);
    ctx.fillRect(0, c.height - m, c.width, m);
    ctx.fillRect(0, 0, m, c.height);
    ctx.fillRect(c.width - m, 0, m, c.height);

    // Regulation crisp chalk pitch markings
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 7;

    // Touchlines & goal lines
    ctx.strokeRect(m, m, playW, playH);

    // Halfway line + center circle + center spot
    ctx.beginPath();
    ctx.moveTo(c.width / 2, m);
    ctx.lineTo(c.width / 2, c.height - m);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(c.width / 2, cy, 152, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(c.width / 2, cy, 11, 0, Math.PI * 2);
    ctx.fill();

    // Penalty areas (18-yard) & goal areas (6-yard)
    const penW = 296;
    const penH = 588;
    const boxW = 104;
    const boxH = 282;
    const penSpot = 204;

    ctx.strokeRect(m, cy - penH / 2, penW, penH);
    ctx.strokeRect(m, cy - boxH / 2, boxW, boxH);
    ctx.strokeRect(c.width - m - penW, cy - penH / 2, penW, penH);
    ctx.strokeRect(c.width - m - boxW, cy - boxH / 2, boxW, boxH);

    // Penalty spots
    ctx.beginPath();
    ctx.arc(m + penSpot, cy, 9, 0, Math.PI * 2);
    ctx.arc(c.width - m - penSpot, cy, 9, 0, Math.PI * 2);
    ctx.fill();

    // Penalty arcs (medias lunas) cleanly clipped outside the 18-yard box
    const arcR = 148;
    const arcAngle = Math.acos((penW - penSpot) / arcR);
    ctx.beginPath();
    ctx.arc(m + penSpot, cy, arcR, -arcAngle, arcAngle);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c.width - m - penSpot, cy, arcR, Math.PI - arcAngle, Math.PI + arcAngle);
    ctx.stroke();

    // 4 Corner arcs
    const cR = 34;
    ctx.beginPath(); ctx.arc(m, m, cR, 0, Math.PI / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(m, c.height - m, cR, -Math.PI / 2, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(c.width - m, m, cR, Math.PI / 2, Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(c.width - m, c.height - m, cR, Math.PI, Math.PI * 1.5); ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = anisotropy;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeBallTexture(winter = false) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = winter ? '#ff6a00' : '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = winter ? '#fed7aa' : '#cbd5e1';
    ctx.lineWidth = 3;
    for (let y = 24; y < 256; y += 52) {
      for (let x = 24; x < 256; x += 52) {
        const px = x + ((Math.floor(y / 52)) % 2) * 24;
        ctx.fillStyle = winter ? '#1e293b' : '#0f172a';
        ctx.beginPath();
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2 - Math.PI / 2;
          const vx = px + Math.cos(ang) * 14;
          const vy = y + Math.sin(ang) * 14;
          if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    // Volt FC27 accent stripe
    ctx.strokeStyle = winter ? '#fef08a' : '#c8ff00';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 128); ctx.lineTo(256, 128);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeLedBoardTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 64;
    const ctx = c.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 1024, 0);
    grad.addColorStop(0, '#071326');
    grad.addColorStop(0.25, '#0f2347');
    grad.addColorStop(0.5, '#071326');
    grad.addColorStop(0.75, '#11294f');
    grad.addColorStop(1, '#071326');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 64);

    ctx.fillStyle = '#c8ff00';
    ctx.fillRect(0, 0, 1024, 5);
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(0, 59, 1024, 5);

    ctx.font = '800 22px system-ui,sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    const slogans = ['FC 27 PRO', '5 GRANDES LIGAS', 'CHAMPIONS', 'FAIR PLAY'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#c8ff00' : '#f8fafc';
      ctx.fillText(slogans[i], 128 + i * 256, 33, 224);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function makeNetTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 128, 128);
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
    ctx.lineWidth = 3;
    const step = 16;
    for (let i = 0; i <= 128; i += step) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    return tex;
  }

  function makeFloodlightGlowTexture() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.28, 'rgba(219, 244, 255, 0.55)');
    g.addColorStop(0.65, 'rgba(160, 218, 255, 0.16)');
    g.addColorStop(1, 'rgba(160, 218, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  function makeNumberTexture(number, color = '#ffffff') {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = color;
    ctx.font = '900 46px system-ui,sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(number || 7), 32, 34);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  // ==============================================================
  // 3D GLB CHARACTER ASSET LOADER, KIT TINTING & ANIMATION HELPER
  // ==============================================================
  const GLB_CACHE = {
    footballer: null,
    goalkeeper: null,
    loading: null,
    failed: false
  };
  const KIT_TEX_CACHE = new Map();

  function preloadGLBs() {
    if (GLB_CACHE.loading) return GLB_CACHE.loading;
    if (typeof THREE === 'undefined' || !THREE.GLTFLoader || !THREE.SkeletonUtils) {
      GLB_CACHE.failed = true;
      return Promise.resolve(GLB_CACHE);
    }
    const loader = new THREE.GLTFLoader();
    const loadOne = (url) => new Promise((resolve) => {
      loader.load(url, (gltf) => resolve(gltf), undefined, () => resolve(null));
    });
    GLB_CACHE.loading = Promise.all([
      loadOne('assets/footballer.glb'),
      loadOne('assets/goalkeeper.glb')
    ]).then(([fb, gk]) => {
      GLB_CACHE.footballer = fb;
      GLB_CACHE.goalkeeper = gk;
      if (!fb && !gk) GLB_CACHE.failed = true;
      return GLB_CACHE;
    });
    return GLB_CACHE.loading;
  }

  if (typeof window !== 'undefined') {
    setTimeout(() => { preloadGLBs(); }, 40);
  }

  function getTintedKitTexture(modelKey, sourceTex, shirtHex, shortsHex) {
    if (!sourceTex || !sourceTex.image) return sourceTex;
    const sHex = (shirtHex || '#ffffff').toLowerCase();
    const shHex = (shortsHex || '#1e293b').toLowerCase();
    const cacheKey = `${modelKey}|${sHex}|${shHex}`;
    if (KIT_TEX_CACHE.has(cacheKey)) return KIT_TEX_CACHE.get(cacheKey);

    const img = sourceTex.image;
    const w = img.width || 512;
    const h = img.height || 512;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);

    const shirtCol = new THREE.Color(sHex);
    const shortsCol = new THREE.Color(shHex);
    const sR = shirtCol.r * 255, sG = shirtCol.g * 255, sB = shirtCol.b * 255;
    const shR = shortsCol.r * 255, shG = shortsCol.g * 255, shB = shortsCol.b * 255;

    try {
      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;
      if (modelKey === 'footballer') {
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const spread = maxC - minC;
          if (minC >= 152 && spread <= 38) {
            const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const boost = 1.04;
            d[i]     = Math.min(255, Math.round(sR * lum * boost));
            d[i + 1] = Math.min(255, Math.round(sG * lum * boost));
            d[i + 2] = Math.min(255, Math.round(sB * lum * boost));
          } else if (minC >= 80 && maxC <= 156 && spread <= 22) {
            const lum = Math.min(1.12, (0.299 * r + 0.587 * g + 0.114 * b) / 138);
            d[i]     = Math.min(255, Math.round(shR * lum));
            d[i + 1] = Math.min(255, Math.round(shG * lum));
            d[i + 2] = Math.min(255, Math.round(shB * lum));
          }
        }
      } else if (modelKey === 'goalkeeper') {
        const isDefaultGreen = (sG >= sR + 20 && sG >= sB + 15) || sHex === '#c8ff00' || sHex === '#22c55e' || sHex === '#10b981';
        if (!isDefaultGreen) {
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2];
            if (g > r + 16 && g > b + 10 && r < 142) {
              const lum = Math.min(1.18, g / 185);
              d[i]     = Math.min(255, Math.round(sR * lum));
              d[i + 1] = Math.min(255, Math.round(sG * lum));
              d[i + 2] = Math.min(255, Math.round(sB * lum));
            }
          }
        }
      }
      ctx.putImageData(imgData, 0, 0);
    } catch (e) {
      return sourceTex;
    }

    const outTex = new THREE.CanvasTexture(c);
    outTex.flipY = sourceTex.flipY;
    if (THREE.sRGBEncoding) outTex.encoding = THREE.sRGBEncoding;
    outTex.needsUpdate = true;
    KIT_TEX_CACHE.set(cacheKey, outTex);
    return outTex;
  }

  function attachGLBToPlayerGroup(group, shirtHex, shortsHex, isGK) {
    const modelKey = isGK ? 'goalkeeper' : 'footballer';
    const gltf = GLB_CACHE[modelKey];
    if (!gltf || !THREE.SkeletonUtils || group.userData.glbReady) return false;

    const clone = THREE.SkeletonUtils.clone(gltf.scene);
    clone.rotation.y = -Math.PI / 2;
    const scale = isGK ? 2.34 : 2.26;
    clone.scale.set(scale, scale, scale);
    clone.position.y = 0;

    clone.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = false;
        if (obj.material) {
          const mat = obj.material.clone();
          if (mat.map) {
            mat.map = getTintedKitTexture(modelKey, mat.map, shirtHex, shortsHex);
          }
          mat.roughness = Math.max(0.45, mat.roughness || 0.65);
          mat.metalness = Math.min(0.15, mat.metalness || 0.05);
          obj.material = mat;
        }
      }
    });

    const mixer = new THREE.AnimationMixer(clone);
    const actions = {};
    (gltf.animations || []).forEach((clip) => {
      const act = mixer.clipAction(clip);
      const name = clip.name.toLowerCase();
      if (name === 'idle') {
        actions.idle = act;
      } else if (name === 'run') {
        actions.run = act;
      } else if (name.includes('pass') || name.includes('kick')) {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = false;
        actions.kick = act;
      } else if (name.includes('save')) {
        act.setLoop(THREE.LoopOnce, 1);
        act.clampWhenFinished = false;
        actions.save = act;
      }
    });

    const startAct = actions.idle || actions.run;
    if (startAct) {
      startAct.enabled = true;
      startAct.setEffectiveWeight(1);
      startAct.reset().play();
      group.userData.activeAnim = startAct === actions.idle ? 'idle' : 'run';
    }

    if (group.userData.fallbackBody) {
      group.userData.fallbackBody.visible = false;
    }
    group.add(clone);
    group.userData.glbReady = true;
    group.userData.glbRoot = clone;
    group.userData.mixer = mixer;
    group.userData.actions = actions;
    group.userData.actionLock = 0;
    return true;
  }

  function transitionGLBAction(ud, nextName, fadeSec, timeScale = 1) {
    const actions = ud.actions || {};
    const next = actions[nextName];
    if (!next) return;
    const prev = ud.activeAnim ? actions[ud.activeAnim] : null;
    if (prev && prev !== next) {
      if (prev.loop === THREE.LoopOnce && !prev.isRunning()) {
        prev.stop();
      } else {
        prev.fadeOut(fadeSec);
      }
    }
    next.stopFading();
    next.enabled = true;
    next.setEffectiveTimeScale(timeScale);
    next.setEffectiveWeight(1);
    next.reset().fadeIn(fadeSec).play();
    ud.activeAnim = nextName;
  }

  function resetPlayerGLBAnim(group) {
    if (!group || !group.userData) return;
    const ud = group.userData;
    group.position.y = 0;
    group.rotation.x = 0;
    group.rotation.z = 0;
    if (ud.legL) ud.legL.rotation.x = 0;
    if (ud.legR) ud.legR.rotation.x = 0;
    if (ud.armL) ud.armL.rotation.x = 0;
    if (ud.armR) ud.armR.rotation.x = 0;
    if (!ud.glbReady || !ud.mixer || !ud.actions) return;
    ud.actionLock = 0;
    Object.values(ud.actions).forEach(act => {
      if (act) { act.stop(); act.setEffectiveWeight(0); }
    });
    const baseName = ud.actions.idle ? 'idle' : (ud.actions.run ? 'run' : null);
    if (baseName) {
      const act = ud.actions[baseName];
      act.enabled = true;
      act.setEffectiveTimeScale(1);
      act.setEffectiveWeight(1);
      act.reset().play();
      ud.activeAnim = baseName;
      ud.mixer.update(0.001);
    }
  }

  function lerpAngle(current, target, alpha) {
    if (!Number.isFinite(current)) return Number.isFinite(target) ? target : 0;
    if (!Number.isFinite(target)) return current;
    let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return current + diff * alpha;
  }

  function updatePlayerGLBAnim(group, dt, speed, triggerKick, triggerSave) {
    const ud = group.userData;
    if (!ud || !ud.glbReady || !ud.mixer) return false;
    const actions = ud.actions || {};
    if (ud.actionLock > 0) ud.actionLock = Math.max(0, ud.actionLock - dt);

    if (triggerSave && actions.save) {
      if (ud.activeAnim !== 'save') {
        transitionGLBAction(ud, 'save', 0.08, 1.45);
        ud.actionLock = 0.48;
      }
    } else if (triggerKick && actions.kick) {
      if (ud.activeAnim !== 'kick') {
        transitionGLBAction(ud, 'kick', 0.07, 1.65);
        ud.actionLock = 0.36;
      }
    } else if (ud.actionLock <= 0) {
      const desired = speed > 0.65 ? 'run' : 'idle';
      if (ud.activeAnim !== desired && actions[desired]) {
        transitionGLBAction(ud, desired, 0.14, 1);
      }
      if (desired === 'run' && actions.run) {
        actions.run.setEffectiveTimeScale(Math.max(0.75, Math.min(1.65, speed / 7.2)));
      }
    }

    ud.mixer.update(dt);
    return true;
  }

  // ==============================================================
  // REALISTIC 3D GOAL & STADIUM BUILDERS
  // ==============================================================
  function buildGoalMesh(facingDir) {
    const g = new THREE.Group();
    const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.18 });
    const braceMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.35 });
    const netTex = makeNetTexture();
    const netMat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });
    const sideNetTex = netTex.clone();
    sideNetTex.needsUpdate = true;
    sideNetTex.repeat.set(1.5, 2);
    const sideNetMat = new THREE.MeshBasicMaterial({ map: sideNetTex, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false });

    const postGeo = new THREE.CylinderGeometry(0.095, 0.095, GOAL_H, 12);
    const barGeo = new THREE.CylinderGeometry(0.095, 0.095, GOAL_W + 0.19, 12);

    const p1 = new THREE.Mesh(postGeo, postMat);
    p1.position.set(0, GOAL_H / 2, -GOAL_W / 2);
    p1.castShadow = true;
    const p2 = new THREE.Mesh(postGeo, postMat);
    p2.position.set(0, GOAL_H / 2, GOAL_W / 2);
    p2.castShadow = true;
    const bar = new THREE.Mesh(barGeo, postMat);
    bar.rotation.x = Math.PI / 2;
    bar.position.set(0, GOAL_H, 0);
    bar.castShadow = true;
    g.add(p1, p2, bar);

    const depth = 2.4 * facingDir;
    const absD = Math.abs(depth);

    // Rear angled stanchions + ground frame bar
    const stanchionGeo = new THREE.CylinderGeometry(0.045, 0.045, GOAL_H + 0.2, 8);
    [-GOAL_W / 2, GOAL_W / 2].forEach((zPos) => {
      const topArm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, absD, 8), braceMat);
      topArm.rotation.z = Math.PI / 2;
      topArm.position.set(depth / 2, GOAL_H, zPos);
      const backPole = new THREE.Mesh(stanchionGeo, braceMat);
      backPole.position.set(depth, GOAL_H / 2, zPos);
      const botArm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, absD, 8), braceMat);
      botArm.rotation.z = Math.PI / 2;
      botArm.position.set(depth / 2, 0.06, zPos);
      g.add(topArm, backPole, botArm);
    });
    const backBottomBar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, GOAL_W, 8), braceMat);
    backBottomBar.rotation.x = Math.PI / 2;
    backBottomBar.position.set(depth, 0.06, 0);
    g.add(backBottomBar);

    // 4-sided realistic net (back, top, left side, right side)
    const backNet = new THREE.Mesh(new THREE.PlaneGeometry(GOAL_W, GOAL_H), netMat);
    backNet.position.set(depth, GOAL_H / 2, 0);
    backNet.rotation.y = Math.PI / 2;

    const topNet = new THREE.Mesh(new THREE.PlaneGeometry(absD, GOAL_W), sideNetMat);
    topNet.position.set(depth / 2, GOAL_H, 0);
    topNet.rotation.x = Math.PI / 2;

    const leftNet = new THREE.Mesh(new THREE.PlaneGeometry(absD, GOAL_H), sideNetMat);
    leftNet.position.set(depth / 2, GOAL_H / 2, -GOAL_W / 2);

    const rightNet = new THREE.Mesh(new THREE.PlaneGeometry(absD, GOAL_H), sideNetMat);
    rightNet.position.set(depth / 2, GOAL_H / 2, GOAL_W / 2);

    g.add(backNet, topNet, leftNet, rightNet);
    return g;
  }

  function buildPlayerMesh(shirtHex, shortsHex, isUserStar = false, isGK = false, number = 7) {
    const group = new THREE.Group();
    group.rotation.order = 'YXZ';
    const shirtColor = new THREE.Color(shirtHex || '#c8ff00');
    const shortsColor = new THREE.Color(shortsHex || '#111827');
    const shirtLum = shirtColor.r * 0.299 + shirtColor.g * 0.587 + shirtColor.b * 0.114;
    const numColor = shirtLum > 0.62 ? '#0f172a' : '#ffffff';
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe8be90, roughness: 0.68 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.5 });
    const shortsMat = new THREE.MeshStandardMaterial({ color: shortsColor, roughness: 0.62 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
    const sockMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.65 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.32, metalness: 0.2 });
    const cleatAccentMat = new THREE.MeshStandardMaterial({ color: 0xc8ff00, roughness: 0.4 });
    const collarMat = new THREE.MeshStandardMaterial({ color: shortsColor, roughness: 0.55 });

    // Ground indicator ring (controlled player)
    const ringGeo = new THREE.RingGeometry(0.64, 0.90, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: isUserStar ? 0xc8ff00 : 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: isUserStar ? 0.92 : 0.0
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.045;
    group.add(ring);

    // Floating yellow card indicator above booked player
    const cardMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.44),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    cardMesh.position.set(0.45, 2.75, 0);
    cardMesh.visible = false;
    group.add(cardMesh);

    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.58, 20),
      new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.36 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    group.add(shadow);

    // Procedural fallback body (displayed while GLB loads)
    const fallbackBody = new THREE.Group();
    group.add(fallbackBody);

    const makeLeg = (xOff) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOff, 0.74, 0);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.115, 0.36, 10), skinMat);
      thigh.position.y = -0.18;
      const sock = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.095, 0.34, 10), sockMat);
      sock.position.y = -0.50;
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.12, 0.36), bootMat);
      boot.position.set(0, -0.68, 0.08);
      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.34), cleatAccentMat);
      sole.position.set(0, -0.73, 0.08);
      pivot.add(thigh, sock, boot, sole);
      return pivot;
    };
    const legL = makeLeg(-0.18);
    const legR = makeLeg(0.18);
    fallbackBody.add(legL, legR);

    const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.31, 0.36, 12), shortsMat);
    shorts.scale.set(1.04, 1, 0.72);
    shorts.position.y = 0.86;
    fallbackBody.add(shorts);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.27, 0.72, 12), shirtMat);
    torso.scale.set(1.05, 1, 0.68);
    torso.position.y = 1.36;
    torso.castShadow = true;
    fallbackBody.add(torso);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 14), collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.72;
    fallbackBody.add(collar);

    const numberMat = new THREE.MeshBasicMaterial({ map: makeNumberTexture(number, numColor), transparent: true, side: THREE.DoubleSide });
    const numberPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.34), numberMat);
    numberPlate.position.set(0, 1.37, -0.248);
    numberPlate.rotation.y = Math.PI;
    fallbackBody.add(numberPlate);

    const gloveMat = isGK ? new THREE.MeshStandardMaterial({ color: 0xc8ff00, roughness: 0.35 }) : skinMat;
    const makeArm = (xOff) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOff, 1.62, 0);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 10), shirtMat);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.28, 8), shirtMat);
      sleeve.position.y = -0.14;
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.075, 0.30, 8), isGK ? shirtMat : skinMat);
      forearm.position.y = -0.40;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(isGK ? 0.125 : 0.085, 8, 8), gloveMat);
      hand.position.y = -0.57;
      pivot.add(shoulder, sleeve, forearm, hand);
      return pivot;
    };
    const armL = makeArm(-0.42);
    const armR = makeArm(0.42);
    fallbackBody.add(armL, armR);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.14, 8), skinMat);
    neck.position.y = 1.77;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 14, 14), skinMat);
    head.position.y = 2.00;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.262, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hair.position.y = 2.04;
    fallbackBody.add(neck, head, hair);

    group.userData = { ring, cardMesh, legL, legR, armL, armR, torso, shadow, numberPlate, fallbackBody, glbReady: false };

    if (!attachGLBToPlayerGroup(group, shirtHex, shortsHex, isGK) && !GLB_CACHE.failed) {
      preloadGLBs().then(() => {
        attachGLBToPlayerGroup(group, shirtHex, shortsHex, isGK);
      });
    }
    return group;
  }

  function buildStadium(scene, renderer) {
    const maxAniso = renderer && renderer.capabilities ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;

    // Outer stadium concrete apron + running track border
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(PITCH_W + 52, PITCH_H + 52),
      new THREE.MeshStandardMaterial({ color: 0x0d1b2a, roughness: 0.94 })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.05;
    scene.add(apron);

    // Lush darker turf surround outside touchlines
    const surround = new THREE.Mesh(
      new THREE.PlaneGeometry(PITCH_W + 13, PITCH_H + 12),
      new THREE.MeshStandardMaterial({ color: 0x104c27, roughness: 0.9 })
    );
    surround.rotation.x = -Math.PI / 2;
    surround.position.y = -0.02;
    surround.receiveShadow = true;
    scene.add(surround);

    // Main pitch (aligned so chalk lines at m=64 match exact PITCH_W x PITCH_H!)
    const pitchScaleW = PITCH_W / (1 - (128 / 2048));
    const pitchScaleH = PITCH_H / (1 - (128 / 1280));
    const pitchMat = new THREE.MeshStandardMaterial({ map: makePitchTexture(maxAniso), roughness: 0.86, metalness: 0.02 });
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(pitchScaleW, pitchScaleH),
      pitchMat
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.receiveShadow = true;
    scene.add(pitch);

    // Illuminated LED perimeter advertising boards
    const ledTex = makeLedBoardTexture();
    const ledMat = new THREE.MeshBasicMaterial({ map: ledTex });
    const backBoardMat = new THREE.MeshStandardMaterial({ color: 0x0a111f, roughness: 0.8 });

    const northBoard = new THREE.Mesh(new THREE.BoxGeometry(PITCH_W + 10, 1.05, 0.36), [backBoardMat, backBoardMat, backBoardMat, backBoardMat, ledMat, backBoardMat]);
    northBoard.position.set(0, 0.52, -PITCH_H / 2 - 3.6);
    const westBoard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.05, PITCH_H + 7), [ledMat, backBoardMat, backBoardMat, backBoardMat, backBoardMat, backBoardMat]);
    westBoard.position.set(-PITCH_W / 2 - 4.4, 0.52, 0);
    const eastBoard = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.05, PITCH_H + 7), [backBoardMat, ledMat, backBoardMat, backBoardMat, backBoardMat, backBoardMat]);
    eastBoard.position.set(PITCH_W / 2 + 4.4, 0.52, 0);
    scene.add(northBoard, westBoard, eastBoard);

    // Team Dugouts (Banquillos) & Technical Areas along North touchline
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.32, roughness: 0.2, metalness: 0.4 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.5 });
    [-11, 11].forEach((bx) => {
      const dugout = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 1.8), benchMat);
      base.position.y = 0.11;
      const back = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.8, 0.14), glassMat);
      back.position.set(0, 1.0, -0.85);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.12, 2.0), glassMat);
      roof.position.set(0, 1.92, -0.1);
      dugout.add(base, back, roof);
      for (let s = -2.6; s <= 2.6; s += 1.3) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.65), seatMat);
        seat.position.set(s, 0.5, -0.35);
        dugout.add(seat);
      }
      dugout.position.set(bx, 0, -PITCH_H / 2 - 2.2);
      scene.add(dugout);
    });

    // Corner flags with waving pennants
    const flagPoleGeo = new THREE.CylinderGeometry(0.038, 0.038, 1.65, 8);
    const flagPoleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
    const flagMat = new THREE.MeshBasicMaterial({ color: 0xc8ff00, side: THREE.DoubleSide });
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => {
      const pole = new THREE.Mesh(flagPoleGeo, flagPoleMat);
      pole.position.set(sx * (PITCH_W / 2), 0.82, sz * (PITCH_H / 2));
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.38), flagMat);
      cloth.position.set(sx * (PITCH_W / 2) - sx * 0.31, 1.44, sz * (PITCH_H / 2));
      scene.add(pole, cloth);
    });

    // Multi-tiered Realistic Stadium Stands + Cantilevered Roofs + LED strips
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x162235, roughness: 0.88 });
    const tier1Mat = new THREE.MeshStandardMaterial({ color: 0x1b2b46, roughness: 0.82 });
    const tier2Mat = new THREE.MeshStandardMaterial({ color: 0x223659, roughness: 0.80 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x0c1424, roughness: 0.55, metalness: 0.35 });
    const roofLedMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

    // North main grandstand (3 tiers + roof + fascia LED)
    const nT1 = new THREE.Mesh(new THREE.BoxGeometry(PITCH_W + 22, 3.6, 5.2), tier1Mat);
    nT1.position.set(0, 1.8, -PITCH_H / 2 - 7.8);
    const nFascia = new THREE.Mesh(new THREE.BoxGeometry(PITCH_W + 22, 0.55, 0.3), new THREE.MeshBasicMaterial({ color: 0x0284c7 }));
    nFascia.position.set(0, 3.85, -PITCH_H / 2 - 10.3);
    const nT2 = new THREE.Mesh(new THREE.BoxGeometry(PITCH_W + 24, 4.6, 6.2), tier2Mat);
    nT2.position.set(0, 5.9, -PITCH_H / 2 - 13.0);
    const nBack = new THREE.Mesh(new THREE.BoxGeometry(PITCH_W + 26, 11.8, 1.2), concreteMat);
    nBack.position.set(0, 5.9, -PITCH_H / 2 - 16.4);
    const nRoof = new THREE.Mesh(new THREE.BoxGeometry(PITCH_W + 26, 0.65, 11.8), roofMat);
    nRoof.position.set(0, 12.0, -PITCH_H / 2 - 11.8);
    const nRoofLed = new THREE.Mesh(new THREE.BoxGeometry(PITCH_W + 22, 0.18, 0.28), roofLedMat);
    nRoofLed.position.set(0, 11.65, -PITCH_H / 2 - 6.3);
    scene.add(nT1, nFascia, nT2, nBack, nRoof, nRoofLed);

    // West & East behind-goal stands
    [-1, 1].forEach((side) => {
      const t1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.5, PITCH_H + 16), tier1Mat);
      t1.position.set(side * (PITCH_W / 2 + 12.5), 1.75, 0);
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, PITCH_H + 16), new THREE.MeshBasicMaterial({ color: 0xc8ff00 }));
      fascia.position.set(side * (PITCH_W / 2 + 15.0), 3.75, 0);
      const t2 = new THREE.Mesh(new THREE.BoxGeometry(6.0, 4.6, PITCH_H + 18), tier2Mat);
      t2.position.set(side * (PITCH_W / 2 + 17.6), 5.8, 0);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.6, PITCH_H + 20), roofMat);
      roof.position.set(side * (PITCH_W / 2 + 16.6), 11.5, 0);
      const rLed = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, PITCH_H + 16), roofLedMat);
      rLed.position.set(side * (PITCH_W / 2 + 11.4), 11.15, 0);
      scene.add(t1, fascia, t2, roof, rLed);
    });

    // 4 Corner Stadium Floodlight Towers with Glowing Halo Sprites
    const towerMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.42 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const glowTex = makeFloodlightGlowTexture();
    const glowMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xe0f2fe, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });

    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const tx = sx * (PITCH_W / 2 + 12.2);
      const tz = sz * (PITCH_H / 2 + 11.2);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.46, 21, 8), towerMat);
      mast.position.set(tx, 10.5, tz);
      const head = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.8, 0.55), lampMat);
      head.position.set(tx, 21.2, tz);
      head.lookAt(0, 0, 0);
      const sprite = new THREE.Sprite(glowMat);
      sprite.position.set(tx - sx * 0.6, 21.2, tz - sz * 0.6);
      sprite.scale.set(11, 11, 1);
      scene.add(mast, head, sprite);
    });

    // Dense colorful stadium crowd across North, West & East stands
    const crowdGeo = new THREE.BufferGeometry();
    const pos = [];
    const col = [];
    const palette = [[0.82,1,0.12], [0.05,0.88,1], [0.96,0.98,1], [1,0.32,0.42], [0.98,0.78,0.22], [0.28,0.58,1]];
    for (let i = 0; i < 1500; i++) {
      const row = Math.random();
      pos.push((Math.random() - 0.5) * (PITCH_W + 20), 1.4 + row * 7.6, -PITCH_H / 2 - 5.6 - row * 10.2);
      const c = palette[i % palette.length];
      col.push(c[0], c[1], c[2]);
    }
    for (let i = 0; i < 600; i++) {
      const row = Math.random();
      const side = i % 2 === 0 ? -1 : 1;
      pos.push(side * (PITCH_W / 2 + 10.3 + row * 10.0), 1.4 + row * 7.2, (Math.random() - 0.5) * (PITCH_H + 14));
      const c = palette[i % palette.length];
      col.push(c[0], c[1], c[2]);
    }
    crowdGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    crowdGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const crowd = new THREE.Points(crowdGeo, new THREE.PointsMaterial({ size: 0.78, vertexColors: true }));
    scene.add(crowd);

    // Realistic Goals with full nets & stanchions
    const leftGoal = buildGoalMesh(-1);
    leftGoal.position.set(-PITCH_W / 2, 0, 0);
    const rightGoal = buildGoalMesh(1);
    rightGoal.position.set(PITCH_W / 2, 0, 0);
    scene.add(leftGoal, rightGoal);

    // Stadium Broadcast Lighting + Fitted Soft Shadow Frustum
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x102d1c, 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffdf5, 1.15);
    sun.position.set(18, 36, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 96;
    sun.shadow.camera.left = -35;
    sun.shadow.camera.right = 35;
    sun.shadow.camera.top = 26;
    sun.shadow.camera.bottom = -26;
    sun.shadow.bias = -0.0008;
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.42);
    fill.position.set(-22, 24, -18);
    scene.add(fill);

    return { pitchMat, surroundMat: surround.material, hemi, sun, fill, glowMat };
  }

  // ==============================================================
  // 1) FULL 3D MATCH ENGINE (Broadcast Camera + Refereeing + Lineups + ET/GG)
  // ==============================================================
  class Match3DEngine {
    constructor(container, config) {
      this.container = container;
      this.config = config || {};
      this.isGkMode = this.config.mode === 'gk';
      this.gkSaves = 0;
      this.gkHintShown = false;
      this.hud = null;
      this.running = false;
      this.raf = null;
      this.input = { x: 0, z: 0, sprint: false };
      this.remoteInput = { x: 0, z: 0, sprint: false, shoot: false, pass: false, through: false, tackle: false };
      this.keys = {};
      this.score = { home: 0, away: 0 };
      this.cards = { homeYellow: 0, homeRed: 0, awayYellow: 0, awayRed: 0 };
      this.foulCount = { home: 0, away: 0 };
      this.foulCooldown = 2.5;
      this.phase = 'regular'; // 'regular' | 'extratime' | 'goldengoal'
      this.elapsed = 0;
      this.durationSec = config.durationSec || 75;
      this.lastMinReported = 0;
      this.lastClockLabel = '';
      this.goalPause = 0;
      this.goldenGoalPendingEnd = false;
      this.commentaryCooldown = 0;
      this.lastCommentLine = '';
      this.pendingP2PCommentary = null;
      this.kickoffCommented = false;
      this.halftimeCommented = false;
      this.lateMatchCommented = false;
      this.proRating = 6.5;
      this.proGoals = 0;
      this.proAssists = 0;
      this.proShots = 0;
      this.syncAccum = 0;
      this.gkDive = 0;
      this.gkStopBoost = 0;
      this.gkDiveDir = { x: 0, z: 0 };
      this.secondDefActive = false;
      this.controlMode = this.isGkMode ? 'gk' : 'attack';
      this.pcShotCharge = null;
      this.weatherParticles = null;
      this.weatherType = 'night';
      this.hudHintText = '';
      this.hudHintTimer = 0;

      // Set pieces & in-match penalty state
      this.setPiece = null;
      this.penaltyState = null;

      // Camera mode & smooth look vector
      this.cameraMode = this.config.cameraMode || ((this.config.mode === 'pro' || this.isGkMode) ? 'pro' : 'tv');
      this.camLook = new THREE.Vector3(0, 0.7, 0);

      // Instant 3D Goal Replay ring buffer & state
      this.replayFrames = [];
      this.replayRecordAccum = 0;
      this.replayState = null;
      this.pendingReplay = null;

      // Tactics
      const tactList = (window.FC27_DATA && window.FC27_DATA.TACTICS) || [];
      this.homeTactic = tactList.find(t => t.id === this.config.homeTactic) || { id: 'balanced', shift: 0, press: 1.0 };

      this.initScene();
      this.initEntities();
      this.bindKeys();
    }

    initScene() {
      this.container.innerHTML = '';
      const w = this.container.clientWidth || 640;
      const h = this.container.clientHeight || 390;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x091628);
      this.scene.fog = new THREE.Fog(0x091628, 60, 148);

      this.camera = new THREE.PerspectiveCamera(this.getIdealFov(w, h), w / h, 0.4, 185);
      this.camera.position.set(0, 15, 19);
      this.camera.lookAt(0, 0.7, 0);

      this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.setSize(w, h);
      if (THREE.sRGBEncoding) this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.shadowMap.enabled = true;
      if (THREE.PCFSoftShadowMap) this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.container.appendChild(this.renderer.domElement);
      this.container.style.position = this.container.style.position || 'relative';

      this.hud = document.createElement('div');
      this.hud.setAttribute('aria-live', 'polite');
      Object.assign(this.hud.style, {
        position: 'absolute', top: '56px', left: '50%', transform: 'translateX(-50%)', zIndex: '3',
        color: '#c8ff00', background: 'rgba(7,13,25,.88)', border: '1px solid rgba(200,255,0,.55)',
        borderRadius: '12px', padding: '7px 14px', font: '700 13px system-ui,sans-serif',
        letterSpacing: '.02em', pointerEvents: 'none', maxWidth: '92%', textAlign: 'center', display: 'none'
      });
      this.container.appendChild(this.hud);

      this.stadiumRefs = buildStadium(this.scene, this.renderer);

      // Ball + ground ball shadow ring for depth perception on high balls
      this.ballTexClassic = makeBallTexture(false);
      this.ballTexWinter = makeBallTexture(true);
      this.ballMat = new THREE.MeshStandardMaterial({ map: this.ballTexClassic, roughness: 0.34, metalness: 0.06 });
      this.ballMesh = new THREE.Mesh(
        new THREE.SphereGeometry(BALL_R, 18, 18),
        this.ballMat
      );
      this.ballMesh.castShadow = true;
      this.scene.add(this.ballMesh);

      this.ballShadow = new THREE.Mesh(
        new THREE.CircleGeometry(BALL_R * 1.12, 16),
        new THREE.MeshBasicMaterial({ color: 0x020617, transparent: true, opacity: 0.42 })
      );
      this.ballShadow.rotation.x = -Math.PI / 2;
      this.ballShadow.position.y = 0.035;
      this.scene.add(this.ballShadow);

      this.ball = {
        x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0,
        curveZ: 0, shotType: 'normal', shotPower: 0.65,
        gkCheckedHome: false, gkCheckedAway: false, unstoppable: false,
        owner: null, lastTouchTeam: 'home', lastShooter: null
      };

      const reqWeather = this.config.weather;
      const initW = (reqWeather && WEATHER_MAP[reqWeather])
        ? reqWeather
        : WEATHER_MODES[Math.floor(Math.random() * WEATHER_MODES.length)].id;
      this.setWeather(initW, true);

      this._onResize = () => {
        if (!this.container || !this.renderer) return;
        const nw = this.container.clientWidth || 640;
        const nh = this.container.clientHeight || 390;
        this.camera.aspect = nw / nh;
        this.camera.fov = this.getIdealFov(nw, nh);
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(nw, nh);
      };
      window.addEventListener('resize', this._onResize);
    }

    getIdealFov(w, h) {
      const portrait = w < h;
      if (this.cameraMode === 'pro') return portrait ? 54 : 46;
      if (this.cameraMode === 'dynamic') return portrait ? 48 : 41;
      if (this.cameraMode === 'top') return portrait ? 56 : 48;
      return portrait ? 50 : 42; // 'tv' broadcast
    }

    getCameraLabel() {
      const item = CAMERA_MODES.find(c => c.id === this.cameraMode) || CAMERA_MODES[0];
      return item.label;
    }

    setCameraMode(modeId) {
      if (!CAMERA_MODES.some(c => c.id === modeId)) return this.getCameraLabel();
      this.cameraMode = modeId;
      if (this.camera && this.container) {
        this.camera.fov = this.getIdealFov(this.container.clientWidth || 640, this.container.clientHeight || 390);
        this.camera.updateProjectionMatrix();
      }
      this.showHudHint(`Cámara: ${this.getCameraLabel()}`, 1.5);
      return this.getCameraLabel();
    }

    cycleCamera() {
      const idx = CAMERA_MODES.findIndex(c => c.id === this.cameraMode);
      const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
      return this.setCameraMode(next.id);
    }

    isDownfieldCamera() {
      return this.cameraMode === 'pro' || this.isGkMode;
    }

    getWeatherLabel() {
      const w = WEATHER_MAP[this.weatherType] || WEATHER_MODES[0];
      return w.label;
    }

    clearWeatherParticles() {
      if (this.weatherParticles) {
        this.scene.remove(this.weatherParticles);
        if (this.weatherParticles.geometry) this.weatherParticles.geometry.dispose();
        if (this.weatherParticles.material) this.weatherParticles.material.dispose();
        this.weatherParticles = null;
      }
    }

    setWeather(weatherId, silent = false) {
      const preset = WEATHER_MAP[weatherId] || WEATHER_MODES[0];
      this.weatherType = preset.id;
      this.weatherPreset = preset;
      if (this.scene) {
        this.scene.background = new THREE.Color(preset.sky);
        this.scene.fog = new THREE.Fog(preset.sky, preset.fogNear, preset.fogFar);
      }
      if (this.stadiumRefs) {
        const r = this.stadiumRefs;
        r.hemi.color.setHex(preset.hemiSky);
        r.hemi.groundColor.setHex(preset.hemiGround);
        r.hemi.intensity = preset.hemiInt;
        r.sun.color.setHex(preset.sunCol);
        r.sun.intensity = preset.sunInt;
        r.fill.intensity = preset.fillInt;
        r.glowMat.opacity = preset.glowOp;
        r.pitchMat.color.setHex(preset.pitchTint);
        r.pitchMat.roughness = preset.pitchRough;
        if (r.surroundMat) {
          r.surroundMat.color.setHex(preset.id === 'snow' ? 0x627c71 : (preset.id === 'rain' ? 0x0b391d : 0x104c27));
        }
      }
      if (this.ballMat) {
        this.ballMat.map = preset.id === 'snow' ? this.ballTexWinter : this.ballTexClassic;
        this.ballMat.needsUpdate = true;
      }
      this.clearWeatherParticles();
      if (preset.id === 'rain') {
        const count = 680;
        const positions = new Float32Array(count * 6);
        for (let i = 0; i < count; i++) {
          const x = (Math.random() - 0.5) * (PITCH_W + 24);
          const y = Math.random() * 24;
          const z = (Math.random() - 0.5) * (PITCH_H + 22);
          const o = i * 6;
          positions[o] = x; positions[o + 1] = y; positions[o + 2] = z;
          positions[o + 3] = x - 0.16; positions[o + 4] = y - 1.15; positions[o + 5] = z + 0.08;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.LineBasicMaterial({ color: 0xcbe4ff, transparent: true, opacity: 0.48 });
        this.weatherParticles = new THREE.LineSegments(geo, mat);
        this.scene.add(this.weatherParticles);
      } else if (preset.id === 'snow') {
        const count = 620;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          positions[i * 3] = (Math.random() - 0.5) * (PITCH_W + 24);
          positions[i * 3 + 1] = Math.random() * 22;
          positions[i * 3 + 2] = (Math.random() - 0.5) * (PITCH_H + 22);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, transparent: true, opacity: 0.85 });
        this.weatherParticles = new THREE.Points(geo, mat);
        this.scene.add(this.weatherParticles);
      }
      if (!silent) {
        this.showHudHint(`Clima: ${preset.label}`, 1.6);
        if (this.config.onWeatherChange) this.config.onWeatherChange(preset.label);
      }
      return preset.label;
    }

    cycleWeather() {
      const idx = WEATHER_MODES.findIndex(w => w.id === this.weatherType);
      const next = WEATHER_MODES[(idx + 1) % WEATHER_MODES.length];
      return this.setWeather(next.id, false);
    }

    updateWeatherParticles(dt, now) {
      if (!this.weatherParticles) return;
      const pos = this.weatherParticles.geometry.attributes.position;
      const arr = pos.array;
      if (this.weatherType === 'rain') {
        const fallY = 26 * dt;
        const windX = -3.4 * dt;
        for (let i = 0; i < arr.length; i += 6) {
          arr[i] += windX; arr[i + 1] -= fallY;
          arr[i + 3] += windX; arr[i + 4] -= fallY;
          if (arr[i + 4] < 0) {
            const nx = (Math.random() - 0.5) * (PITCH_W + 24);
            const ny = 18 + Math.random() * 8;
            const nz = (Math.random() - 0.5) * (PITCH_H + 22);
            arr[i] = nx; arr[i + 1] = ny; arr[i + 2] = nz;
            arr[i + 3] = nx - 0.16; arr[i + 4] = ny - 1.15; arr[i + 5] = nz + 0.08;
          }
        }
        pos.needsUpdate = true;
      } else if (this.weatherType === 'snow') {
        const fallY = 3.2 * dt;
        const sway = Math.sin(now * 0.0014) * 1.4 * dt;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i] += sway + Math.sin(i + now * 0.001) * 0.35 * dt;
          arr[i + 1] -= fallY;
          if (arr[i + 1] < 0.05) {
            arr[i] = (Math.random() - 0.5) * (PITCH_W + 24);
            arr[i + 1] = 17 + Math.random() * 6;
            arr[i + 2] = (Math.random() - 0.5) * (PITCH_H + 22);
          }
        }
        pos.needsUpdate = true;
      }
    }

    initEntities() {
      const hc = this.config.homeClub;
      const ac = this.config.awayClub;
      this.players = [];

      const formMap = (window.FC27_DATA && window.FC27_DATA.FORMATION_MAP) || {};
      const selectedForm = formMap[this.config.homeFormation] || formMap['1-2-1'];
      const defaultHomeSlots = selectedForm
        ? selectedForm.slots.map(s => ({ ...s }))
        : [
            { role: 'GK',  pos: 'POR', hx: -24.6, hz: 0 },
            { role: 'DEF', pos: 'DFC', hx: -14.2, hz: 0 },
            { role: 'MID', pos: 'MI',  hx: -5.2,  hz: -7.2 },
            { role: 'MID', pos: 'MD',  hx: -5.2,  hz: 7.2 },
            { role: 'ATT', pos: 'DC',  hx: -1.8,  hz: 0 }
          ];

      if (this.config.mode === 'pro') {
        const proPosMap = { DC: [-1.8, 0.3], EI: [-4.0, 6.2], ED: [-4.0, -6.2], MCO: [-5.5, 0] };
        const sp = proPosMap[this.config.proPos] || proPosMap.DC;
        defaultHomeSlots[4].hx = sp[0];
        defaultHomeSlots[4].hz = sp[1];
      }

      const awayForm = [
        { role: 'GK',  pos: 'POR', hx: 24.6, hz: 0 },
        { role: 'DEF', pos: 'DFC', hx: 14.0, hz: 0 },
        { role: 'MID', pos: 'MC',  hx: 5.0,  hz: 6.8 },
        { role: 'ATT', pos: 'ED',  hx: 4.0,  hz: -6.8 },
        { role: 'ATT', pos: 'DC',  hx: 5.5,  hz: 0 }
      ];

      const customLineup = Array.isArray(this.config.homeLineup) && this.config.homeLineup.length >= 5
        ? this.config.homeLineup
        : null;
      const homeRoster = (window.FC27_DATA && typeof window.FC27_DATA.getClubRoster === 'function' && window.FC27_DATA.CLUB_MAP[hc.id])
        ? window.FC27_DATA.getClubRoster(hc.id)
        : null;
      const fallbackNumbers = [1, 4, 8, 11, 9];

      defaultHomeSlots.forEach((f, idx) => {
        const isGK = idx === 0;
        const isPro = this.config.mode === 'pro' && idx === 4;
        const lp = customLineup ? customLineup[idx] : (homeRoster && homeRoster[idx]);
        const pName = (this.isGkMode && isGK && this.config.gkName)
          ? this.config.gkName
          : (isPro ? (this.config.proName || (lp && lp.name) || 'TU PRO') : ((lp && lp.name) || hc.stars[idx % hc.stars.length] || hc.short));
        const pNum = (lp && lp.num) || fallbackNumbers[idx];
        const pOvr = (lp && lp.ovr) || hc.ovr || 82;
        const gkStats = isGK ? resolveGKAttributes(pOvr, lp && lp.stats) : null;
        const mesh = buildPlayerMesh(isGK ? '#10b981' : hc.kit, hc.kit2, isPro || (this.isGkMode ? idx === 0 : idx === 4), isGK, pNum);
        mesh.position.set(f.hx, 0, f.hz);
        this.scene.add(mesh);
        this.players.push({
          id: `h${idx}`,
          team: 'home',
          role: isPro ? 'PRO' : f.role,
          pos: (lp && lp.pos) || f.pos || f.role,
          isGK,
          isPro,
          name: pName,
          num: pNum,
          ovr: pOvr,
          gkStats,
          gkDiveTimer: 0,
          gkDiveTargetZ: 0,
          gkDiveHeight: 0.4,
          gkDiveDirZ: 1,
          slideAnim: 0,
          skillBoost: 0,
          yellowCards: 0,
          sentOff: false,
          x: f.hx, z: f.hz, hx: f.hx, hz: f.hz, formationX: f.hx, formationZ: f.hz,
          vx: 0, vz: 0, rotY: Math.PI / 2,
          speed: isGK ? (7.25 + (gkStats.div - 83) * 0.04) : (8.5 + (pOvr - 80) * 0.14 + (isPro ? 1.0 : 0)),
          mesh
        });
      });

      const awayKit = (window.FC27_DATA && typeof window.FC27_DATA.pickContrastingAwayKit === 'function')
        ? window.FC27_DATA.pickContrastingAwayKit(hc, ac)
        : ((ac.kit || '').toLowerCase() === (hc.kit || '').toLowerCase() ? '#f43f5e' : (ac.kit || '#f43f5e'));

      const awayRoster = (window.FC27_DATA && typeof window.FC27_DATA.getClubRoster === 'function' && window.FC27_DATA.CLUB_MAP[ac.id])
        ? window.FC27_DATA.getClubRoster(ac.id)
        : null;

      awayForm.forEach((f, idx) => {
        const isGK = idx === 0;
        const ar = awayRoster ? awayRoster[idx] : null;
        const pName = (ar && ar.name) || ac.stars[idx % ac.stars.length] || ac.short;
        const pNum = (ar && ar.num) || fallbackNumbers[idx];
        const pOvr = (ar && ar.ovr) || ac.ovr || 82;
        const gkStats = isGK ? resolveGKAttributes(pOvr, ar && ar.stats) : null;
        const mesh = buildPlayerMesh(isGK ? '#f59e0b' : awayKit, ac.kit2, this.config.mode === 'p2p_guest' && idx === 4, isGK, pNum);
        mesh.position.set(f.hx, 0, f.hz);
        this.scene.add(mesh);
        this.players.push({
          id: `a${idx}`,
          team: 'away',
          role: f.role,
          pos: (ar && ar.pos) || f.pos,
          isGK,
          isPro: false,
          name: pName,
          num: pNum,
          ovr: pOvr,
          gkStats,
          gkDiveTimer: 0,
          gkDiveTargetZ: 0,
          gkDiveHeight: 0.4,
          gkDiveDirZ: 1,
          slideAnim: 0,
          skillBoost: 0,
          yellowCards: 0,
          sentOff: false,
          x: f.hx, z: f.hz, hx: f.hx, hz: f.hz, formationX: f.hx, formationZ: f.hz,
          vx: 0, vz: 0, rotY: -Math.PI / 2,
          speed: isGK ? (7.25 + (gkStats.div - 83) * 0.04) : (7.8 + (pOvr - 80) * 0.12),
          mesh
        });
      });

      this.activeHomeIdx = this.isGkMode ? 0 : 4;
      this.activeAwayIdx = 9;
      this.resetKickoff();
    }

    resetKickoff() {
      this.ball.x = 0; this.ball.y = BALL_R; this.ball.z = 0;
      this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
      this.ball.curveZ = 0; this.ball.shotType = 'normal'; this.ball.unstoppable = false;
      this.ball.gkCheckedHome = false; this.ball.gkCheckedAway = false;
      this.ball.owner = null;
      this.setPiece = null;
      this.pendingReplay = null;
      this.replayFrames = [];
      this.replayRecordAccum = 0;
      if (this.replayState) {
        this.replayState = null;
        if (this.config.onReplayChange) this.config.onReplayChange({ active: false });
      }
      this.players.forEach(p => {
        if (p.sentOff) {
          p.x = 0; p.z = -PITCH_H - 12; p.vx = 0; p.vz = 0;
          p.mesh.visible = false;
          return;
        }
        p.x = p.hx; p.z = p.hz; p.vx = 0; p.vz = 0;
        p.gkHold = 0; p.kickCooldown = 0; p.tackleCooldown = 0; p.aiActionCooldown = 0;
        p.gkDiveTimer = 0; p.slideAnim = 0; p.skillBoost = 0; p.kickAnim = 0;
        p.rotY = p.team === 'home' ? Math.PI / 2 : -Math.PI / 2;
        p.mesh.position.set(p.x, 0, p.z);
        p.mesh.rotation.y = p.rotY;
        resetPlayerGLBAnim(p.mesh);
      });
      this.gkDive = 0;
      this.gkStopBoost = 0;
      this.gkDiveDir = { x: 0, z: 0 };
      this.secondDefActive = false;
      this.ensureValidActivePlayers();
      this.snapCamera();
    }

    clampPlayerPosition(p) {
      if (!p || p.sentOff) return;
      if (!Number.isFinite(p.x)) p.x = p.hx;
      if (!Number.isFinite(p.z)) p.z = p.hz;
      if (!Number.isFinite(p.vx)) p.vx = 0;
      if (!Number.isFinite(p.vz)) p.vz = 0;
      p.z = Math.max(-PITCH_H / 2 + 0.85, Math.min(PITCH_H / 2 - 0.85, p.z));
      if (p.isGK) {
        if (p.team === 'home') {
          p.x = Math.max(-PITCH_W / 2 + 0.75, Math.min(-PITCH_W / 2 + 7.2, p.x));
        } else {
          p.x = Math.max(PITCH_W / 2 - 7.2, Math.min(PITCH_W / 2 - 0.75, p.x));
        }
        const gkMaxZ = (this.isGkMode && p.team === 'home') ? (GOAL_W / 2 + 2.8) : (GOAL_W / 2 + 1.4);
        p.z = Math.max(-gkMaxZ, Math.min(gkMaxZ, p.z));
        return;
      }
      // Outfield players cannot walk into the 6-yard goalmouth / inside the net
      const boxEdgeX = PITCH_W / 2 - 4.35;
      const mouthZ = GOAL_W / 2 + 1.15;
      p.x = Math.max(-PITCH_W / 2 + 1.15, Math.min(PITCH_W / 2 - 1.15, p.x));
      if (Math.abs(p.x) > boxEdgeX && Math.abs(p.z) < mouthZ) {
        const penX = Math.abs(p.x) - boxEdgeX;
        const penZ = mouthZ - Math.abs(p.z);
        if (penX <= penZ) {
          p.x = Math.sign(p.x) * boxEdgeX;
        } else {
          p.z = (p.z >= 0 ? 1 : -1) * mouthZ;
        }
      }
    }

    resolvePlayerCollisions() {
      const n = this.players.length;
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < n; i++) {
          const a = this.players[i];
          if (!a || a.sentOff) continue;
          for (let j = i + 1; j < n; j++) {
            const b = this.players[j];
            if (!b || b.sentOff) continue;
            const minSep = (a.isGK || b.isGK) ? 1.38 : 1.14;
            let dx = b.x - a.x;
            let dz = b.z - a.z;
            let dist = Math.hypot(dx, dz);
            if (dist < minSep) {
              if (dist < 0.001) {
                const ang = ((i * 7 + j * 13) % 12) * (Math.PI / 6);
                dx = Math.cos(ang);
                dz = Math.sin(ang);
                dist = 1;
              }
              const overlap = (minSep - dist) * 0.52;
              const nx = dx / dist;
              const nz = dz / dist;
              const aWeight = a.isGK ? 0.2 : (b.isGK ? 0.85 : 0.5);
              const bWeight = 1 - aWeight;
              a.x -= nx * overlap * 2 * aWeight;
              a.z -= nz * overlap * 2 * aWeight;
              b.x += nx * overlap * 2 * bWeight;
              b.z += nz * overlap * 2 * bWeight;
              this.clampPlayerPosition(a);
              this.clampPlayerPosition(b);
            }
          }
        }
      }
    }

    recordReplayFrame() {
      if (this.replayState) return;
      this.replayFrames.push({
        b: [this.ball.x, this.ball.y, this.ball.z],
        p: this.players.map(pl => [
          pl.x,
          pl.z,
          pl.rotY,
          Math.hypot(pl.vx, pl.vz),
          pl.kickAnim > 0.22 ? 1 : 0,
          (pl.isGK && pl.gkDiveTimer > 0)
            ? (pl.gkDiveDirZ || 1)
            : ((this.isGkMode && pl.id === 'h0' && this.gkDive > 0)
              ? (this.gkDiveDir.z >= 0 ? 1 : -1)
              : ((this.penaltyState && this.penaltyState.phase === 'anim' && this.penaltyState.gk === pl && this.penaltyState.t > this.penaltyState.dur * 0.3)
                ? Math.sign(this.penaltyState.diveZone.x || 1)
                : 0)),
          pl.slideAnim > 0 ? 1 : 0,
          pl.sentOff ? 1 : 0
        ])
      });
      if (this.replayFrames.length > 105) {
        this.replayFrames.shift();
      }
    }

    startGoalReplay(info) {
      const frames = this.replayFrames.slice(-76);
      if (frames.length < 12) return false;
      const lastFrame = frames[frames.length - 1];
      const sideZ = (lastFrame.b[2] >= 0 ? -1 : 1);
      this.replayState = {
        frames,
        cursor: 0,
        fps: 30,
        speed: 0.52,
        goalSide: info.goalSide || 1,
        camSideZ: sideZ,
        label: info.label || '¡GOLAZO!'
      };
      if (this.config.onReplayChange) {
        this.config.onReplayChange({ active: true, label: this.replayState.label });
      }
      return true;
    }

    skipReplay() {
      if (!this.replayState) return;
      this.replayState = null;
      this.pendingReplay = null;
      this.replayFrames = [];
      if (this.config.onReplayChange) {
        this.config.onReplayChange({ active: false });
      }
      if (this.goldenGoalPendingEnd) {
        this.finishCurrentPhase();
      } else {
        this.resetKickoff();
      }
    }

    ensureValidActivePlayers() {
      if (!this.players[this.activeHomeIdx] || this.players[this.activeHomeIdx].sentOff) {
        const alt = this.players.findIndex(p => p.team === 'home' && !p.isGK && !p.sentOff);
        this.activeHomeIdx = alt >= 0 ? alt : 0;
      }
      if (!this.players[this.activeAwayIdx] || this.players[this.activeAwayIdx].sentOff) {
        const alt = this.players.findIndex(p => p.team === 'away' && !p.isGK && !p.sentOff);
        this.activeAwayIdx = alt >= 0 ? alt : 5;
      }
    }

    // Resume the SAME match for Extra Time (90' -> 120')
    startExtraTime(extraSec = 25) {
      this.phase = 'extratime';
      this.elapsed = 0;
      this.durationSec = extraSec;
      this.lastMinReported = 90;
      this.lastClockLabel = "PR 90'";
      this.goalPause = 0;
      this.goldenGoalPendingEnd = false;
      this.penaltyState = null;
      this.resetKickoff();
      if (this.config.onMinute) this.config.onMinute(90, "PR 90'");
      this.showHudHint('¡PRÓRROGA! 30 minutos para decidir el partido', 3.0);
      if (this.config.mode !== 'p2p_guest') {
        this.emitCommentary(`¡Arranca la prórroga! ${this.config.homeClub.name} y ${this.config.awayClub.name} buscan el triunfo en 30 minutos extra.`, 'normal', true);
      }
      if (!this.running) this.start();
    }

    // Resume the SAME match for Golden Goal (first goal wins!)
    startGoldenGoal() {
      this.phase = 'goldengoal';
      this.elapsed = 0;
      this.lastClockLabel = 'GOL ORO';
      this.goalPause = 0;
      this.goldenGoalPendingEnd = false;
      this.penaltyState = null;
      this.resetKickoff();
      if (this.config.onMinute) this.config.onMinute(120, 'GOL ORO');
      this.showHudHint('¡GOL DE ORO! El primer equipo que marque gana al instante', 3.5);
      if (this.config.mode !== 'p2p_guest') {
        this.emitCommentary('¡Comienza el Gol de Oro! Máxima tensión: el primer balón en la red sentencia el encuentro.', 'penalty', true);
      }
      if (!this.running) this.start();
    }

    getCameraTarget() {
      const portrait = this.container.clientWidth < this.container.clientHeight;

      // Cinematic low-angle broadcast camera during 3D Goal Replay
      if (this.replayState) {
        const rs = this.replayState;
        const dir = rs.goalSide; // +1 = right goal (+27), -1 = left goal (-27)
        const goalX = dir * (PITCH_W / 2);
        const bx = this.ball.x;
        const bz = this.ball.z;
        return {
          pos: [
            goalX - dir * (portrait ? 13.5 : 11.8) + (bx - goalX) * 0.25,
            portrait ? 5.6 : 4.5,
            rs.camSideZ * (portrait ? 10.6 : 9.4) + bz * 0.35
          ],
          look: [
            bx * 0.68 + goalX * 0.32,
            Math.max(0.95, Math.min(2.1, this.ball.y + 0.35)),
            bz * 0.55
          ]
        };
      }

      // Dramatic camera during in-match penalty
      if (this.penaltyState) {
        const ps = this.penaltyState;
        const dir = ps.team === 'home' ? 1 : -1;
        const goalX = dir * (PITCH_W / 2);
        const spotX = dir * 19.2;
        if (!ps.isUserShooter && ps.team === 'away') {
          // User is GK defending home goal (at -27) looking out toward kicker
          return {
            pos: [goalX - dir * 5.2, 3.0, 0.3],
            look: [spotX, 1.35, 0]
          };
        }
        return {
          pos: [spotX - dir * (portrait ? 8.2 : 7.4), portrait ? 3.4 : 2.9, 0.35],
          look: [goalX, 1.4, 0]
        };
      }

      // Dramatic set-piece framing for direct free kicks near the box
      if (this.setPiece && this.setPiece.type === 'freekick') {
        const sp = this.setPiece;
        const dir = sp.team === 'home' ? 1 : -1;
        return {
          pos: [sp.x - dir * (portrait ? 10.5 : 9.2), portrait ? 7.2 : 5.8, sp.z * 0.72 + (sp.z >= 0 ? 3.5 : -3.5)],
          look: [dir * (PITCH_W / 2 - 2), 1.3, sp.z * 0.25]
        };
      }

      // GK Career dedicated angle
      if (this.isGkMode) {
        const gk = this.players[0];
        return {
          pos: [gk.x - (portrait ? 6.8 : 6.2), portrait ? 5.6 : 4.7, gk.z * 0.55],
          look: [gk.x + 15, 1.15, gk.z * 0.3 + this.ball.z * 0.18]
        };
      }

      // Pro / 3rd-person camera behind controlled player
      if (this.cameraMode === 'pro') {
        const ctrl = this.getControlledPlayer() || this.players[4];
        const dir = ctrl.team === 'home' ? 1 : -1;
        return {
          pos: [ctrl.x - dir * (portrait ? 10.4 : 8.6), portrait ? 7.6 : 6.2, ctrl.z * 0.72],
          look: [ctrl.x + dir * (portrait ? 11.5 : 10.5), 1.15, ctrl.z * 0.45 + this.ball.z * 0.18]
        };
      }

      // High Tactical view
      if (this.cameraMode === 'top') {
        return {
          pos: [this.ball.x * 0.52, portrait ? 26.5 : 23.5, (portrait ? 15.5 : 13.5) + this.ball.z * 0.22],
          look: [this.ball.x * 0.58, 0.3, this.ball.z * 0.32]
        };
      }

      // Dynamic close broadcast view
      if (this.cameraMode === 'dynamic') {
        const ctrl = this.getControlledPlayer();
        const fx = ctrl ? (this.ball.x * 0.68 + ctrl.x * 0.32) : this.ball.x;
        const fz = ctrl ? (this.ball.z * 0.68 + ctrl.z * 0.32) : this.ball.z;
        const leadX = Math.max(-2.6, Math.min(2.6, this.ball.vx * 0.12));
        return {
          pos: [fx * 0.86 + leadX, portrait ? 10.6 : 9.4, (portrait ? 13.8 : 12.8) + fz * 0.42],
          look: [fx * 0.9 + leadX * 0.6, 0.85, fz * 0.55]
        };
      }

      // Default: EA FC Tele Broadcast ('tv') — crisp framing on both mobile & desktop with box zoom + look-ahead
      const leadX = Math.max(-3.0, Math.min(3.0, this.ball.vx * 0.14));
      const boxFactor = Math.max(0, (Math.abs(this.ball.x) - 13) / 14);
      const camX = Math.max(-19.5, Math.min(19.5, this.ball.x * 0.80 + leadX));
      const camY = (portrait ? 14.6 : 13.4) - boxFactor * 1.4;
      const camZ = (portrait ? 18.0 : 17.4) - boxFactor * 1.6 + this.ball.z * 0.34;
      const lookX = Math.max(-22.5, Math.min(22.5, this.ball.x * 0.86 + leadX * 0.65));
      const lookZ = this.ball.z * 0.48;
      return {
        pos: [camX, camY, camZ],
        look: [lookX, 0.72, lookZ]
      };
    }

    snapCamera() {
      if (!this.camera || !this.players || !this.players.length) return;
      const { pos, look } = this.getCameraTarget();
      this.camera.position.set(pos[0], pos[1], pos[2]);
      this.camLook.set(look[0], look[1], look[2]);
      this.camera.lookAt(this.camLook);
    }

    showHudHint(text, sec = 2.6) {
      this.hudHintText = text || '';
      this.hudHintTimer = sec;
      if (this.hud) {
        this.hud.textContent = this.hudHintText;
        this.hud.style.display = this.hudHintText ? 'block' : 'none';
      }
      if (this.config.onGkHint && this.isGkMode) this.config.onGkHint(text);
    }

    emitEvent(title, sub, kind = 'info') {
      if (this.config.onEvent) this.config.onEvent({ title, sub, kind, cards: { ...this.cards } });
    }

    pickLine(lines) {
      if (!lines || !lines.length) return '';
      const filtered = lines.length > 1 ? lines.filter(l => l !== this.lastCommentLine) : lines;
      const pool = filtered.length ? filtered : lines;
      return pool[Math.floor(Math.random() * pool.length)];
    }

    emitCommentary(text, kind = 'normal', force = false) {
      if (!text) return;
      if (!force && this.commentaryCooldown > 0) return;
      this.lastCommentLine = text;
      this.commentaryCooldown = force ? 2.8 : 3.6;
      const payload = { text, kind };
      if (this.config.mode === 'p2p_host') {
        this.pendingP2PCommentary = payload;
      }
      if (this.config.onCommentary) this.config.onCommentary(payload);
    }

    bindKeys() {
      this._kd = (e) => {
        this.keys[e.code] = true;
        if ((e.code === 'Space' || e.code === 'KeyK') && !e.repeat) {
          e.preventDefault();
          if (this.controlMode === 'defense') {
            this.triggerTackle(true);
          } else if (this.isGkMode) {
            this.triggerShoot();
          } else {
            const type = this.keys['KeyE'] ? 'finesse' : (this.keys['KeyQ'] ? 'chip' : (this.keys['KeyR'] ? 'low' : (this.keys['ShiftLeft'] ? 'power' : 'normal')));
            this.pcShotCharge = { start: performance.now(), type };
          }
        }
        if (e.code === 'KeyJ' || e.code === 'KeyX') {
          e.preventDefault();
          if (this.controlMode === 'defense') this.triggerTackle(false);
          else this.triggerPass();
        }
        if (e.code === 'KeyL' || e.code === 'KeyU') {
          e.preventDefault();
          if (this.controlMode === 'defense') this.setSecondDefender(true);
          else this.triggerThroughPass(!!this.keys['ShiftLeft']);
        }
        if (e.code === 'KeyI') { e.preventDefault(); this.triggerTackle(true); }
        if (e.code === 'KeyF') { e.preventDefault(); this.triggerSkillMove(); }
        if (e.code === 'KeyC') { this.switchPlayer(); }
        if (e.code === 'KeyV') {
          const lbl = this.cycleCamera();
          if (this.config.onCameraChange) this.config.onCameraChange(lbl);
        }
      };
      this._ku = (e) => {
        this.keys[e.code] = false;
        if ((e.code === 'Space' || e.code === 'KeyK') && this.pcShotCharge) {
          const held = (performance.now() - this.pcShotCharge.start) / 1000;
          const power = Math.max(0.32, Math.min(1.0, 0.25 + held * 1.15));
          const type = this.pcShotCharge.type;
          this.pcShotCharge = null;
          this.triggerShoot({ power, type });
        }
        if (e.code === 'KeyL' || e.code === 'KeyU') {
          this.setSecondDefender(false);
        }
      };
      window.addEventListener('keydown', this._kd);
      window.addEventListener('keyup', this._ku);
    }

    setJoystick(x, z) {
      this.input.x = x;
      this.input.z = z;
    }

    setSprint(on) {
      this.input.sprint = !!on;
    }

    setSecondDefender(on) {
      this.secondDefActive = !!on;
    }

    triggerSkillMove() {
      if (this.penaltyState || this.setPiece || this.isGkMode) return;
      const ctrl = this.getControlledPlayer();
      if (!ctrl || ctrl.sentOff) return;
      if (this.ball.owner === ctrl) {
        ctrl.skillBoost = 0.44;
        this.showHudHint(`¡Finta de ${ctrl.name}!`, 1.0);
      } else {
        this.switchPlayer();
      }
    }

    triggerThroughPass(lob = false) {
      if (this.penaltyState) return;
      if (this.setPiece && this.setPiece.isUserTaker) {
        this.executeSetPiece('pass');
        return;
      }
      if (this.config.mode === 'p2p_guest') {
        if (this.config.onSendInput) this.config.onSendInput({ ...this.getCombinedInput(), through: true, lob: !!lob });
        return;
      }
      const ctrl = this.getControlledPlayer();
      if (!ctrl || ctrl.sentOff) return;
      if (this.ball.owner !== ctrl) {
        this.setSecondDefender(true);
        return;
      }
      this.performThroughPass(ctrl, lob);
    }

    performThroughPass(player, lob = false) {
      if (!player || player.sentOff || this.ball.owner !== player) return;
      const dir = player.team === 'home' ? 1 : -1;
      const mates = this.players.filter(p => p.team === player.team && p !== player && !p.isGK && !p.sentOff);
      if (!mates.length) return;
      let target = mates[0];
      let best = -999;
      mates.forEach(m => {
        const adv = (m.x - player.x) * dir;
        const sc = adv * 1.6 - Math.abs(m.z - player.z) * 0.3;
        if (sc > best) { best = sc; target = m; }
      });
      const leadX = Math.max(-PITCH_W / 2 + 2.5, Math.min(PITCH_W / 2 - 2.5, target.x + dir * (lob ? 7.5 : 5.8)));
      const leadZ = Math.max(-PITCH_H / 2 + 2, Math.min(PITCH_H / 2 - 2, target.z * 0.85));
      const dx = leadX - player.x;
      const dz = leadZ - player.z;
      const dist = Math.hypot(dx, dz) + 0.01;
      const spd = Math.min(25, Math.max(15, dist * (lob ? 1.05 : 1.25)));
      this.ball.owner = null;
      this.ball.vx = (dx / dist) * spd;
      this.ball.vz = (dz / dist) * spd;
      this.ball.vy = lob ? 6.8 : 1.2;
      this.ball.curveZ = 0;
      this.ball.unstoppable = false;
      this.ball.lastTouchTeam = player.team;
      player.kickCooldown = 0.38;
      player.kickAnim = 0.38;
      if (Math.random() < 0.45) {
        this.emitCommentary(this.pickLine([
          `¡Pase filtrado magistral de ${player.name} al espacio para ${target.name}!`,
          `¡Qué balón al hueco mete ${player.name} buscando la carrera de ${target.name}!`
        ]), 'normal', false);
      }
    }

    triggerTackle(aggressive = false) {
      if (this.penaltyState || this.setPiece || this.isGkMode) return;
      if (this.config.mode === 'p2p_guest') {
        if (this.config.onSendInput) this.config.onSendInput({ ...this.getCombinedInput(), tackle: true, aggressive: !!aggressive });
        return;
      }
      const ctrl = this.getControlledPlayer();
      if (!ctrl || ctrl.sentOff || (ctrl.tackleCooldown && ctrl.tackleCooldown > 0)) return;
      const targetX = this.ball.owner ? this.ball.owner.x : this.ball.x;
      const targetZ = this.ball.owner ? this.ball.owner.z : this.ball.z;
      const dx = targetX - ctrl.x;
      const dz = targetZ - ctrl.z;
      const dist = Math.hypot(dx, dz) + 0.001;
      const lunge = aggressive ? 1.85 : 1.38;
      ctrl.vx = (dx / dist) * ctrl.speed * lunge;
      ctrl.vz = (dz / dist) * ctrl.speed * lunge;
      ctrl.rotY = Math.atan2(dx, dz);
      ctrl.tackleCooldown = aggressive ? 0.85 : 0.55;
      if (aggressive) ctrl.slideAnim = 0.42;

      if (this.ball.owner && this.ball.owner.team !== ctrl.team) {
        const ok = this.tryTackle(ctrl, this.ball.owner, aggressive);
        if (!ok && dist < (aggressive ? 4.4 : 3.7)) {
          ctrl.x += (dx / dist) * 0.75;
          ctrl.z += (dz / dist) * 0.75;
          this.tryTackle(ctrl, this.ball.owner, aggressive);
        }
      } else if (!this.ball.owner && dist < (aggressive ? 3.2 : 2.5)) {
        this.ball.owner = ctrl;
        this.ball.lastTouchTeam = ctrl.team;
      }
    }

    applyRemoteInput(pkt) {
      if (!pkt) return;
      this.remoteInput.x = pkt.x || 0;
      this.remoteInput.z = pkt.z || 0;
      this.remoteInput.sprint = !!pkt.sprint;
      if (pkt.shoot) this.performShoot(this.players[this.activeAwayIdx], pkt.shotOpts || null);
      if (pkt.pass) this.performPass(this.players[this.activeAwayIdx]);
      if (pkt.through) this.performThroughPass(this.players[this.activeAwayIdx], !!pkt.lob);
      if (pkt.tackle) {
        const awayP = this.players[this.activeAwayIdx];
        if (awayP && this.ball.owner && this.ball.owner.team !== awayP.team) {
          this.tryTackle(awayP, this.ball.owner, !!pkt.aggressive);
        }
      }
    }

    applyRemoteState(state) {
      if (!state) return;
      this.score = state.score || this.score;
      if (state.phase) this.phase = state.phase;
      if (typeof state.proRating === 'number') this.proRating = state.proRating;
      if (typeof state.proGoals === 'number') this.proGoals = state.proGoals;
      if (typeof state.proShots === 'number') this.proShots = state.proShots;
      this.ball.x = state.b[0]; this.ball.y = state.b[1]; this.ball.z = state.b[2];
      state.p.forEach((arr, i) => {
        const pl = this.players[i];
        if (!pl) return;
        pl.x = arr[0]; pl.z = arr[1]; pl.rotY = arr[2];
      });
      const lbl = state.clockLabel || `${String(state.min).padStart(2, '0')}'`;
      if (this.config.onMinute && (state.min !== this.lastMinReported || lbl !== this.lastClockLabel)) {
        this.lastMinReported = state.min;
        this.lastClockLabel = lbl;
        this.config.onMinute(state.min, lbl);
      }
      if (state.goalEvent && this.config.onScore) {
        this.config.onScore(this.score.home, this.score.away, state.goalEvent);
      }
      if (state.commentary && this.config.onCommentary) {
        this.config.onCommentary(state.commentary);
      }
      if (state.ended && this.running) {
        this.running = false;
        cancelAnimationFrame(this.raf);
        if (this.config.onFinish) this.config.onFinish(this.buildResultPayload());
      }
    }

    buildResultPayload() {
      return {
        home: this.score.home,
        away: this.score.away,
        phase: this.phase,
        cards: { ...this.cards },
        fouls: { ...this.foulCount },
        proRating: this.proRating,
        proGoals: this.proGoals,
        proShots: this.proShots,
        gkSaves: this.gkSaves,
        gkConceded: this.score.away
      };
    }

    getControlledPlayer() {
      this.ensureValidActivePlayers();
      if (this.isGkMode) return this.players[0];
      if (this.config.mode === 'pro') return this.players[4];
      if (this.config.mode === 'p2p_guest') return this.players[this.activeAwayIdx];
      return this.players[this.activeHomeIdx];
    }

    switchPlayer() {
      if (this.config.mode === 'pro' || this.isGkMode) return;
      const team = this.config.mode === 'p2p_guest' ? 'away' : 'home';
      let bestIdx = team === 'home' ? this.activeHomeIdx : this.activeAwayIdx;
      let bestD = Infinity;
      this.players.forEach((p, idx) => {
        if (p.team !== team || p.isGK || p.sentOff) return;
        const d = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
        if (d < bestD) { bestD = d; bestIdx = idx; }
      });
      if (team === 'home') this.activeHomeIdx = bestIdx;
      else this.activeAwayIdx = bestIdx;
    }

    // ==============================================================
    // REFEREEING: FOULS, CARDS, FREE KICKS, IN-MATCH PENALTIES, CORNERS
    // ==============================================================
    tryTackle(tackler, victim, aggressive = false) {
      if (!tackler || !victim || tackler.team === victim.team || tackler.sentOff || victim.sentOff) return false;
      const d = Math.hypot(tackler.x - victim.x, tackler.z - victim.z);
      const reach = aggressive ? 3.9 : 3.35;
      if (d > reach) return false;

      // Check if tackling from behind or sprinting recklessly
      const dx = victim.x - tackler.x;
      const dz = victim.z - tackler.z;
      const len = Math.hypot(dx, dz) + 0.001;
      const victimFwdX = Math.sin(victim.rotY);
      const victimFwdZ = Math.cos(victim.rotY);
      const fromBehind = ((dx / len) * victimFwdX + (dz / len) * victimFwdZ) > 0.45;
      const speedFast = Math.hypot(tackler.vx, tackler.vz) > tackler.speed * 0.92;

      const inVictimAttackBox = Math.abs(victim.x) > PITCH_W / 2 - 9.4
        && Math.abs(victim.z) < 10.2
        && Math.sign(victim.x) === (victim.team === 'home' ? 1 : -1);

      const slip = (this.weatherPreset && this.weatherPreset.foulSlip) || 0;
      let foulProb = (aggressive ? 0.30 : 0.12) + slip;
      if (fromBehind) foulProb += 0.18;
      if (speedFast) foulProb += 0.10;
      if (inVictimAttackBox) foulProb *= 0.62; // Penalties feel dramatic & realistic without happening constantly
      if (aggressive) tackler.slideAnim = 0.42;

      if (this.foulCooldown <= 0 && this.config.mode !== 'p2p_host' && this.config.mode !== 'p2p_guest' && Math.random() < foulProb) {
        this.callFoul(tackler, victim, fromBehind || aggressive, inVictimAttackBox);
        return true;
      }

      // Clean tackle wins the ball!
      victim.kickCooldown = 0.55;
      victim.tackleCooldown = 0.72;
      this.ball.owner = tackler;
      this.ball.lastTouchTeam = tackler.team;
      tackler.tackleCooldown = aggressive ? 0.8 : 0.55;
      const pushX = dx / len;
      const pushZ = dz / len;
      victim.x += pushX * 0.48;
      victim.z += pushZ * 0.48;
      this.clampPlayerPosition(victim);
      if (Math.random() < 0.35) {
        this.emitCommentary(this.pickLine([
          `¡Gran robo limpio de ${tackler.name} para recuperar la posesión!`,
          `Anticipación perfecta de ${tackler.name}, le quita el balón a ${victim.name}.`,
          `¡Bien al corte ${tackler.name}! Recupera y lanza la contra.`
        ]), 'normal', false);
      }
      return true;
    }

    callFoul(fouler, victim, hardFoul, inPenaltyBox) {
      this.foulCooldown = 7.5;
      this.foulCount[fouler.team]++;
      this.ball.owner = null;
      this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;

      // Determine card (Yellow / 2nd Yellow -> Red / Direct Red)
      let cardType = null; // 'yellow' | 'red' | null
      const teamOutfieldAlive = this.players.filter(p => p.team === fouler.team && !p.isGK && !p.sentOff).length;
      const canExpel = !fouler.isGK && teamOutfieldAlive > 2;

      if (inPenaltyBox || hardFoul || Math.random() < 0.68) {
        if (hardFoul && inPenaltyBox && canExpel && Math.random() < 0.22) {
          cardType = 'red';
        } else if (fouler.yellowCards >= 1 && canExpel) {
          cardType = 'red';
        } else {
          cardType = 'yellow';
        }
      }

      let cardText = '';
      if (cardType === 'yellow') {
        fouler.yellowCards++;
        if (fouler.team === 'home') this.cards.homeYellow++; else this.cards.awayYellow++;
        if (fouler.mesh && fouler.mesh.userData.cardMesh) {
          fouler.mesh.userData.cardMesh.visible = true;
        }
        cardText = `🟨 Amarilla a ${fouler.name}`;
      } else if (cardType === 'red') {
        fouler.sentOff = true;
        fouler.mesh.visible = false;
        fouler.x = 0; fouler.z = -PITCH_H - 12;
        if (fouler.team === 'home') this.cards.homeRed++; else this.cards.awayRed++;
        this.ensureValidActivePlayers();
        cardText = `🟥 ¡ROJA! ${fouler.name} expulsado`;
      }

      if (this.config.onCard) this.config.onCard({ ...this.cards });

      if (inPenaltyBox) {
        this.startInMatchPenalty(victim.team, fouler, cardType, cardText);
      } else {
        this.startFreeKick(victim.team, victim.x, victim.z, fouler, cardType, cardText);
      }
    }

    startFreeKick(attackTeam, fx, fz, fouler, cardType, cardText) {
      const dir = attackTeam === 'home' ? 1 : -1;
      const x = Math.max(-PITCH_W / 2 + 5.5, Math.min(PITCH_W / 2 - 5.5, fx));
      const z = Math.max(-PITCH_H / 2 + 2.5, Math.min(PITCH_H / 2 - 2.5, fz));
      const kicker = this.pickSetPieceTaker(attackTeam);
      if (!kicker) return;

      this.ball.x = x; this.ball.y = BALL_R; this.ball.z = z;
      this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
      this.ball.owner = null;

      // Position kicker behind the ball aiming toward opponent goal
      const goalX = dir * (PITCH_W / 2);
      const ang = Math.atan2(goalX - x, -z);
      kicker.x = x - Math.sin(ang) * 1.1;
      kicker.z = z - Math.cos(ang) * 1.1;
      kicker.rotY = ang;
      kicker.vx = 0; kicker.vz = 0;
      kicker.slideAnim = 0; kicker.kickAnim = 0;

      // Build 2-player 3D defensive wall 6.2m between ball and goal
      const defenders = this.players.filter(p => p.team !== attackTeam && !p.isGK && !p.sentOff);
      const perpX = -Math.cos(ang);
      const perpZ = Math.sin(ang);
      defenders.forEach((d, idx) => {
        if (idx < 2) {
          const offset = (idx === 0 ? -0.65 : 0.65);
          d.x = Math.max(-PITCH_W / 2 + 2, Math.min(PITCH_W / 2 - 2, x + Math.sin(ang) * 6.2 + perpX * offset));
          d.z = Math.max(-PITCH_H / 2 + 2, Math.min(PITCH_H / 2 - 2, z + Math.cos(ang) * 6.2 + perpZ * offset));
          d.rotY = ang + Math.PI;
        } else {
          d.x = d.hx; d.z = d.hz;
        }
        d.vx = 0; d.vz = 0;
      });

      // Position other attackers cleanly
      this.players.filter(p => p.team === attackTeam && !p.isGK && !p.sentOff && p !== kicker).forEach((m, idx) => {
        m.x = Math.max(-PITCH_W / 2 + 4, Math.min(PITCH_W / 2 - 4, x + dir * (4 + idx * 3.5)));
        m.z = Math.max(-PITCH_H / 2 + 3, Math.min(PITCH_H / 2 - 3, (idx % 2 === 0 ? -5.5 : 5.5)));
        m.vx = 0; m.vz = 0;
        this.clampPlayerPosition(m);
      });
      this.players.forEach(p => { if (!p.sentOff) { p.slideAnim = 0; p.gkDiveTimer = 0; this.clampPlayerPosition(p); resetPlayerGLBAnim(p.mesh); } });

      if (attackTeam === 'home' && !this.isGkMode && this.config.mode !== 'pro') {
        this.activeHomeIdx = this.players.indexOf(kicker);
      }

      const isUserTaker = attackTeam === 'home' && !this.isGkMode;
      this.setPiece = {
        type: 'freekick',
        team: attackTeam,
        kicker,
        x,
        z,
        timer: isUserTaker ? 4.5 : 1.15,
        isUserTaker
      };

      const bannerTitle = cardType === 'red' ? '🟥 ¡ROJA! TIRO LIBRE' : (cardType === 'yellow' ? '🟨 AMARILLA · FALTA' : 'FALTA · TIRO LIBRE');
      const bannerSub = cardText || `Tiro libre para ${attackTeam === 'home' ? this.config.homeClub.name : this.config.awayClub.name}`;
      this.emitEvent(bannerTitle, bannerSub, cardType || 'foul');
      const attClubName = attackTeam === 'home' ? this.config.homeClub.name : this.config.awayClub.name;
      if (cardType === 'red') {
        this.emitCommentary(`¡TARJETA ROJA! ${fouler.name} se marcha expulsado y deja a su equipo con uno menos. Tiro libre para ${attClubName}.`, 'red', true);
      } else if (cardType === 'yellow') {
        this.emitCommentary(`¡Falta dura de ${fouler.name}! El árbitro le muestra la amarilla y coloca la barrera para ${attClubName}.`, 'card', true);
      } else {
        this.emitCommentary(`Pita falta el colegiado sobre ${attClubName}. Ojo a este tiro libre con barrera.`, 'card', true);
      }
      if (isUserTaker) {
        this.showHudHint('TIRO LIBRE: apunta con el joystick y pulsa TIRO o PASE', 3.5);
      }
    }

    startCornerKick(attackTeam, cornerZSign) {
      const dir = attackTeam === 'home' ? 1 : -1;
      const x = dir * (PITCH_W / 2 - 0.8);
      const z = cornerZSign * (PITCH_H / 2 - 0.8);
      const kicker = this.pickSetPieceTaker(attackTeam);
      if (!kicker) return;

      this.ball.x = x; this.ball.y = BALL_R; this.ball.z = z;
      this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
      this.ball.owner = null;

      kicker.x = x - dir * 0.4;
      kicker.z = z + cornerZSign * 0.2;
      kicker.rotY = Math.atan2(dir * (PITCH_W / 2 - 7) - x, -z);
      kicker.vx = 0; kicker.vz = 0;

      // Put teammates & defenders inside penalty box for the corner
      this.players.filter(p => !p.isGK && !p.sentOff && p !== kicker).forEach((p, idx) => {
        p.x = dir * (PITCH_W / 2 - 6.5 - (idx % 3) * 2.2);
        p.z = ((idx % 4) - 1.5) * 3.2;
        p.vx = 0; p.vz = 0;
        p.slideAnim = 0; p.gkDiveTimer = 0;
        this.clampPlayerPosition(p);
      });
      this.players.forEach(p => { if (!p.sentOff) resetPlayerGLBAnim(p.mesh); });

      if (attackTeam === 'home' && !this.isGkMode && this.config.mode !== 'pro') {
        this.activeHomeIdx = this.players.indexOf(kicker);
      }

      const isUserTaker = attackTeam === 'home' && !this.isGkMode;
      this.setPiece = {
        type: 'corner',
        team: attackTeam,
        kicker,
        x,
        z,
        timer: isUserTaker ? 3.2 : 0.9,
        isUserTaker
      };
      this.emitEvent('CÓRNER', `Saque de esquina para ${attackTeam === 'home' ? this.config.homeClub.short : this.config.awayClub.short}`, 'corner');
      this.emitCommentary(`Saque de esquina a favor de ${attackTeam === 'home' ? this.config.homeClub.name : this.config.awayClub.name}. Suben los rematadores al área.`, 'normal', true);
      if (isUserTaker) this.showHudHint('CÓRNER: pulsa PASE (centro) o TIRO', 2.4);
    }

    startThrowIn(attackTeam, bx, bz) {
      const zSign = Math.sign(bz || 1);
      const x = Math.max(-PITCH_W / 2 + 2.5, Math.min(PITCH_W / 2 - 2.5, bx));
      const z = zSign * (PITCH_H / 2 - 0.75);
      const kicker = this.pickSetPieceTaker(attackTeam, x, z);
      if (!kicker) return;

      this.ball.x = x; this.ball.y = BALL_R; this.ball.z = z;
      this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
      this.ball.owner = kicker;
      this.ball.lastTouchTeam = attackTeam;
      kicker.x = x; kicker.z = z; kicker.vx = 0; kicker.vz = 0;
      kicker.rotY = zSign > 0 ? Math.PI : 0;

      if (attackTeam === 'home' && !this.isGkMode && this.config.mode !== 'pro') {
        this.activeHomeIdx = this.players.indexOf(kicker);
      }
      this.showHudHint(`Saque de banda (${attackTeam === 'home' ? this.config.homeClub.short : this.config.awayClub.short})`, 1.4);
      this.emitCommentary(`El balón se marcha por la banda. Pondrá rápido en juego ${attackTeam === 'home' ? this.config.homeClub.name : this.config.awayClub.name}.`, 'normal', false);
    }

    startGoalKick(defendTeam) {
      const gk = this.players.find(p => p.team === defendTeam && p.isGK);
      if (!gk) return;
      const dir = defendTeam === 'home' ? 1 : -1;
      gk.x = -dir * (PITCH_W / 2 - 3.6);
      gk.z = 0;
      gk.vx = 0; gk.vz = 0;
      gk.rotY = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      gk.gkDiveTimer = 0;
      gk.gkHold = 0.15;
      resetPlayerGLBAnim(gk.mesh);
      this.ball.owner = gk;
      this.ball.lastTouchTeam = defendTeam;
      this.ball.x = gk.x + dir * 0.9;
      this.ball.z = 0;
      this.ball.y = BALL_R;
      this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
      this.showHudHint(`Saque de puerta (${defendTeam === 'home' ? this.config.homeClub.short : this.config.awayClub.short})`, 1.5);
      this.emitCommentary(`Se pierde por línea de fondo. Sacará de puerta ${gk.name}.`, 'normal', false);
    }

    pickSetPieceTaker(team, refX = 0, refZ = 0) {
      const candidates = this.players.filter(p => p.team === team && !p.isGK && !p.sentOff);
      if (!candidates.length) return this.players.find(p => p.team === team && !p.sentOff);
      if (team === 'home' && this.config.mode === 'pro' && !this.players[4].sentOff) return this.players[4];
      candidates.sort((a, b) => Math.hypot(a.x - refX, a.z - refZ) - Math.hypot(b.x - refX, b.z - refZ));
      return candidates[0];
    }

    executeSetPiece(actionType) {
      if (!this.setPiece) return;
      const sp = this.setPiece;
      const kicker = sp.kicker;
      this.setPiece = null;
      if (!kicker || kicker.sentOff) return;

      const dir = sp.team === 'home' ? 1 : -1;
      this.ball.owner = kicker;
      this.ball.lastTouchTeam = sp.team;

      if (sp.type === 'corner') {
        // Whip a cross into the penalty box!
        const targetX = dir * (PITCH_W / 2 - 6.8 + (Math.random() - 0.5) * 3);
        const targetZ = (Math.random() - 0.5) * 6.5;
        const dx = targetX - sp.x;
        const dz = targetZ - sp.z;
        const dist = Math.hypot(dx, dz) + 0.01;
        this.ball.owner = null;
        this.ball.vx = (dx / dist) * 18.5;
        this.ball.vz = (dz / dist) * 18.5;
        this.ball.vy = 5.4;
        this.ball.lastShooter = kicker;
        kicker.kickCooldown = 0.5;
        kicker.kickAnim = 0.42;
        return;
      }

      if (actionType === 'pass') {
        this.performPass(kicker);
      } else {
        // Curled direct free kick over the wall toward the top corners!
        const goalX = dir * (PITCH_W / 2);
        const inp = sp.isUserTaker ? this.getCombinedInput() : { x: 0, z: 0 };
        const aimZ = sp.isUserTaker && Math.abs(inp.z) > 0.15
          ? Math.max(-GOAL_W / 2 + 0.55, Math.min(GOAL_W / 2 - 0.55, inp.z * (GOAL_W / 2 - 0.4)))
          : (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random() * 1.4);
        const dx = goalX - sp.x;
        const dz = aimZ - sp.z;
        const dist = Math.hypot(dx, dz) + 0.01;
        const power = Math.min(31, Math.max(23, dist * 1.25));
        this.ball.owner = null;
        this.ball.vx = (dx / dist) * power;
        this.ball.vz = (dz / dist) * power;
        this.ball.vy = 5.6;
        this.ball.lastShooter = kicker;
        kicker.kickCooldown = 0.5;
        kicker.kickAnim = 0.44;
      }
    }

    // In-match 3D Penalty Kick!
    startInMatchPenalty(attackTeam, fouler, cardType, cardText) {
      const dir = attackTeam === 'home' ? 1 : -1;
      const spotX = dir * 19.2;
      const goalX = dir * (PITCH_W / 2 - 0.6);
      const kicker = this.pickSetPieceTaker(attackTeam);
      const gk = this.players.find(p => p.team !== attackTeam && p.isGK);
      if (!kicker || !gk) return;

      this.ball.x = spotX; this.ball.y = BALL_R; this.ball.z = 0;
      this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
      this.ball.owner = null;

      kicker.x = spotX - dir * 2.1;
      kicker.z = 0;
      kicker.vx = 0; kicker.vz = 0;
      kicker.rotY = dir > 0 ? Math.PI / 2 : -Math.PI / 2;

      gk.x = goalX;
      gk.z = 0;
      gk.vx = 0; gk.vz = 0;
      gk.rotY = dir > 0 ? -Math.PI / 2 : Math.PI / 2;

      // Move all other players outside the penalty arc
      let lineIdx = 0;
      this.players.forEach(p => {
        if (!p.sentOff) { p.slideAnim = 0; p.gkDiveTimer = 0; p.kickAnim = 0; resetPlayerGLBAnim(p.mesh); }
        if (p === kicker || p === gk || p.sentOff) return;
        p.x = spotX - dir * (6.2 + (lineIdx % 2) * 1.6);
        p.z = ((lineIdx % 6) - 2.5) * 2.8;
        p.vx = 0; p.vz = 0;
        p.rotY = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        lineIdx++;
      });

      const isUserShooter = attackTeam === 'home' && !this.isGkMode;
      this.penaltyState = {
        team: attackTeam,
        dir,
        spotX,
        goalX: dir * (PITCH_W / 2),
        kicker,
        gk,
        isUserShooter,
        phase: 'choose', // 'choose' | 'anim'
        t: 0,
        dur: 0.92,
        shotZone: null,
        diveZone: null,
        saved: false
      };

      const title = cardType === 'red' ? '🟥 ¡ROJA Y PENALTI!' : (cardType === 'yellow' ? '🟨 ¡AMARILLA Y PENALTI!' : '¡PENALTI!');
      this.showHudHint('', 0);
      this.emitEvent(title, cardText || `Pena máxima para ${attackTeam === 'home' ? this.config.homeClub.name : this.config.awayClub.name}`, 'penalty');
      const penClub = attackTeam === 'home' ? this.config.homeClub.name : this.config.awayClub.name;
      this.emitCommentary(
        cardType === 'red'
          ? `¡ROJA Y PENALTI! ${fouler.name} expulsado. ${kicker.name} coloca el balón en los once metros para ${penClub}.`
          : `¡PENALTI SEÑALADO! Máxima tensión en el estadio: ${kicker.name} frente a ${gk.name} desde el punto fatídico.`,
        cardType === 'red' ? 'red' : 'penalty',
        true
      );

      if (this.config.onPenaltyStart) {
        this.config.onPenaltyStart({
          isUserShooter,
          team: attackTeam,
          kickerName: kicker.name,
          gkName: gk.name,
          cardText
        });
      } else {
        // Fallback auto-resolve if no UI callback connected
        const zones = Object.keys(GOAL_ZONES);
        this.resolveInMatchPenalty(zones[Math.floor(Math.random() * zones.length)]);
      }
    }

    resolveInMatchPenalty(userZoneKey) {
      if (!this.penaltyState || this.penaltyState.phase !== 'choose') return;
      const ps = this.penaltyState;
      const keys = Object.keys(GOAL_ZONES);
      const aiKey = keys[Math.floor(Math.random() * keys.length)];
      const shotKey = ps.isUserShooter ? (GOAL_ZONES[userZoneKey] ? userZoneKey : 'tr') : aiKey;
      const diveKey = ps.isUserShooter ? aiKey : (GOAL_ZONES[userZoneKey] ? userZoneKey : 'bc');
      ps.shotZone = GOAL_ZONES[shotKey];
      ps.diveZone = GOAL_ZONES[diveKey];
      ps.saved = (shotKey === diveKey);
      ps.phase = 'anim';
      ps.t = 0;
    }

    updateInMatchPenalty(dt) {
      const ps = this.penaltyState;
      if (!ps) return;
      if (ps.phase === 'choose') return;

      ps.t += dt;
      const p = Math.min(1, ps.t / ps.dur);
      const dir = ps.dir;
      // Map GOAL_ZONES x (-2.5..+2.5) to goal Z in Match3DEngine (looking along +X: left is -Z, right is +Z)
      const shotZ = dir * ps.shotZone.x;
      const diveZ = dir * ps.diveZone.x;

      if (p < 0.3) {
        ps.kicker.x = (ps.spotX - dir * 2.1) + dir * (p / 0.3) * 1.5;
        ps.kicker.vx = dir * 6.5;
        ps.kicker.vz = 0;
      } else {
        ps.kicker.vx = 0;
        if (p < 0.45) ps.kicker.kickAnim = 0.4;
        const bp = (p - 0.3) / 0.7;
        const targetX = ps.saved ? (ps.goalX - dir * 0.7) : (ps.goalX + dir * 1.1);
        const arc = Math.sin(bp * Math.PI) * 0.85;
        this.ball.x = ps.spotX + (targetX - ps.spotX) * bp;
        this.ball.y = BALL_R + (ps.shotZone.y - BALL_R) * bp + arc;
        this.ball.z = shotZ * bp;

        const dp = Math.min(1, bp * 1.18);
        ps.gk.z = diveZ * dp;
        ps.gk.vx = 0;
        ps.gk.vz = diveZ * 5;
      }
      this.replayRecordAccum += dt;
      if (this.replayRecordAccum >= 0.033) {
        this.replayRecordAccum = 0;
        this.recordReplayFrame();
      }

      if (p >= 1) {
        const saved = ps.saved;
        const attackTeam = ps.team;
        const kicker = ps.kicker;
        const gk = ps.gk;
        this.penaltyState = null;

        if (saved) {
          if (gk.team === 'home' && this.isGkMode) this.gkSaves++;
          this.emitEvent('¡PARADÓN DE PENALTI!', `${gk.name} detiene el lanzamiento`, 'save');
          this.emitCommentary(`¡PARADÓN EN EL PENALTI! ${gk.name} adivina la intención de ${kicker.name} y salva a su equipo.`, 'save', true);
          this.startGoalKick(gk.team);
        } else {
          if (attackTeam === 'home') this.score.home++; else this.score.away++;
          if (kicker.isPro) {
            this.proGoals++;
            this.proRating = Math.min(10, this.proRating + 1.1);
            if (this.config.onRating) this.config.onRating(this.proRating);
          }
          const goalTxt = `${kicker.name} (P) ${this.formatMinuteLabel()}`;
          this.goalPause = 0.85;
          this.pendingReplay = { goalSide: attackTeam === 'home' ? 1 : -1, label: goalTxt };
          if (this.phase === 'goldengoal') this.goldenGoalPendingEnd = true;
          this.emitCommentary(`¡GOOOOL DE PENALTI! ${kicker.name} no perdona desde los once metros y pone el ${this.score.home}-${this.score.away}.`, 'goal', true);
          if (this.config.onScore) this.config.onScore(this.score.home, this.score.away, goalTxt);
        }
      }
    }

    formatMinuteLabel() {
      if (this.phase === 'goldengoal') return 'GOL ORO';
      if (this.phase === 'extratime') return `PR ${this.lastMinReported}'`;
      return `${String(this.lastMinReported).padStart(2, '0')}'`;
    }

    triggerPass() {
      if (this.replayState) { this.skipReplay(); return; }
      if (this.penaltyState) return;
      if (this.setPiece && this.setPiece.isUserTaker) {
        this.executeSetPiece('pass');
        return;
      }
      if (this.config.mode === 'p2p_guest') {
        if (this.config.onSendInput) this.config.onSendInput({ ...this.getCombinedInput(), pass: true });
        return;
      }
      const ctrl = this.getControlledPlayer();
      if (this.config.mode === 'pro' && this.ball.owner && this.ball.owner.team === 'home' && this.ball.owner !== ctrl) {
        this.performPass(this.ball.owner, ctrl);
        return;
      }
      if (!this.isGkMode && this.config.mode !== 'pro' && this.ball.owner !== ctrl) {
        const distToBall = ctrl ? Math.hypot(ctrl.x - this.ball.x, ctrl.z - this.ball.z) : 99;
        if (this.ball.owner && this.ball.owner.team !== ctrl.team && distToBall < 3.0) {
          this.tryTackle(ctrl, this.ball.owner, false);
        } else {
          this.switchPlayer();
        }
        return;
      }
      this.performPass(ctrl);
    }

    triggerShoot(shotOpts = null) {
      if (this.replayState) { this.skipReplay(); return; }
      if (this.penaltyState) return;
      if (this.setPiece && this.setPiece.isUserTaker) {
        this.executeSetPiece('shoot');
        return;
      }
      if (this.config.mode === 'p2p_guest') {
        if (this.config.onSendInput) this.config.onSendInput({ ...this.getCombinedInput(), shoot: true, shotOpts });
        return;
      }
      const ctrl = this.getControlledPlayer();
      if (this.isGkMode && ctrl && ctrl.isGK && this.ball.owner !== ctrl) {
        const inp = this.getCombinedInput();
        const len = Math.hypot(inp.x, inp.z);
        let wx = len > 0.12 ? (-inp.z / len) * 0.45 : 0;
        let wz = len > 0.12 ? (inp.x / len) : Math.sign(this.ball.z - ctrl.z || 1);
        const wlen = Math.hypot(wx, wz) || 1;
        wx /= wlen; wz /= wlen;
        this.gkDiveDir = { x: wx, z: wz };
        this.gkDive = 0.45;
        this.gkStopBoost = 1.25;
        ctrl.vx = wx * ctrl.speed * 1.85;
        ctrl.vz = wz * ctrl.speed * 1.85;
        this.showHudHint('¡Estirada! Mantén la dirección del joystick.', 1.4);
        return;
      }
      // Without ball in normal/Pro mode: sliding/standing tackle with real foul risk!
      if (ctrl && this.ball.owner !== ctrl) {
        this.triggerTackle(true);
        return;
      }
      this.performShoot(ctrl, shotOpts);
    }

    performPass(player, forcedTarget = null) {
      if (!player || player.sentOff || this.ball.owner !== player) {
        if (player && this.ball.owner && this.ball.owner.team !== player.team) {
          this.tryTackle(player, this.ball.owner, false);
        }
        return;
      }
      let target = forcedTarget;
      if (!target) {
        const mates = this.players.filter(p => p.team === player.team && p !== player && !p.isGK && !p.sentOff);
        let bestScore = -999;
        const dirX = Math.sin(player.rotY);
        const dirZ = Math.cos(player.rotY);
        mates.forEach(m => {
          const dx = m.x - player.x;
          const dz = m.z - player.z;
          const dist = Math.hypot(dx, dz) + 0.01;
          const align = (dx * dirX + dz * dirZ) / dist;
          const sc = align * 20 - dist * 0.35;
          if (sc > bestScore) { bestScore = sc; target = m; }
        });
      }
      if (!target) return;
      const dx = target.x - player.x;
      const dz = target.z - player.z;
      const dist = Math.hypot(dx, dz) + 0.01;
      const spd = Math.min(22, Math.max(13, dist * 1.15));
      this.ball.owner = null;
      this.ball.vx = (dx / dist) * spd;
      this.ball.vz = (dz / dist) * spd;
      this.ball.vy = 1.6;
      this.ball.lastTouchTeam = player.team;
      player.kickCooldown = 0.35;
      player.kickAnim = 0.36;
      if (player.isPro) {
        this.proRating = Math.min(10, this.proRating + 0.12);
        if (this.config.onRating) this.config.onRating(this.proRating);
      }
      if (Math.random() < 0.25) {
        const clubName = player.team === 'home' ? this.config.homeClub.name : this.config.awayClub.name;
        this.emitCommentary(this.pickLine([
          `Buena combinación de ${player.name} buscando a ${target.name} entre líneas.`,
          `Toca con criterio ${clubName}: ${player.name} abre juego para ${target.name}.`,
          `${player.name} filtra el pase hacia ${target.name}, crece el peligro.`
        ]), 'normal', false);
      }
    }

    performShoot(player, shotOpts = null) {
      if (!player || player.sentOff || this.ball.owner !== player) return;
      const goalX = player.team === 'home' ? PITCH_W / 2 : -PITCH_W / 2;
      const oppGK = this.players.find(p => p.team !== player.team && p.isGK);
      const isUser = player === this.getControlledPlayer() && !player.isGK;

      const shotType = (shotOpts && shotOpts.type) || 'normal';
      const pwrNorm = Math.max(0.25, Math.min(1.0, (shotOpts && typeof shotOpts.power === 'number') ? shotOpts.power : (0.58 + Math.random() * 0.25)));

      let aimZ;
      if (player.isGK) {
        aimZ = Math.max(-PITCH_H / 2 + 2, Math.min(PITCH_H / 2 - 2, player.z * 0.35 + (Math.random() - 0.5) * 8));
      } else if (isUser) {
        const inp = this.getCombinedInput();
        const dirZInput = this.isDownfieldCamera() ? inp.x : inp.z;
        if (Math.abs(dirZInput) > 0.14) {
          aimZ = Math.max(-GOAL_W / 2 + 0.32, Math.min(GOAL_W / 2 - 0.32, dirZInput * (GOAL_W / 2 - 0.25)));
        } else if (oppGK) {
          const openSide = oppGK.z >= 0 ? -1 : 1;
          aimZ = openSide * (1.85 + Math.random() * (GOAL_W / 2 - 2.25));
        } else {
          aimZ = (Math.random() - 0.5) * (GOAL_W - 1.2);
        }
      } else {
        const openSide = oppGK ? (oppGK.z >= 0 ? -1 : 1) : (Math.random() < 0.5 ? -1 : 1);
        aimZ = openSide * (1.3 + Math.random() * (GOAL_W / 2 - 1.8));
      }

      if (!player.isGK && pwrNorm > 0.94) {
        aimZ += (Math.random() - 0.5) * 1.15;
      }

      let speed = 22 + pwrNorm * 11.5;
      let vy = 2.4 + pwrNorm * 3.9;
      let curveZ = 0;

      if (player.isGK) {
        speed = 21 + Math.random() * 5;
        vy = 5.4;
      } else if (shotType === 'finesse') {
        speed = 21 + pwrNorm * 9.5;
        vy = 3.2 + pwrNorm * 3.2;
        const curveSign = aimZ >= 0 ? 1 : -1;
        curveZ = curveSign * (4.8 + pwrNorm * 2.8);
        aimZ -= curveSign * 0.95;
      } else if (shotType === 'chip') {
        speed = 14.5 + pwrNorm * 5.8;
        vy = 7.4 + pwrNorm * 2.6;
      } else if (shotType === 'power') {
        speed = 29 + pwrNorm * 10.5;
        vy = 2.2 + pwrNorm * 2.8;
      } else if (shotType === 'low') {
        speed = 25 + pwrNorm * 9.0;
        vy = 0.55 + pwrNorm * 0.7;
      }

      const fdx = goalX - player.x;
      const fdz = aimZ - player.z;
      const fdist = Math.hypot(fdx, fdz) + 0.01;

      this.ball.owner = null;
      this.ball.vx = (fdx / fdist) * speed;
      this.ball.vz = (fdz / fdist) * speed;
      this.ball.vy = vy;
      this.ball.curveZ = curveZ;
      this.ball.shotType = shotType;
      this.ball.shotPower = pwrNorm;
      this.ball.gkCheckedHome = false;
      this.ball.gkCheckedAway = false;
      this.ball.unstoppable = false;
      this.ball.lastTouchTeam = player.team;
      this.ball.lastShooter = player;
      player.kickCooldown = 0.45;
      player.kickAnim = 0.42;
      if (this.isGkMode && player.team === 'away') {
        this.showHudHint('¡TIRO RIVAL! Mueve el joystick y pulsa ESTIRADA', 2.2);
      }
      if (player.isPro) {
        this.proShots++;
        this.proRating = Math.min(10, this.proRating + 0.18);
        if (this.config.onRating) this.config.onRating(this.proRating);
      }
      if (!player.isGK) {
        const shotLines = {
          finesse: [
            `¡Qué rosca busca ${player.name}! Tiro colocado con efecto hacia el palo largo.`,
            `¡Disparo colocado de ${player.name} buscando la escuadra con calidad!`
          ],
          chip: [
            `¡QUÉ VASELINA DE ${player.name}! Intenta picarla por encima del portero.`,
            `¡Toque sutil de ${player.name} de vaselina, la grada contiene el aliento!`
          ],
          power: [
            `¡MISIL DE ${player.name}! Tiro potente a toda velocidad hacia la portería.`,
            `¡ZAPATAZO TREMENDO de ${player.name}! Se estremece el estadio.`
          ],
          low: [
            `¡Tiro raso y cruzado de ${player.name} pegado al césped!`,
            `¡Busca la base del palo ${player.name} con un disparo raso envenenado!`
          ],
          normal: [
            `¡SE ANIMA ${player.name}! Disparo potente buscando la portería.`,
            `¡Chut peligroso de ${player.name} hacia la escuadra!`,
            `¡Latigazo de ${player.name} desde la frontal, allá va el balón!`
          ]
        };
        this.emitCommentary(this.pickLine(shotLines[shotType] || shotLines.normal), 'normal', false);
      }
    }

    evaluateGKShotReaction(gk) {
      if (!gk || !gk.isGK || this.ball.owner) return;
      if (this.isGkMode && gk.team === 'home') return;
      const checkedFlag = gk.team === 'home' ? 'gkCheckedHome' : 'gkCheckedAway';
      if (this.ball[checkedFlag]) return;

      const movingToward = gk.team === 'home' ? (this.ball.vx < -6.5) : (this.ball.vx > 6.5);
      if (!movingToward) return;
      const goalX = gk.team === 'home' ? -PITCH_W / 2 : PITCH_W / 2;
      const distX = Math.abs(goalX - this.ball.x);
      if (distX > 14.5 || distX < 1.2) return;

      this.ball[checkedFlag] = true;

      const tReach = Math.max(0.08, Math.abs((gk.x - this.ball.x) / (this.ball.vx || 1)));
      const predZ = this.ball.z + this.ball.vz * tReach + 0.5 * (this.ball.curveZ || 0) * tReach * tReach;
      const predY = Math.max(BALL_R, this.ball.y + this.ball.vy * tReach - 0.5 * 14.5 * tReach * tReach);

      const clampedZ = Math.max(-GOAL_W / 2 + 0.35, Math.min(GOAL_W / 2 - 0.35, predZ));
      gk.gkDiveTimer = 0.58;
      gk.gkDiveTargetZ = clampedZ;
      gk.gkDiveHeight = Math.min(2.1, Math.max(0.25, predY));
      gk.gkDiveDirZ = clampedZ >= gk.z ? 1 : -1;

      if (Math.abs(predZ) > GOAL_W / 2 + 0.2 || predY > GOAL_H + 0.25) return;

      const stats = gk.gkStats || resolveGKAttributes(gk.ovr);
      const shooterOvr = (this.ball.lastShooter && this.ball.lastShooter.ovr) || 84;
      const cornerRatio = Math.min(1.0, Math.abs(predZ) / (GOAL_W / 2 - 0.25));
      const lateralDist = Math.abs(predZ - gk.z);
      const ballSpeed = Math.hypot(this.ball.vx, this.ball.vz);

      let shotThreat = 49
        + (shooterOvr - 82) * 0.55
        + cornerRatio * 20
        + Math.min(15, Math.max(-4, (ballSpeed - 19) * 0.78))
        + Math.min(14, lateralDist * 3.2);

      const st = this.ball.shotType || 'normal';
      if (st === 'finesse') shotThreat += 8.0 + cornerRatio * 4.5;
      else if (st === 'power') shotThreat += 9.5;
      else if (st === 'low') shotThreat += 6.5 + cornerRatio * 3.5;
      else if (st === 'chip') {
        const gkOut = Math.abs(gk.x - gk.hx);
        shotThreat += gkOut > 1.0 ? 18 : 4;
      }
      const pw = this.ball.shotPower || 0.65;
      if (pw >= 0.55 && pw <= 0.88) shotThreat += 5.5;
      else if (pw < 0.38) shotThreat -= 11;
      if (lateralDist < 0.78 && ballSpeed < 30) shotThreat -= 9;

      // Balanced curve compressed from both ends: low-OVR GKs are solid (only mildly easy),
      // elite GKs are moderately challenging (never unbeatable walls).
      const gkRating = stats.ovr * 0.40 + stats.div * 0.22 + stats.ref * 0.24 + stats.pos * 0.14;
      const gkDelta = Math.max(-9, Math.min(9, gkRating - 83));
      const gkScore = 80.2 + gkDelta * 0.42 + (Math.random() - 0.5) * 15;

      if (shotThreat > gkScore) {
        this.ball.unstoppable = true;
        gk.gkDiveTargetZ = gk.z + (clampedZ - gk.z) * 0.62;
      } else {
        this.ball.unstoppable = false;
      }
    }

    getCombinedInput() {
      let ix = this.input.x;
      let iz = this.input.z;
      if (this.keys['ArrowLeft'] || this.keys['KeyA']) ix -= 1;
      if (this.keys['ArrowRight'] || this.keys['KeyD']) ix += 1;
      if (this.keys['ArrowUp'] || this.keys['KeyW']) iz -= 1;
      if (this.keys['ArrowDown'] || this.keys['KeyS']) iz += 1;
      const len = Math.hypot(ix, iz);
      if (len > 1) { ix /= len; iz /= len; }
      const sprint = this.input.sprint || !!this.keys['ShiftLeft'] || !!this.keys['ShiftRight'];
      return { x: ix, z: iz, sprint };
    }

    start() {
      this.running = true;
      this.lastTime = performance.now();
      if (!this.kickoffCommented && this.config.mode !== 'p2p_guest') {
        this.kickoffCommented = true;
        const weatherNote = this.weatherType === 'rain'
          ? ' ¡Llueve con fuerza y el césped está rapidísimo!'
          : (this.weatherType === 'snow'
            ? ' ¡Nieva sobre el estadio, balón naranja sobre el césped!'
            : (this.weatherType === 'fog' ? ' La niebla envuelve las gradas en un ambiente espectacular.' : ''));
        this.emitCommentary(this.pickLine([
          `¡Pita el árbitro! Arranca el partidazo entre ${this.config.homeClub.name} y ${this.config.awayClub.name}.${weatherNote}`,
          `¡Rueda el balón en el estadio! ${this.config.homeClub.name} frente a ${this.config.awayClub.name} en directo.${weatherNote}`
        ]), 'normal', true);
      }
      const loop = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (now - this.lastTime) / 1000);
        this.lastTime = now;
        this.update(dt);
        this.render(now, dt);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
      cancelAnimationFrame(this.raf);
      this.clearWeatherParticles();
      window.removeEventListener('keydown', this._kd);
      window.removeEventListener('keyup', this._ku);
      window.removeEventListener('resize', this._onResize);
      if (this.hud && this.hud.parentNode) this.hud.parentNode.removeChild(this.hud);
      if (this.renderer) {
        this.renderer.dispose();
        this.renderer = null;
      }
    }

    finishCurrentPhase() {
      this.running = false;
      cancelAnimationFrame(this.raf);
      if (this.score.home === this.score.away) {
        this.emitCommentary(`¡Pitido final con empate ${this.score.home}-${this.score.away}! Hora de elegir cómo desempatar.`, 'penalty', true);
      } else {
        const winner = this.score.home > this.score.away ? this.config.homeClub.name : this.config.awayClub.name;
        this.emitCommentary(`¡FINAL DEL PARTIDO! Victoria de ${winner} por ${this.score.home}-${this.score.away}.`, 'goal', true);
      }
      if (this.config.onSendSync) {
        this.config.onSendSync(this.packSyncState(this.lastMinReported, null, true));
      }
      if (this.config.onFinish) {
        this.config.onFinish(this.buildResultPayload());
      }
    }

    update(dt) {
      const inp = this.getCombinedInput();
      dt = Math.max(0.001, Math.min(0.05, dt));
      if (this.gkStopBoost > 0) this.gkStopBoost = Math.max(0, this.gkStopBoost - dt);
      if (this.foulCooldown > 0) this.foulCooldown = Math.max(0, this.foulCooldown - dt);
      if (this.commentaryCooldown > 0) this.commentaryCooldown = Math.max(0, this.commentaryCooldown - dt);
      if (this.hudHintTimer > 0) {
        this.hudHintTimer = Math.max(0, this.hudHintTimer - dt);
        if (this.hudHintTimer === 0 && this.hud) this.hud.style.display = 'none';
      }

      if (this.config.mode === 'p2p_guest') {
        this.syncAccum += dt;
        if (this.syncAccum >= 0.045) {
          this.syncAccum = 0;
          if (this.config.onSendInput) this.config.onSendInput(inp);
        }
        return;
      }

      // In-match Penalty pauses clock & runs dedicated penalty animation
      if (this.penaltyState) {
        this.updateInMatchPenalty(dt);
        return;
      }

      // Instant 3D Goal Replay playback (smooth 0.52x slow-motion)
      if (this.replayState) {
        const rs = this.replayState;
        rs.cursor += dt * rs.fps * rs.speed;
        const maxIdx = rs.frames.length - 1;
        if (rs.cursor >= maxIdx) {
          this.skipReplay();
          return;
        }
        const idx0 = Math.floor(rs.cursor);
        const idx1 = Math.min(maxIdx, idx0 + 1);
        const alpha = rs.cursor - idx0;
        const f0 = rs.frames[idx0];
        const f1 = rs.frames[idx1];
        this.ball.x = f0.b[0] + (f1.b[0] - f0.b[0]) * alpha;
        this.ball.y = f0.b[1] + (f1.b[1] - f0.b[1]) * alpha;
        this.ball.z = f0.b[2] + (f1.b[2] - f0.b[2]) * alpha;
        this.ball.vx = (f1.b[0] - f0.b[0]) * rs.fps * rs.speed;
        this.ball.vz = (f1.b[2] - f0.b[2]) * rs.fps * rs.speed;
        this.players.forEach((pl, i) => {
          const p0 = f0.p[i];
          const p1 = f1.p[i];
          if (!p0 || !p1) return;
          pl.x = p0[0] + (p1[0] - p0[0]) * alpha;
          pl.z = p0[1] + (p1[1] - p0[1]) * alpha;
          pl.rotY = lerpAngle(p0[2], p1[2], alpha);
          const spd = (p0[3] + (p1[3] - p0[3]) * alpha) * rs.speed;
          pl.vx = Math.sin(pl.rotY) * spd;
          pl.vz = Math.cos(pl.rotY) * spd;
          pl.kickAnim = p0[4] ? 0.32 : 0;
          pl.gkDiveTimer = p0[5] ? 0.3 : 0;
          if (p0[5]) pl.gkDiveDirZ = p0[5];
          pl.slideAnim = p0[6] ? 0.25 : 0;
          pl.mesh.visible = !p0[7];
        });
        return;
      }

      // Post-goal celebration pause
      if (this.goalPause > 0) {
        this.goalPause -= dt;
        // Let the ball naturally settle inside the goal net instead of freezing mid-air
        if (!this.ball.owner) {
          this.ball.x += this.ball.vx * dt;
          this.ball.z += this.ball.vz * dt;
          this.ball.y += this.ball.vy * dt;
          this.ball.vy -= 14.5 * dt;
          if (this.ball.y < BALL_R) {
            this.ball.y = BALL_R;
            this.ball.vy = Math.abs(this.ball.vy) > 1.2 ? -this.ball.vy * 0.35 : 0;
          }
          const maxNetX = PITCH_W / 2 + 2.05;
          if (Math.abs(this.ball.x) > maxNetX) {
            this.ball.x = Math.sign(this.ball.x) * maxNetX;
            this.ball.vx *= -0.22;
            this.ball.vz *= 0.45;
          }
          if (Math.abs(this.ball.x) > PITCH_W / 2 && Math.abs(this.ball.z) > GOAL_W / 2 - 0.35) {
            this.ball.z = Math.sign(this.ball.z) * (GOAL_W / 2 - 0.35);
            this.ball.vz *= -0.25;
          }
          this.ball.vx *= Math.pow(0.24, dt);
          this.ball.vz *= Math.pow(0.24, dt);
        }
        if (this.pendingReplay && this.goalPause > 0.25) {
          this.replayRecordAccum += dt;
          if (this.replayRecordAccum >= 0.033) {
            this.replayRecordAccum = 0;
            this.recordReplayFrame();
          }
        }
        if (this.goalPause <= 0) {
          const allowReplay = this.pendingReplay && this.config.mode !== 'p2p_host' && this.config.mode !== 'p2p_guest';
          if (allowReplay) {
            const info = this.pendingReplay;
            this.pendingReplay = null;
            if (this.startGoalReplay(info)) return;
          }
          if (this.goldenGoalPendingEnd) {
            this.finishCurrentPhase();
            return;
          }
          this.resetKickoff();
        }
        return;
      }

      // Free kick / corner set piece pause
      if (this.setPiece) {
        this.setPiece.timer -= dt;
        if (this.setPiece.timer <= 0) {
          this.executeSetPiece(this.setPiece.type === 'corner' ? 'pass' : 'shoot');
        }
        return;
      }

      // Match clock
      this.elapsed += dt;
      if (this.isGkMode && !this.gkHintShown) {
        this.gkHintShown = true;
        this.showHudHint('PORTERO: mueve el joystick · ESTIRADA para parar · DESPEJE para sacar', 4.5);
      }

      if (this.phase === 'regular') {
        const matchMin = Math.min(90, Math.floor((this.elapsed / this.durationSec) * 90));
        if (matchMin !== this.lastMinReported) {
          this.lastMinReported = matchMin;
          if (this.config.onMinute) this.config.onMinute(matchMin, `${String(matchMin).padStart(2, '0')}'`);
          if (matchMin >= 45 && !this.halftimeCommented) {
            this.halftimeCommented = true;
            this.emitCommentary(`Ecuador del partido, minuto 45 con el marcador ${this.score.home}-${this.score.away}. ¡Todo abierto!`, 'normal', true);
          } else if (matchMin >= 80 && !this.lateMatchCommented && Math.abs(this.score.home - this.score.away) <= 1) {
            this.lateMatchCommented = true;
            this.emitCommentary(`¡Recta final de infarto en el minuto ${matchMin}! Cualquier detalle decide el partido.`, 'normal', true);
          }
        }
        if (this.elapsed >= this.durationSec) {
          this.finishCurrentPhase();
          return;
        }
      } else if (this.phase === 'extratime') {
        const matchMin = Math.min(120, 90 + Math.floor((this.elapsed / this.durationSec) * 30));
        if (matchMin !== this.lastMinReported) {
          this.lastMinReported = matchMin;
          if (this.config.onMinute) this.config.onMinute(matchMin, `PR ${matchMin}'`);
        }
        if (this.elapsed >= this.durationSec) {
          this.finishCurrentPhase();
          return;
        }
      }

      // Auto-select closest active home player in normal / p2p_host mode
      if (this.config.mode !== 'pro' && !this.isGkMode) {
        if (this.ball.owner && this.ball.owner.team === 'home' && !this.ball.owner.isGK && !this.ball.owner.sentOff) {
          this.activeHomeIdx = this.players.indexOf(this.ball.owner);
        } else {
          let bi = this.activeHomeIdx, bd = Infinity;
          this.players.forEach((p, idx) => {
            if (p.team === 'home' && !p.isGK && !p.sentOff) {
              const d = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
              if (d < bd) { bd = d; bi = idx; }
            }
          });
          this.activeHomeIdx = bi;
        }
      }
      if (this.config.mode === 'p2p_host') {
        if (this.ball.owner && this.ball.owner.team === 'away' && !this.ball.owner.isGK && !this.ball.owner.sentOff) {
          this.activeAwayIdx = this.players.indexOf(this.ball.owner);
        } else {
          let bi = this.activeAwayIdx, bd = Infinity;
          this.players.forEach((p, idx) => {
            if (p.team === 'away' && !p.isGK && !p.sentOff) {
              const d = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
              if (d < bd) { bd = d; bi = idx; }
            }
          });
          this.activeAwayIdx = bi;
        }
      }

      // Move players & resolve pickups/tackles
      if (!this.isGkMode) {
        const userTeam = this.config.mode === 'p2p_guest' ? 'away' : 'home';
        const nextCtrlMode = (this.ball.owner && this.ball.owner.team !== userTeam) ? 'defense' : 'attack';
        if (nextCtrlMode !== this.controlMode) {
          this.controlMode = nextCtrlMode;
          if (nextCtrlMode === 'attack') this.secondDefActive = false;
          if (this.config.onControlMode) this.config.onControlMode(nextCtrlMode);
        }
      }

      if (!this.ball.owner) {
        this.evaluateGKShotReaction(this.players[0]);
        this.evaluateGKShotReaction(this.players[5]);
      }

      let stoppedByFoul = false;
      this.players.forEach((p, idx) => {
        if (p.sentOff || stoppedByFoul) return;
        if (p.kickCooldown > 0) p.kickCooldown -= dt;
        if (p.tackleCooldown > 0) p.tackleCooldown -= dt;
        if (p.aiActionCooldown > 0) p.aiActionCooldown -= dt;
        if (p.slideAnim > 0) p.slideAnim = Math.max(0, p.slideAnim - dt);
        if (p.skillBoost > 0) p.skillBoost = Math.max(0, p.skillBoost - dt);
        if (p.gkDiveTimer > 0) p.gkDiveTimer = Math.max(0, p.gkDiveTimer - dt);

        const isHomeUser = this.isGkMode ? idx === 0 : (this.config.mode === 'pro' ? p.isPro : idx === this.activeHomeIdx);
        const isAwayUser = (this.config.mode === 'p2p_host' && idx === this.activeAwayIdx);

        if (isHomeUser) {
          const downfieldCam = this.isDownfieldCamera();
          if (this.isGkMode && p.isGK && this.gkDive > 0) {
            const diveSp = p.speed * 1.85;
            p.vx = this.gkDiveDir.x * diveSp;
            p.vz = this.gkDiveDir.z * diveSp;
          } else if (p.slideAnim > 0) {
            p.vx *= Math.pow(0.22, dt);
            p.vz *= Math.pow(0.22, dt);
          } else {
            const boost = p.skillBoost > 0 ? 1.48 : (inp.sprint ? 1.32 : 1.0);
            const sp = p.speed * boost;
            p.vx = (downfieldCam ? -inp.z : inp.x) * sp;
            p.vz = (downfieldCam ? inp.x : inp.z) * sp;
          }
        } else if (isAwayUser) {
          const sp = p.speed * (this.remoteInput.sprint ? 1.32 : 1.0);
          p.vx = this.remoteInput.x * sp;
          p.vz = this.remoteInput.z * sp;
        } else {
          this.updateAI(p, dt);
        }

        p.x += p.vx * dt;
        p.z += p.vz * dt;
        this.clampPlayerPosition(p);
        if (p.isGK && this.isGkMode && this.gkDive > 0) this.gkDive = Math.max(0, this.gkDive - dt);
        if (Math.hypot(p.vx, p.vz) > 0.55) {
          const targetRot = Math.atan2(p.vx, p.vz);
          p.rotY = lerpAngle(p.rotY, targetRot, 1 - Math.exp(-15 * dt));
        }

        // Ball pickup / interception / AI tackle
        if (!p.kickCooldown || p.kickCooldown <= 0) {
          const distB = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
          const gkStatReach = p.isGK && p.gkStats ? (1.38 + (p.gkStats.div - 83) * 0.008 + (p.gkDiveTimer > 0 ? 0.44 : 0)) : 1.45;
          const pickRadius = p.isGK
            ? gkStatReach + (this.isGkMode && p.id === 'h0' ? this.gkStopBoost : 0)
            : 1.08;
          const maxPickY = p.isGK ? (p.gkDiveTimer > 0 ? 2.65 : 2.3) : 1.45;
          const isIncomingEnemyShot = !this.ball.owner && p.isGK && this.ball.lastShooter && this.ball.lastShooter.team !== p.team && Math.hypot(this.ball.vx, this.ball.vz) > 7;

          if (isIncomingEnemyShot && this.ball.unstoppable && !(this.isGkMode && p.team === 'home')) {
            return;
          }

          if (distB < pickRadius && this.ball.y < maxPickY) {
            const wasShot = isIncomingEnemyShot;
            if (wasShot) {
              if (p.team === 'home' && this.isGkMode) {
                this.gkSaves++;
                this.showHudHint(`¡PARADÓN! (${this.gkSaves}) Pulsa DESPEJE para sacar`, 2.6);
              }
              const stats = p.gkStats || resolveGKAttributes(p.ovr);
              const shotSpd = Math.hypot(this.ball.vx, this.ball.vz);
              const shouldParryToCorner = !(this.isGkMode && p.team === 'home')
                && shotSpd > 26
                && Math.random() < Math.max(0.20, Math.min(0.48, 0.34 - (stats.han - 83) * 0.01));

              if (shouldParryToCorner) {
                const outX = p.team === 'home' ? -1 : 1;
                const sideZ = this.ball.z >= 0 ? 1 : -1;
                this.ball.vx = outX * (6.5 + Math.random() * 4);
                this.ball.vz = sideZ * (11.5 + Math.random() * 4.5);
                this.ball.vy = 3.2;
                this.ball.curveZ = 0;
                this.ball.lastTouchTeam = p.team;
                p.kickCooldown = 0.5;
                this.emitCommentary(this.pickLine([
                  `¡MANOPLA SALVADORA DE ${p.name} (GRL ${stats.ovr})! Desvía el cañonazo lejos del arco.`,
                  `¡VUELO ESPECTACULAR DE ${p.name}! Saca con la punta de los dedos un disparo envenenado.`
                ]), 'save', true);
                return;
              }
              this.emitCommentary(this.pickLine([
                `¡PARADÓN y blocaje seguro de ${p.name} (GRL ${stats.ovr}) ante ${this.ball.lastShooter.name}!`,
                `¡Qué reflejos de ${p.name}! Se hace gigante bajo palos y atrapa el balón.`,
                `¡Salvador ${p.name}! Detiene un disparo que ya se cantaba como gol.`
              ]), 'save', true);
            }
            if (!this.ball.owner) {
              this.ball.owner = p;
              this.ball.lastTouchTeam = p.team;
              this.ball.curveZ = 0;
              this.ball.unstoppable = false;
            } else if (this.ball.owner.team !== p.team && p.tackleCooldown <= 0) {
              const stealChance = p.isGK ? 0.35 : 0.075;
              if (Math.random() < 1 - Math.pow(1 - stealChance, dt * 60)) {
                this.tryTackle(p, this.ball.owner, false);
                if (this.setPiece || this.penaltyState) stoppedByFoul = true;
              }
            }
          }
        }
      });

      if (stoppedByFoul) return;

      // Prevent players from overlapping / clipping inside each other
      this.resolvePlayerCollisions();

      // Ball physics
      let goalEvent = null;
      const registerGoal = (homeGoal, scorer) => {
        if (homeGoal) this.score.home++; else this.score.away++;
        if (scorer && scorer.isPro) {
          this.proGoals++;
          this.proRating = Math.min(10, this.proRating + 1.1);
          if (this.config.onRating) this.config.onRating(this.proRating);
        }
        goalEvent = `${scorer ? scorer.name : 'Gol'} ${this.formatMinuteLabel()}`;
        const canReplay = this.config.mode !== 'p2p_host' && this.config.mode !== 'p2p_guest';
        this.goalPause = canReplay ? 0.92 : 1.65;
        this.pendingReplay = canReplay ? { goalSide: homeGoal ? 1 : -1, label: goalEvent } : null;
        const scoringClub = homeGoal ? this.config.homeClub.name : this.config.awayClub.name;
        const scorerName = scorer ? scorer.name : scoringClub;
        if (this.phase === 'goldengoal') {
          this.goldenGoalPendingEnd = true;
          this.emitCommentary(`¡GOOOOL DE ORO DE ${scorerName.toUpperCase()}! ${scoringClub} gana al instante (${this.score.home}-${this.score.away}).`, 'goal', true);
        } else if (this.score.home === this.score.away) {
          this.emitCommentary(`¡GOOOOL DE ${scorerName.toUpperCase()}! Empata ${scoringClub} (${this.score.home}-${this.score.away}) y vuelve la emoción.`, 'goal', true);
        } else {
          this.emitCommentary(this.pickLine([
            `¡GOOOOL! ¡Golazo imparable de ${scorerName} para ${scoringClub}! (${this.score.home}-${this.score.away})`,
            `¡LO MARCÓ ${scorerName.toUpperCase()}! Definición clínica al fondo de la red, ${this.score.home}-${this.score.away}.`,
            `¡ESTALLA LA GRADA! ${scorerName} adelanta a ${scoringClub} en el ${this.formatMinuteLabel()}.`
          ]), 'goal', true);
        }
        if (this.config.onScore) this.config.onScore(this.score.home, this.score.away, goalEvent);
      };

      if (this.ball.owner) {
        const o = this.ball.owner;
        this.ball.x = Math.max(-PITCH_W / 2 + 1.2, Math.min(PITCH_W / 2 - 1.2, o.x + Math.sin(o.rotY) * 0.76));
        this.ball.z = Math.max(-PITCH_H / 2 + 0.6, Math.min(PITCH_H / 2 - 0.6, o.z + Math.cos(o.rotY) * 0.76));
        this.ball.y = BALL_R;
        this.ball.vx = o.vx; this.ball.vz = o.vz; this.ball.vy = 0;
        this.ball.curveZ = 0;

        if (o.isGK && !(this.isGkMode && o.team === 'home')) {
          o.gkHold = (o.gkHold || 0) + dt;
          if (o.gkHold > 0.65) {
            o.gkHold = 0;
            const dir = o.team === 'home' ? 1 : -1;
            this.ball.owner = null;
            this.ball.vx = dir * 18.5;
            this.ball.vz = (Math.random() - 0.5) * 10;
            this.ball.vy = 5.0;
            o.kickCooldown = 0.6;
          }
        }
      } else {
        if (this.ball.curveZ) {
          this.ball.vz += this.ball.curveZ * dt;
          this.ball.curveZ *= Math.pow(0.55, dt);
        }
        this.ball.x += this.ball.vx * dt;
        this.ball.z += this.ball.vz * dt;
        this.ball.y += this.ball.vy * dt;
        this.ball.vy -= 14.5 * dt;
        if (this.ball.y < BALL_R) {
          this.ball.y = BALL_R;
          this.ball.vy = Math.abs(this.ball.vy) > 1.6 ? -this.ball.vy * 0.46 : 0;
        }
        const weatherDamp = (this.weatherPreset && this.weatherPreset.damp) || 0.82;
        const damp = Math.pow(weatherDamp, dt);
        this.ball.vx *= damp;
        this.ball.vz *= damp;

        const inGoalZ = Math.abs(this.ball.z) < GOAL_W / 2 - 0.25 && this.ball.y < GOAL_H;
        const hitPost = Math.abs(this.ball.x) >= PITCH_W / 2 - 0.12
          && Math.abs(this.ball.x) <= PITCH_W / 2 + 0.55
          && ((Math.abs(Math.abs(this.ball.z) - GOAL_W / 2) < 0.34 && this.ball.y < GOAL_H + 0.25)
            || (Math.abs(this.ball.z) < GOAL_W / 2 && Math.abs(this.ball.y - GOAL_H) < 0.28));
        if (hitPost) {
          this.ball.x = Math.sign(this.ball.x) * (PITCH_W / 2 - 0.22);
          this.ball.vx = -this.ball.vx * 0.56;
          this.ball.vz += (this.ball.z >= 0 ? -1 : 1) * 2.8;
          this.ball.vy = Math.max(1.8, Math.abs(this.ball.vy) * 0.5);
          this.ball.curveZ = 0;
          this.emitCommentary('¡AL PALO! ¡Se estremece la madera y se salva la portería por centímetros!', 'save', true);
        } else if (this.ball.x > PITCH_W / 2 && inGoalZ) {
          const scorer = this.ball.lastShooter && this.ball.lastShooter.team === 'home'
            ? this.ball.lastShooter : this.players.find(p => p.team === 'home' && !p.isGK && !p.sentOff) || this.players[4];
          registerGoal(true, scorer);
        } else if (this.ball.x < -PITCH_W / 2 && inGoalZ) {
          const scorer = this.ball.lastShooter && this.ball.lastShooter.team === 'away'
            ? this.ball.lastShooter : this.players.find(p => p.team === 'away' && !p.isGK && !p.sentOff) || this.players[9];
          registerGoal(false, scorer);
        } else if (this.config.mode !== 'p2p_host') {
          // Real out-of-bounds: Corners, Goal Kicks & Throw-ins!
          if (Math.abs(this.ball.x) > PITCH_W / 2 + 0.25) {
            const crossedRight = this.ball.x > 0;
            const defendingTeam = crossedRight ? 'away' : 'home';
            const attackingTeam = crossedRight ? 'home' : 'away';
            if (this.ball.lastTouchTeam === defendingTeam) {
              this.startCornerKick(attackingTeam, Math.sign(this.ball.z || 1));
            } else {
              this.startGoalKick(defendingTeam);
            }
          } else if (Math.abs(this.ball.z) > PITCH_H / 2 + 0.25) {
            const throwTeam = this.ball.lastTouchTeam === 'home' ? 'away' : 'home';
            this.startThrowIn(throwTeam, this.ball.x, this.ball.z);
          }
        } else {
          if (Math.abs(this.ball.x) > PITCH_W / 2 - 0.4) {
            this.ball.x = Math.sign(this.ball.x) * (PITCH_W / 2 - 0.4);
            this.ball.vx *= -0.65;
          }
          if (Math.abs(this.ball.z) > PITCH_H / 2 - 0.4) {
            this.ball.z = Math.sign(this.ball.z) * (PITCH_H / 2 - 0.4);
            this.ball.vz *= -0.65;
          }
        }
      }

      // Dribble-in goal check
      // Sanitize ball coordinates against any numerical NaN
      if (!Number.isFinite(this.ball.x) || !Number.isFinite(this.ball.y) || !Number.isFinite(this.ball.z)) {
        this.ball.x = 0; this.ball.y = BALL_R; this.ball.z = 0;
        this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
        this.ball.owner = null;
      }

      // Record rolling 30fps snapshot for instant 3D Goal Replay
      this.replayRecordAccum += dt;
      if (this.replayRecordAccum >= 0.033) {
        this.replayRecordAccum = 0;
        this.recordReplayFrame();
      }

      // Sync P2P host state to guest
      if (this.config.mode === 'p2p_host' && this.config.onSendSync) {
        this.syncAccum += dt;
        if (this.syncAccum >= 0.045 || goalEvent || this.pendingP2PCommentary) {
          this.syncAccum = 0;
          this.config.onSendSync(this.packSyncState(this.lastMinReported, goalEvent, false));
        }
      }
    }

    packSyncState(min, goalEvent, ended) {
      const commentary = this.pendingP2PCommentary;
      this.pendingP2PCommentary = null;
      return {
        min,
        phase: this.phase,
        clockLabel: this.formatMinuteLabel(),
        score: this.score,
        proRating: this.proRating,
        proGoals: this.proGoals,
        proShots: this.proShots,
        goalEvent,
        commentary,
        ended,
        b: [+this.ball.x.toFixed(2), +this.ball.y.toFixed(2), +this.ball.z.toFixed(2)],
        p: this.players.map(pl => [+pl.x.toFixed(2), +pl.z.toFixed(2), +pl.rotY.toFixed(2)])
      };
    }

    updateAI(p, dt) {
      if (p.sentOff) { p.vx = 0; p.vz = 0; return; }
      if (p.isGK) {
        const stats = p.gkStats || resolveGKAttributes(p.ovr);
        const reactMult = 5.15 + (stats.pos - 83) * 0.05;
        const diveMult = 1.66 + (stats.div - 83) * 0.01;

        if (p.gkDiveTimer > 0) {
          const dz = p.gkDiveTargetZ - p.z;
          p.vx = (p.hx - p.x) * 2.2;
          p.vz = Math.max(-p.speed * diveMult, Math.min(p.speed * diveMult, dz * 8.5));
          return;
        }

        const goalX = p.team === 'home' ? -PITCH_W / 2 : PITCH_W / 2;
        const dirOut = p.team === 'home' ? 1 : -1;
        const ballDistFromGoal = Math.abs(this.ball.x - goalX);
        const rushOut = ballDistFromGoal < 14 ? Math.min(2.3, (14 - ballDistFromGoal) * 0.19) : 0;
        const targetX = p.hx + dirOut * rushOut;
        const zFactor = ballDistFromGoal < 12 ? 0.82 : 0.62;
        const targetZ = Math.max(-GOAL_W / 2 + 0.5, Math.min(GOAL_W / 2 - 0.5, this.ball.z * zFactor));

        p.vx = Math.max(-p.speed, Math.min(p.speed, (targetX - p.x) * 3.8));
        p.vz = Math.max(-p.speed * 1.15, Math.min(p.speed * 1.15, (targetZ - p.z) * reactMult));
        return;
      }

      const attackDir = p.team === 'home' ? 1 : -1;
      const tacticShift = p.team === 'home' ? (this.homeTactic.shift || 0) : 0;
      const pressMult = p.team === 'home' ? (this.homeTactic.press || 1.0) : 1.0;

      if (this.ball.owner === p) {
        const goalX = attackDir * (PITCH_W / 2);
        const distGoal = Math.hypot(goalX - p.x, -p.z);
        // Drive toward the shooting pocket outside the 6-yard box, never into the goalmouth
        const aimX = attackDir * (PITCH_W / 2 - 9.4);
        const aimZ = Math.max(-6.2, Math.min(6.2, p.z * 0.62));
        const dx = aimX - p.x;
        const dz = aimZ - p.z;
        const dist = Math.hypot(dx, dz) + 0.01;
        const moveSpd = distGoal < 9.5 ? p.speed * 0.72 : p.speed * 0.92;
        p.vx = (dx / dist) * moveSpd;
        p.vz = (dz / dist) * moveSpd;

        if (p.aiActionCooldown <= 0) {
          // Mandatory shot before reaching the 6-yard box so AI never walks into the goal
          const inWideCrossZone = distGoal < 15.0 && Math.abs(p.z) > 8.2;
          if (inWideCrossZone && Math.random() < 1 - Math.pow(1 - 0.08, dt * 60)) {
            this.performPass(p);
            p.aiActionCooldown = 0.85;
          } else if (distGoal < 8.6 || (distGoal < 10.6 && Math.random() < 1 - Math.pow(1 - 0.34, dt * 60))
            || (distGoal < 15.2 && Math.abs(p.z) < 9.2 && Math.random() < 1 - Math.pow(1 - 0.09, dt * 60))
            || (distGoal < 19.2 && Math.abs(p.z) < 7.8 && Math.random() < 1 - Math.pow(1 - 0.042, dt * 60))) {
            const aiShotType = Math.abs(p.z) > 3.4 ? 'finesse' : (distGoal > 13.5 ? 'power' : (Math.random() < 0.3 ? 'low' : 'normal'));
            this.performShoot(p, { type: aiShotType, power: 0.56 + Math.random() * 0.30 });
            p.aiActionCooldown = 0.85;
          } else if (Math.random() < 1 - Math.pow(1 - 0.014, dt * 60)) {
            this.performPass(p);
            p.aiActionCooldown = 0.95;
          }
        }
        return;
      }

      const distBall = Math.hypot(p.x - this.ball.x, p.z - this.ball.z);
      let isClosest = true;
      for (const other of this.players) {
        if (other.team === p.team && !other.isGK && !other.sentOff && other !== p) {
          if (Math.hypot(other.x - this.ball.x, other.z - this.ball.z) < distBall - 0.6) {
            isClosest = false; break;
          }
        }
      }

      let tx, tz;
      const secondDefPress = this.secondDefActive && p.team === 'home' && this.ball.owner && this.ball.owner.team !== 'home';
      if ((isClosest || secondDefPress) && (!this.ball.owner || this.ball.owner.team !== p.team)) {
        tx = this.ball.x;
        tz = this.ball.z;
      } else {
        const shift = this.ball.x * 0.42 + tacticShift;
        tx = Math.max(-PITCH_W / 2 + 4, Math.min(PITCH_W / 2 - 4, p.hx + shift));
        tz = Math.max(-PITCH_H / 2 + 3, Math.min(PITCH_H / 2 - 3, p.hz + this.ball.z * 0.25));
      }
      const dx = tx - p.x;
      const dz = tz - p.z;
      const d = Math.hypot(dx, dz) + 0.01;
      const spd = Math.min(p.speed * (secondDefPress ? 1.06 : 0.88) * pressMult, d * 3.2);
      p.vx = (dx / d) * spd;
      p.vz = (dz / d) * spd;
    }

    render(now, dt = 0.016) {
      const t = now / 120;
      const dtAnim = Math.max(0.001, Math.min(0.05, dt || 0.016));
      this.updateWeatherParticles(dtAnim, now);
      const ctrl = this.getControlledPlayer();
      const poseBlend = 1 - Math.exp(-16 * dtAnim);
      this.players.forEach(p => {
        if (p.sentOff) return;
        if (!this.replayState && p.kickAnim > 0) p.kickAnim = Math.max(0, p.kickAnim - dtAnim);
        const penDiving = !!(this.penaltyState && this.penaltyState.phase === 'anim' && this.penaltyState.gk === p && this.penaltyState.t > this.penaltyState.dur * 0.3);
        const aiGkDiving = !!(p.isGK && p.gkDiveTimer > 0);
        const userGkDiving = !!(this.isGkMode && p.isGK && p.id === 'h0' && this.gkDive > 0);
        const diving = penDiving || userGkDiving || aiGkDiving;
        const sliding = !p.isGK && p.slideAnim > 0;
        const diveLift = aiGkDiving ? Math.min(0.55, (p.gkDiveHeight || 0.4) * 0.28) : (diving ? 0.32 : 0);
        const targetY = sliding ? -0.14 : diveLift;
        p.mesh.position.x = p.x;
        p.mesh.position.z = p.z;
        p.mesh.position.y += (targetY - p.mesh.position.y) * poseBlend;
        p.mesh.rotation.y = p.rotY;
        const diveSign = penDiving
          ? Math.sign(this.penaltyState.diveZone.x || 1)
          : (userGkDiving ? (this.gkDiveDir.z >= 0 ? 1 : -1) : (p.gkDiveDirZ || 1));
        const targetRotZ = diving ? (diveSign * -0.96) : 0;
        const targetRotX = sliding ? -0.58 : 0;
        p.mesh.rotation.z += (targetRotZ - p.mesh.rotation.z) * poseBlend;
        p.mesh.rotation.x += (targetRotX - p.mesh.rotation.x) * poseBlend;
        const speed = Math.hypot(p.vx, p.vz);
        const animDt = this.replayState ? (dtAnim * this.replayState.speed) : dtAnim;
        const usedGLB = updatePlayerGLBAnim(p.mesh, animDt, speed, p.kickAnim > 0.24, diving);
        if (!usedGLB) {
          const swing = speed > 0.5 ? Math.sin(t + p.x) * 0.55 : 0;
          p.mesh.userData.legL.rotation.x = swing;
          p.mesh.userData.legR.rotation.x = -swing;
          p.mesh.userData.armL.rotation.x = diving ? -2.4 : -swing * 0.7;
          p.mesh.userData.armR.rotation.x = diving ? -2.4 : swing * 0.7;
        }
        p.mesh.userData.ring.material.opacity = (!this.replayState && p === ctrl) ? 0.92 : 0.0;
        if (p.mesh.userData.cardMesh && p.mesh.userData.cardMesh.visible) {
          p.mesh.userData.cardMesh.lookAt(this.camera.position);
        }
      });

      this.ballMesh.position.set(this.ball.x, this.ball.y, this.ball.z);
      this.ballMesh.rotation.x += this.ball.vz * 0.058;
      this.ballMesh.rotation.z -= this.ball.vx * 0.058;

      if (this.ballShadow) {
        const s = Math.max(0.45, 1.0 - (this.ball.y - BALL_R) * 0.14);
        this.ballShadow.position.set(this.ball.x, 0.035, this.ball.z);
        this.ballShadow.scale.set(s, s, 1);
      }

      // Smooth framerate-independent Broadcast camera
      const { pos, look } = this.getCameraTarget();
      const kPos = this.penaltyState ? 6.5 : (this.isGkMode ? 7.5 : 5.6);
      const kLook = this.penaltyState ? 8.0 : 7.8;
      const aPos = 1 - Math.exp(-kPos * dtAnim);
      const aLook = 1 - Math.exp(-kLook * dtAnim);
      this.camera.position.x += (pos[0] - this.camera.position.x) * aPos;
      this.camera.position.y += (pos[1] - this.camera.position.y) * aPos;
      this.camera.position.z += (pos[2] - this.camera.position.z) * aPos;
      this.camLook.x += (look[0] - this.camLook.x) * aLook;
      this.camLook.y += (look[1] - this.camLook.y) * aLook;
      this.camLook.z += (look[2] - this.camLook.z) * aLook;
      this.camera.lookAt(this.camLook);

      this.renderer.render(this.scene, this.camera);
    }
  }

  // ==============================================================
  // 2) 3D PENALTY SHOOTOUT ENGINE (Upgraded Realistic Stadium & Net)
  // ==============================================================
  class Goal3DEngine {
    constructor(container, config) {
      this.container = container;
      this.config = config;
      this.running = false;
      this.raf = null;
      this.anim = null;
      this.initScene();
    }

    initScene() {
      this.container.innerHTML = '';
      const w = this.container.clientWidth || 640;
      const h = this.container.clientHeight || 390;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x091628);
      this.scene.fog = new THREE.Fog(0x091628, 36, 95);

      this.camera = new THREE.PerspectiveCamera(w < h ? 54 : 46, w / h, 0.3, 120);
      this.renderer = new THREE.WebGLRenderer({ antialias: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
      this.renderer.setSize(w, h);
      if (THREE.sRGBEncoding) this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.shadowMap.enabled = true;
      this.container.appendChild(this.renderer.domElement);

      // Realistic pitch plane oriented with penalty area toward Z=-14
      const pitch = new THREE.Mesh(
        new THREE.PlaneGeometry(58, 38),
        new THREE.MeshStandardMaterial({ map: makePitchTexture(6), roughness: 0.86 })
      );
      pitch.rotation.x = -Math.PI / 2;
      pitch.rotation.z = Math.PI / 2;
      pitch.position.set(0, 0, 13);
      pitch.receiveShadow = true;
      this.scene.add(pitch);

      // Lights
      this.scene.add(new THREE.HemisphereLight(0xdbeafe, 0x102d1c, 0.88));
      const dl = new THREE.DirectionalLight(0xfffdf5, 1.1);
      dl.position.set(10, 22, 16);
      dl.castShadow = true;
      this.scene.add(dl);

      // Realistic 4-sided Goal at Z = -14 facing +Z
      this.goal = buildGoalMesh(1);
      this.goal.rotation.y = Math.PI / 2;
      this.goal.position.set(0, 0, -14);
      this.scene.add(this.goal);

      // LED boards & stands behind goal
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(36, 1.05, 0.35),
        new THREE.MeshBasicMaterial({ map: makeLedBoardTexture() })
      );
      led.position.set(0, 0.52, -18.2);
      this.scene.add(led);

      const stand1 = new THREE.Mesh(new THREE.BoxGeometry(38, 4.2, 5.5), new THREE.MeshStandardMaterial({ color: 0x1b2b46, roughness: 0.85 }));
      stand1.position.set(0, 2.1, -22.5);
      const stand2 = new THREE.Mesh(new THREE.BoxGeometry(40, 4.8, 5.5), new THREE.MeshStandardMaterial({ color: 0x223659, roughness: 0.82 }));
      stand2.position.set(0, 6.2, -26.8);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(42, 0.6, 10), new THREE.MeshStandardMaterial({ color: 0x0c1424, roughness: 0.6 }));
      roof.position.set(0, 11.4, -25.2);
      this.scene.add(stand1, stand2, roof);

      // Floodlight glow behind goal
      const glowMat = new THREE.SpriteMaterial({ map: makeFloodlightGlowTexture(), color: 0xe0f2fe, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      [-16, 16].forEach(fx => {
        const s = new THREE.Sprite(glowMat);
        s.position.set(fx, 15, -26);
        s.scale.set(10, 10, 1);
        this.scene.add(s);
      });

      // GK Mesh
      this.gkMesh = buildPlayerMesh(this.config.gkKit || '#10b981', '#0f172a', true, true, 1);
      this.gkMesh.position.set(0, 0, -13.3);
      this.scene.add(this.gkMesh);

      // Striker Mesh
      this.strikerMesh = buildPlayerMesh(this.config.strikerKit || '#ef4444', '#ffffff', false, false, 9);
      this.strikerMesh.position.set(0, 0, -1.8);
      this.strikerMesh.rotation.y = Math.PI;
      this.scene.add(this.strikerMesh);

      // Ball
      this.ballMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 16, 16),
        new THREE.MeshStandardMaterial({ map: makeBallTexture(), roughness: 0.34 })
      );
      this.ballMesh.position.set(0, 0.27, -3.2);
      this.ballMesh.castShadow = true;
      this.scene.add(this.ballMesh);

      this.marker = new THREE.Mesh(
        new THREE.RingGeometry(0.45, 0.68, 24),
        new THREE.MeshBasicMaterial({ color: 0xff4d6d, side: THREE.DoubleSide, transparent: true, opacity: 0 })
      );
      this.marker.position.set(0, 1.4, -13.8);
      this.scene.add(this.marker);

      this.setPerspective(this.config.perspective || 'gk');

      this._onResize = () => {
        if (!this.container || !this.renderer) return;
        const nw = this.container.clientWidth || 640;
        const nh = this.container.clientHeight || 390;
        this.camera.aspect = nw / nh;
        this.camera.fov = nw < nh ? 54 : 46;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(nw, nh);
      };
      window.addEventListener('resize', this._onResize);
    }

    setPerspective(view) {
      if (view === 'gk') {
        this.camera.position.set(0, 3.0, -18.2);
        this.camera.lookAt(0, 1.4, -4);
      } else {
        this.camera.position.set(0, 2.7, 3.4);
        this.camera.lookAt(0, 1.38, -14);
      }
    }

    resetPose() {
      this.gkMesh.position.set(0, 0, -13.3);
      this.gkMesh.rotation.set(0, 0, 0);
      this.strikerMesh.position.set(0, 0, -1.8);
      this.strikerMesh.rotation.set(0, Math.PI, 0);
      resetPlayerGLBAnim(this.gkMesh);
      resetPlayerGLBAnim(this.strikerMesh);
      this.ballMesh.position.set(0, 0.27, -3.2);
      this.marker.material.opacity = 0;
      this.anim = null;
    }

    showHint(zoneKey) {
      const z = GOAL_ZONES[zoneKey];
      if (!z) return;
      this.marker.position.set(z.x, z.y, -13.85);
      this.marker.material.opacity = 0.85;
    }

    playShot(shotZoneKey, diveZoneKey, onDone) {
      const sz = GOAL_ZONES[shotZoneKey] || GOAL_ZONES.tr;
      const dz = GOAL_ZONES[diveZoneKey] || GOAL_ZONES.bc;
      const saved = (shotZoneKey === diveZoneKey);
      this.marker.material.opacity = 0;
      this.anim = { t: 0, dur: 0.92, sz, dz, saved, done: false, onDone };
    }

    start() {
      this.running = true;
      let last = performance.now();
      const loop = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        this.update(dt);
        this.renderer.render(this.scene, this.camera);
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }

    update(dt) {
      if (!this.anim) {
        updatePlayerGLBAnim(this.gkMesh, dt, 0, false, false);
        updatePlayerGLBAnim(this.strikerMesh, dt, 0, false, false);
        return;
      }
      const a = this.anim;
      a.t += dt;
      const p = Math.min(1, a.t / a.dur);

      if (p < 0.3) {
        this.strikerMesh.position.z = -1.8 - (p / 0.3) * 1.1;
        updatePlayerGLBAnim(this.strikerMesh, dt, 7.5, false, false);
        updatePlayerGLBAnim(this.gkMesh, dt, 0, false, false);
      } else {
        updatePlayerGLBAnim(this.strikerMesh, dt, 0, p < 0.48, false);
        updatePlayerGLBAnim(this.gkMesh, dt, 4.0, false, p < 0.65);
        const bp = (p - 0.3) / 0.7;
        const targetZ = a.saved ? -13.2 : -15.3;
        const arc = Math.sin(bp * Math.PI) * 0.9;
        this.ballMesh.position.x = a.sz.x * bp;
        this.ballMesh.position.y = 0.27 + (a.sz.y - 0.27) * bp + arc;
        this.ballMesh.position.z = -3.2 + (targetZ - (-3.2)) * bp;

        const dp = Math.min(1, bp * 1.15);
        this.gkMesh.position.x = a.dz.x * dp;
        this.gkMesh.position.y = Math.max(0, (a.dz.y - 0.9) * dp);
        this.gkMesh.rotation.z = -Math.sign(a.dz.x) * (a.dz.x === 0 ? 0 : 1.05 * dp);
      }

      if (p >= 1 && !a.done) {
        a.done = true;
        if (a.onDone) a.onDone(a.saved);
      }
    }

    stop() {
      this.running = false;
      cancelAnimationFrame(this.raf);
      window.removeEventListener('resize', this._onResize);
      if (this.renderer) {
        this.renderer.dispose();
        this.renderer = null;
      }
    }
  }

  return {
    GOAL_ZONES,
    CAMERA_MODES,
    WEATHER_MODES,
    Match3DEngine,
    Goal3DEngine
  };
})();
