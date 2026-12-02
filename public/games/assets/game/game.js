/* Rusted Warfare — browser port (WASM simulation + Canvas renderer, original-style HUD) */
(() => {
  'use strict';

  const WORLD = 2600;
  const PLAYER = 0, ENEMY = 1;
  const TEAM_COLOR = ['#3d8bff', '#ff5a4d'];
  const HQ_MAX = 3500;
  const DEFAULT_SETTINGS = {
    music: 30, sfx: 70, quality: 'high', shadows: true, hpBars: true,
    difficulty: 1, showFps: false, touchSide: 'right',
    musicOn: true, sfxOn: true, dragSelect: true, preloadMusic: true, fx: true
  };
  const SETTINGS_KEY = 'opao.settings.v1';

  let KIND = [];
  let CATEGORIES = [];
  let curCat = 'vehicle';
  let curPage = 0;
  let placingKind = null;
  let hoverWorld = null;
  let manifestReady = false;

  const settings = loadSettings();
  const stage = document.getElementById('stage');
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const marquee = document.getElementById('marquee');
  const mctx = marquee.getContext('2d');
  const minimap = document.getElementById('minimap');
  const mmctx = minimap.getContext('2d');

  const ASSET_BASE = '../assets/game/';
  const ASSET_Q = '?v=5';
  const IMG = {};
  const cam = { x: WORLD / 2, y: WORLD / 2, zoom: 1 };
  const pointers = new Map();
  let pinch = null;
  let drag = null;
  let dpr = Math.min(2, window.devicePixelRatio || 1);
  let viewW = 1, viewH = 1;

  let exp = null;
  let memory = null;
  let units = [];
  let state = new Float32Array(24);
  let ore = [];
  let prevSelShown = -1;

  let gameState = 'loading';
  let lastT = 0;
  let fps = 60, fpsAcc = 0, fpsN = 0;

  let beams = [], parts = [], rings = [], decals = [], orders = [];
  let shake = 0;

  /* ----------------------------- settings ----------------------------- */
  function loadSettings() {
    try {
      const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      return Object.assign({}, DEFAULT_SETTINGS, raw || {});
    } catch (e) { return Object.assign({}, DEFAULT_SETTINGS); }
  }

  /* ------------------------------ assets ------------------------------ */
  function loadImagePath(file) {
    if (!file || IMG[file]) return Promise.resolve();
    return new Promise((resolve) => {
      const im = new Image();
      im.onload = () => { IMG[file] = im; resolve(); };
      im.onerror = () => { console.warn('image missing', file); resolve(); };
      im.src = ASSET_BASE + file + ASSET_Q;
    });
  }

  async function loadAll() {
    const wasmP = fetch(ASSET_BASE + 'rw_engine.wasm' + ASSET_Q).then(r => r.arrayBuffer());
    const manifestP = fetch(ASSET_BASE + 'units.json' + ASSET_Q).then(r => r.json());
    let done = 0;
    const total = 3;
    const prog = (t) => {
      const pct = Math.round(done / total * 100);
      document.getElementById('loadProg').style.width = pct + '%';
      document.getElementById('loadText').textContent = t + ' ' + pct + '%';
    };
    prog('正在读取原版单位数据');
    const manifest = await manifestP;
    CATEGORIES = manifest.categories || [];
    KIND = (manifest.kinds || []).map((k, i) => Object.assign({}, k, {
      key: String(i + 1),
      icon: k.body,
      scale: k.imageScale || 1.5,
      turret: k.turretImg || null,
      dead: k.dead || null
    }));
    manifestReady = true;
    done++;
    prog('正在装载战场资源');
    const files = new Set(['terrain.jpg', 'terrain_mini.jpg', 'units/hq.png', 'units/ore.png', 'units/helicopter_blades.png']);
    for (const k of KIND) {
      for (const p of [k.body, k.back, k.turretImg, k.dead]) if (p) files.add(p);
    }
    const list = [...files];
    let loaded = 0;
    await Promise.all(list.map(p => loadImagePath(p).then(() => {
      loaded++;
      const sub = Math.round(loaded / list.length * 100);
      document.getElementById('loadText').textContent = '正在装载战场资源 ' + sub + '%';
    })));
    IMG.terrain = IMG['terrain.jpg'];
    IMG.minimap = IMG['terrain_mini.jpg'];
    IMG.hq = IMG['units/hq.png'];
    IMG.ore = IMG['units/ore.png'];
    done++;
    prog('正在初始化模拟引擎');
    const bytes = await wasmP;
    const { instance } = await WebAssembly.instantiate(bytes, {});
    exp = instance.exports;
    memory = exp.memory;
    done++;
    document.getElementById('loadProg').style.width = '100%';
    document.getElementById('loadText').textContent = '准备就绪';
  }

  /* ------------------------------- audio ------------------------------ */
  let actx = null, musicEl = null, muted = false;
  let sfxBudget = 0;

  function initAudio() {
    if (!actx) {
      try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; }
    }
    if (actx && actx.state === 'suspended') actx.resume();
    if (!musicEl) {
      musicEl = new Audio(ASSET_BASE + 'music/battle.ogg');
      musicEl.loop = true;
      musicEl.preload = settings.preloadMusic === false ? 'none' : 'auto';
    }
    musicEl.volume = (muted || settings.musicOn === false) ? 0 : (settings.music / 100) * 0.55;
    if (!muted && settings.musicOn !== false) {
      const p = musicEl.play();
      if (p && p.catch) p.catch(() => {});
    }
  }

  function setMuted(m) {
    muted = m;
    if (musicEl) musicEl.volume = (m || settings.musicOn === false) ? 0 : (settings.music / 100) * 0.55;
    if (!m) initAudio();
    document.getElementById('soundIco').textContent = m ? '✕' : '♪';
  }

  function sfx(kind) {
    if (!actx || muted || settings.sfxOn === false || settings.sfx <= 0) return;
    const now = actx.currentTime;
    if (sfxBudget > 10) return;
    sfxBudget++;
    setTimeout(() => { sfxBudget--; }, 90);
    const vol = (settings.sfx / 100) * 0.55;
    try {
      if (kind === 'laser') {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(1400, now);
        o.frequency.exponentialRampToValueAtTime(190, now + 0.16);
        g.gain.setValueAtTime(vol * 0.18, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
        o.connect(g).connect(actx.destination); o.start(now); o.stop(now + 0.19);
      } else if (kind === 'cannon' || kind === 'explode' || kind === 'boom') {
        const dur = kind === 'boom' ? 0.9 : (kind === 'explode' ? 0.55 : 0.26);
        const buf = actx.createBuffer(1, Math.floor(actx.sampleRate * dur), actx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
        const src = actx.createBufferSource(); src.buffer = buf;
        const f = actx.createBiquadFilter(); f.type = 'lowpass';
        f.frequency.setValueAtTime(kind === 'boom' ? 900 : 1600, now);
        f.frequency.exponentialRampToValueAtTime(70, now + dur);
        const g = actx.createGain();
        g.gain.setValueAtTime(vol * (kind === 'boom' ? 0.55 : 0.3), now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        src.connect(f).connect(g).connect(actx.destination); src.start(now);
      } else if (kind === 'tracer') {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'square'; o.frequency.setValueAtTime(700 + Math.random() * 200, now);
        g.gain.setValueAtTime(vol * 0.05, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
        o.connect(g).connect(actx.destination); o.start(now); o.stop(now + 0.06);
      } else if (kind === 'spawn' || kind === 'ui') {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(kind === 'spawn' ? 380 : 620, now);
        o.frequency.exponentialRampToValueAtTime(kind === 'spawn' ? 760 : 480, now + 0.09);
        g.gain.setValueAtTime(vol * 0.09, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
        o.connect(g).connect(actx.destination); o.start(now); o.stop(now + 0.13);
      }
    } catch (e) { /* ignore */ }
  }

  /* ---------------------------- canvas size ---------------------------- */
  function resize() {
    const q = settings.quality === 'low' ? 1 : (settings.quality === 'medium' ? 1.5 : 2);
    dpr = Math.min(q, window.devicePixelRatio || 1);
    viewW = window.innerWidth; viewH = window.innerHeight;
    canvas.width = Math.floor(viewW * dpr);
    canvas.height = Math.floor(viewH * dpr);
    marquee.width = canvas.width; marquee.height = canvas.height;
    cam.zoom = Math.min(cam.zoom, 2.2);
    if (gameState === 'loading' || gameState === 'start') {
      cam.zoom = clampZoom(Math.min(viewW, viewH) / 820);
      cam.x = 620; cam.y = 900;
    }
    clampCamera();
  }

  function clampZoom(z) { return Math.max(0.32, Math.min(2.2, z)); }

  function clampCamera() {
    const halfW = viewW / cam.zoom / 2;
    const halfH = viewH / cam.zoom / 2;
    if (WORLD <= halfW * 2) cam.x = WORLD / 2; else cam.x = Math.max(halfW, Math.min(WORLD - halfW, cam.x));
    if (WORLD <= halfH * 2) cam.y = WORLD / 2; else cam.y = Math.max(halfH, Math.min(WORLD - halfH, cam.y));
  }

  function screenToWorld(sx, sy) {
    return { x: (sx - viewW / 2) / cam.zoom + cam.x, y: (sy - viewH / 2) / cam.zoom + cam.y };
  }

  /* ------------------------------ snapshot ----------------------------- */
  function readState() {
    if (!exp) return;
    state = new Float32Array(memory.buffer, exp.state_ptr(), 24);
    const cnt = state[23] | 0;
    const buf = new Float32Array(memory.buffer, exp.unit_ptr(), Math.max(1, cnt * 16));
    const list = [];
    for (let i = 0; i < cnt; i++) {
      const o = i * 16;
      list.push({
        id: buf[o], team: buf[o + 1], kind: buf[o + 2],
        x: buf[o + 3], y: buf[o + 4], hp: buf[o + 5], maxHp: buf[o + 6],
        angle: buf[o + 7], turret: buf[o + 8], selected: buf[o + 9] === 1,
        moving: buf[o + 10] === 1, flash: buf[o + 11], radius: buf[o + 12],
        air: buf[o + 13] === 1, anim: buf[o + 14]
      });
    }
    units = list;
    if (!ore.length) {
      const ob = new Float32Array(memory.buffer, exp.ore_ptr(), 36);
      for (let i = 0; i < 12 && ob[i * 3 + 2] > 0; i++) ore.push({ x: ob[i * 3], y: ob[i * 3 + 1], r: ob[i * 3 + 2] });
    }
  }

  /* ------------------------------ effects ------------------------------ */
  function consumeEffects() {
    const n = exp.effect_count();
    if (!n) return;
    const buf = new Float32Array(memory.buffer, exp.effect_ptr(), n * 8);
    for (let i = 0; i < n; i++) {
      const o = i * 8;
      const k = buf[o], x = buf[o + 1], y = buf[o + 2], x2 = buf[o + 3], y2 = buf[o + 4], a = buf[o + 5];
      if (k === 1) {
        beams.push({ x1: x, y1: y, x2, y2, life: 0.18, max: 0.18, color: TEAM_COLOR[a | 0], w: 3, laser: true });
        sfx('laser');
      } else if (k === 2) {
        beams.push({ x1: x, y1: y, x2, y2, life: 0.1, max: 0.1, color: '#ffd37a', w: 2 });
        muzzle(x, y);
        sfx('cannon');
      } else if (k === 4) {
        beams.push({ x1: x, y1: y, x2, y2, life: 0.07, max: 0.07, color: '#fff0b0', w: 1.4 });
        muzzle(x, y);
        sfx('tracer');
      } else if (k === 3) {
        explode(x, y, 10, TEAM_COLOR[a | 0]);
        sfx('explode');
      } else if (k === 7) {
        explode(x, y, 20, TEAM_COLOR[a === 1 ? 1 : 0]);
        decals.push({ x, y, kind: x2 | 0, t: 0, life: 22 });
        shake = Math.min(9, shake + 3);
        sfx('explode');
      } else if (k === 8) {
        rings.push({ x, y, r: 8, max: 46, life: 0.5, color: '#9fe0a0', w: 2 });
        sfx('spawn');
      } else if (k === 9) {
        for (let j = 0; j < 46; j++) explode(x + (Math.random() - 0.5) * 120, y + (Math.random() - 0.5) * 120, 5, '#ffb066');
        rings.push({ x, y, r: 20, max: 420, life: 1.4, color: '#ffd0a0', w: 6 });
        shake = 20;
        sfx('boom');
      }
    }
    exp.clear_effects();
  }

  function muzzle(x, y) {
    parts.push({ x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 8, vx: 0, vy: 0, life: 0.08, max: 0.08, size: 9, color: '#ffe6a8', glow: true });
  }

  function explode(x, y, count, color) {
    if (settings.fx === false) return;
    if (settings.quality === 'low') count = Math.ceil(count * 0.45);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 190;
      parts.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.55, max: 0.9,
        size: 2 + Math.random() * 4, color: Math.random() < 0.55 ? '#ffcf7a' : (Math.random() < 0.5 ? '#ff7a3d' : color),
        glow: true
      });
    }
    for (let i = 0; i < Math.ceil(count / 3); i++) {
      parts.push({
        x: x + (Math.random() - 0.5) * 22, y: y + (Math.random() - 0.5) * 22,
        vx: (Math.random() - 0.5) * 26, vy: -12 - Math.random() * 22,
        life: 0.7 + Math.random() * 0.9, max: 1.6, size: 6 + Math.random() * 9,
        color: 'rgba(70,66,62,0.5)', smoke: true
      });
    }
    if (parts.length > 700) parts.splice(0, parts.length - 700);
  }

  function updateEffects(dt) {
    for (const b of beams) b.life -= dt;
    beams = beams.filter(b => b.life > 0);
    for (const p of parts) {
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (!p.smoke) { p.vx *= 0.94; p.vy *= 0.94; }
      else { p.vy -= 10 * dt; p.size += dt * 6; }
    }
    parts = parts.filter(p => p.life > 0);
    for (const r of rings) { r.life -= dt; r.r += (r.max - r.r) * Math.min(1, dt * 6); }
    rings = rings.filter(r => r.life > 0);
    for (const d of decals) { d.t += dt; }
    decals = decals.filter(d => d.t < d.life);
    for (const o of orders) o.life -= dt;
    orders = orders.filter(o => o.life > 0);
    shake *= Math.pow(0.02, dt);
  }

  /* ------------------------------ game -------------------------------- */
  function newGame() {
    beams = []; parts = []; rings = []; decals = []; orders = []; shake = 0;
    ore = [];
    exp.init((Math.random() * 0xffffffff) >>> 0, settings.difficulty | 0);
    readState();
    cam.x = 620; cam.y = 1290;
    cam.zoom = clampZoom(Math.min(viewW, viewH) / 820);
    clampCamera();
    for (const id of ['start', 'pause', 'over', 'howto', 'loading']) el(id).classList.add('hidden');
    document.getElementById('hud').classList.remove('hidden');
    placingKind = null; hoverWorld = null; curPage = 0;
    buildCards();
    gameState = 'playing';
    lastT = performance.now();
    showToast('战斗开始 · 摧毁敌军指挥中心');
  }

  function togglePause(force) {
    if (gameState === 'playing' || force === true) {
      gameState = 'paused';
      document.getElementById('pause').classList.remove('hidden');
    } else if (gameState === 'paused') {
      gameState = 'playing';
      document.getElementById('pause').classList.add('hidden');
      lastT = performance.now();
    }
  }

  function showToast(text) {
    const el = document.getElementById('toast');
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 1800);
  }

  /* ------------------------------ render ------------------------------ */
  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b0d10';
    ctx.fillRect(0, 0, viewW, viewH);
    if (!IMG.terrain) return;

    const shx = (Math.random() - 0.5) * shake;
    const shy = (Math.random() - 0.5) * shake;
    ctx.save();
    ctx.translate(viewW / 2 + shx, viewH / 2 + shy);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    const vw = viewW / cam.zoom, vh = viewH / cam.zoom;
    const vx0 = cam.x - vw / 2 - 40, vy0 = cam.y - vh / 2 - 40;
    const vx1 = cam.x + vw / 2 + 40, vy1 = cam.y + vh / 2 + 40;

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(IMG.terrain, 0, 0, WORLD, WORLD);

    // ore patches (subtle glow + crystals, like RW resource deposits)
    for (const o of ore) {
      if (o.x < vx0 || o.x > vx1 || o.y < vy0 || o.y > vy1) continue;
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 700 + o.x);
      const g = ctx.createRadialGradient(o.x, o.y, 6, o.x, o.y, o.r);
      g.addColorStop(0, 'rgba(255,190,80,' + (0.10 + pulse * 0.08) + ')');
      g.addColorStop(1, 'rgba(255,160,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(o.x, o.y, Math.max(0.1, o.r), 0, Math.PI * 2); ctx.fill();
      if (IMG.ore) {
        for (const [dx, dy, s] of [[-26, 4, 0.9], [16, -14, 0.75], [10, 22, 0.65]]) {
          ctx.drawImage(IMG.ore, o.x + dx - 10, o.y + dy - 16, 20 * s, 30 * s);
        }
      }
    }

    // decals (wrecks)
    for (const d of decals) {
      if (d.x < vx0 || d.x > vx1 || d.y < vy0 || d.y > vy1) continue;
      const fade = d.t > d.life - 5 ? Math.max(0, (d.life - d.t) / 5) : 1;
      ctx.globalAlpha = 0.55 * fade;
      ctx.fillStyle = '#141110';
      ctx.beginPath(); ctx.ellipse(d.x, d.y + 4, 20, 13, 0, 0, Math.PI * 2); ctx.fill();
      const kd = KIND[d.kind];
      if (kd && kd.dead && IMG[kd.dead]) {
        const im = IMG[kd.dead];
        const fw = im.width / (kd.deadFrames || 1);
        ctx.globalAlpha = 0.8 * fade;
        ctx.drawImage(im, 0, 0, fw, im.height, d.x - fw * kd.scale / 2, d.y - im.height * kd.scale / 2, fw * kd.scale, im.height * kd.scale);
      }
      ctx.globalAlpha = 1;
    }

    drawHQ(PLAYER, state[5], state[6], state[3], vx0, vy0, vx1, vy1);
    drawHQ(ENEMY, state[7], state[8], state[4], vx0, vy0, vx1, vy1);

    // order markers
    for (const o of orders) {
      const t = Math.min(1, Math.max(0, 1 - o.life / o.max));
      ctx.strokeStyle = o.attack ? 'rgba(255,90,70,' + (1 - t) + ')' : 'rgba(140,220,140,' + (1 - t) + ')';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(o.x, o.y, 6 + t * 26, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(o.x - 5, o.y); ctx.lineTo(o.x + 5, o.y);
      ctx.moveTo(o.x, o.y - 5); ctx.lineTo(o.x, o.y + 5);
      ctx.stroke();
    }

    for (const r of rings) {
      ctx.globalAlpha = Math.max(0, r.life / 0.6);
      ctx.strokeStyle = r.color; ctx.lineWidth = r.w;
      ctx.beginPath(); ctx.arc(r.x, r.y, Math.max(0.1, r.r), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const list = units.slice().sort((a, b) => a.y - b.y);
    for (const u of list) {
      if (u.x < vx0 || u.x > vx1 || u.y < vy0 || u.y > vy1) continue;
      drawUnit(u);
    }
    drawPlacement();

    ctx.globalCompositeOperation = 'lighter';
    for (const b of beams) {
      const a = Math.max(0, b.life / b.max);
      ctx.globalAlpha = a;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.w * (b.laser ? 1.6 : 1);
      ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      if (b.laser) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
      }
    }
    for (const p of parts) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = p.smoke ? a * 0.5 : a;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.smoke ? 1 : (0.6 + a * 0.6)), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    ctx.restore();
    drawMarquee();
  }

  function drawHQ(team, x, y, hp, vx0, vy0, vx1, vy1) {
    if (!x || x < vx0 || x > vx1 || y < vy0 || y > vy1) return;
    const im = IMG.hq;
    const sc = 1.85;
    const w = im.width * sc, h = im.height * sc;
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(x + 6, y + h * 0.34, w * 0.45, h * 0.17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = TEAM_COLOR[team];
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y + 40, 82, 52, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.drawImage(im, x - w / 2, y - h / 2, w, h);
    const t = performance.now() / 500;
    ctx.fillStyle = TEAM_COLOR[team];
    ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t);
    ctx.beginPath(); ctx.arc(x, y - h * 0.30, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    const bw = 120, bh = 6;
    const bx = x - bw / 2, by = y - h / 2 - 22;
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = TEAM_COLOR[team];
    ctx.fillRect(bx, by, bw * Math.max(0, hp / HQ_MAX), bh);
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);
    ctx.font = '600 10px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fillText(team === PLAYER ? '我方指挥中心' : '敌军指挥中心', x, by - 5);
  }

  function drawSprite(path, x, y, scale, frames, frame, alpha, rotate) {
    const img = IMG[path];
    if (!img) return 0;
    const fw = img.width / Math.max(1, frames);
    const fh = img.height;
    ctx.save();
    ctx.translate(x, y);
    if (rotate) ctx.rotate(rotate);
    if (alpha != null) ctx.globalAlpha = alpha;
    ctx.drawImage(img, frame * fw, 0, fw, fh, -fw * scale / 2, -fh * scale / 2, fw * scale, fh * scale);
    ctx.restore();
    return fw * scale;
  }

  function drawUnit(u) {
    const kd = KIND[u.kind];
    if (!kd) return;
    const sc = kd.scale;
    const img = IMG[kd.body];
    if (!img) return;
    const frames = Math.max(1, kd.frames || 1);
    const fw = img.width / frames;
    const fh = img.height;
    const bob = u.air ? Math.sin(performance.now() / 240 + u.id) * 1.6 : 0;

    if (settings.shadows) {
      ctx.fillStyle = 'rgba(0,0,0,.32)';
      ctx.beginPath();
      const sw = Math.max(fw * sc * 0.38, u.radius * 0.9);
      const sh = Math.max(fh * sc * 0.24, u.radius * 0.55);
      ctx.ellipse(u.x + 3, u.y + (u.air ? 13 : 5), sw, sh, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (u.selected) {
      const p = 0.55 + 0.25 * Math.sin(performance.now() / 220);
      ctx.strokeStyle = 'rgba(120,220,140,' + p + ')';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(u.x, u.y + 5, u.radius + 8, (u.radius + 8) * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (u.team === PLAYER) {
      ctx.strokeStyle = 'rgba(80,150,255,.28)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(u.x, u.y + 5, u.radius + 3, (u.radius + 3) * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
    }

    let frame = 0;
    if (kd.isBuilding && frames > 1) frame = Math.floor(performance.now() / 240 + u.id) % frames;
    else if (u.moving && frames > 1) frame = Math.floor(u.anim * 10) % frames;

    if (kd.back) drawSprite(kd.back, u.x, u.y + bob, sc, frames, 0, null, 0);

    ctx.save();
    ctx.translate(u.x, u.y + bob);
    ctx.rotate(u.angle);
    if (u.flash > 0) ctx.filter = 'brightness(1.9)';
    ctx.drawImage(img, frame * fw, 0, fw, fh, -fw * sc / 2, -fh * sc / 2, fw * sc, fh * sc);
    ctx.filter = 'none';
    ctx.restore();

    if (kd.turret && IMG[kd.turret]) {
      const tim = IMG[kd.turret];
      const ts = kd.turretScale || sc;
      ctx.save();
      ctx.translate(u.x, u.y + bob);
      ctx.rotate(u.turret);
      if (u.flash > 0) ctx.filter = 'brightness(1.9)';
      ctx.drawImage(tim, -tim.width * ts / 2, -tim.height * ts * 0.72, tim.width * ts, tim.height * ts);
      ctx.filter = 'none';
      ctx.restore();
    }

    if (u.kind === 3 && IMG['units/helicopter_blades.png']) {
      const bl = IMG['units/helicopter_blades.png'];
      ctx.save();
      ctx.translate(u.x, u.y + bob);
      ctx.rotate(performance.now() / 30);
      ctx.globalAlpha = 0.55;
      ctx.drawImage(bl, -bl.width * sc / 2, -bl.height * sc / 2, bl.width * sc, bl.height * sc);
      ctx.globalAlpha = 1;
      ctx.restore();
    }

    if ((settings.hpBars || u.selected) && u.hp < u.maxHp) {
      const bw = Math.max(22, u.radius * 2), bh = kd.isBuilding ? 5 : 3.4;
      const bx = u.x - bw / 2, by = u.y - u.radius - (kd.isBuilding ? 22 : 14);
      ctx.fillStyle = 'rgba(0,0,0,.62)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      const ratio = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = u.team === PLAYER ? (ratio > 0.5 ? '#5fd36a' : '#e8c243') : '#ff5a4d';
      ctx.fillRect(bx, by, bw * ratio, bh);
    }

    if (kd.harvester) {
      const near = ore.some(o => (o.x - u.x) ** 2 + (o.y - u.y) ** 2 < 90 * 90);
      if (near && Math.random() < 0.15) {
        parts.push({ x: u.x + (Math.random() - 0.5) * 24, y: u.y - 20, vx: 0, vy: -26, life: 0.5, max: 0.5, size: 2, color: '#ffd97a', glow: true });
      }
    }
  }

  function drawPlacement() {
    if (placingKind == null || !hoverWorld) return;
    const kd = KIND[placingKind];
    if (!kd || !IMG[kd.body]) return;
    const img = IMG[kd.body];
    const frames = Math.max(1, kd.frames || 1);
    const fw = img.width / frames;
    const sc = kd.scale;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = state[0] < kd.cost ? 'rgba(255,90,70,.9)' : 'rgba(120,220,140,.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(hoverWorld.x, hoverWorld.y, kd.radius, kd.radius * 0.7, 0, 0, Math.PI * 2); ctx.stroke();
    if (kd.range) {
      ctx.setLineDash([6, 6]);
      ctx.strokeStyle = 'rgba(255,230,150,.45)';
      ctx.beginPath(); ctx.arc(hoverWorld.x, hoverWorld.y, kd.range, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.drawImage(img, 0, 0, fw, img.height, hoverWorld.x - fw * sc / 2, hoverWorld.y - img.height * sc / 2, fw * sc, img.height * sc);
    ctx.restore();
  }

  function drawMarquee() {
    if (!marquee._active || !drag) { marquee.style.display = 'none'; return; }
    marquee.style.display = 'block';
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    mctx.clearRect(0, 0, viewW, viewH);
    const x = drag.x, y = drag.y, w = drag.cx - drag.x, h = drag.cy - drag.y;
    mctx.fillStyle = 'rgba(90,180,255,.12)';
    mctx.fillRect(x, y, w, h);
    mctx.strokeStyle = 'rgba(120,200,255,.85)';
    mctx.lineWidth = 1;
    mctx.strokeRect(x + 0.5, y + 0.5, w, h);
  }

  /* ------------------------------ minimap ----------------------------- */
  let mmTimer = 0;
  function drawMinimap(dt) {
    mmTimer -= dt;
    if (mmTimer > 0) return;
    mmTimer = 0.08;
    const s = minimap.width / WORLD;
    mmctx.setTransform(1, 0, 0, 1, 0, 0);
    mmctx.clearRect(0, 0, minimap.width, minimap.height);
    if (IMG.minimap) mmctx.drawImage(IMG.minimap, 0, 0, minimap.width, minimap.height);
    for (const o of ore) {
      mmctx.fillStyle = 'rgba(255,190,80,.9)';
      mmctx.beginPath(); mmctx.arc(o.x * s, o.y * s, 2.4, 0, Math.PI * 2); mmctx.fill();
    }
    for (let t = 0; t < 2; t++) {
      const hx = t === 0 ? state[5] : state[7], hy = t === 0 ? state[6] : state[8];
      mmctx.fillStyle = TEAM_COLOR[t];
      mmctx.fillRect(hx * s - 4, hy * s - 4, 8, 8);
    }
    for (const u of units) {
      mmctx.fillStyle = u.team === PLAYER ? '#7db4ff' : '#ff7d70';
      mmctx.fillRect(u.x * s - 1.2, u.y * s - 1.2, 2.4, 2.4);
    }
    const vw = viewW / cam.zoom * s, vh = viewH / cam.zoom * s;
    mmctx.strokeStyle = 'rgba(255,255,255,.7)';
    mmctx.lineWidth = 1;
    mmctx.strokeRect(cam.x * s - vw / 2, cam.y * s - vh / 2, vw, vh);
  }

  /* -------------------------------- HUD -------------------------------- */
  const el = id => document.getElementById(id);

  function visibleKinds() {
    return KIND.map((k, i) => ({ k, i })).filter(x => x.k.cat === curCat && !x.k.naval);
  }

  function buildCards() {
    if (!manifestReady) return;
    const tabs = el('buildTabs');
    tabs.innerHTML = '';
    for (const c of CATEGORIES) {
      const b = document.createElement('button');
      b.className = 'btab' + (c.id === curCat ? ' on' : '');
      b.textContent = c.name;
      b.addEventListener('click', () => {
        curCat = c.id; curPage = 0; placingKind = null; buildCards();
      });
      tabs.appendChild(b);
    }
    const wrap = el('cards');
    wrap.innerHTML = '';
    const list = visibleKinds();
    const PAGE = 10;
    const pages = Math.max(1, Math.ceil(list.length / PAGE));
    curPage = Math.min(curPage, pages - 1);
    const slice = list.slice(curPage * PAGE, curPage * PAGE + PAGE);
    if (pages > 1) {
      const nav = document.createElement('div');
      nav.className = 'pager';
      nav.innerHTML = `<button class="pgbtn" data-d="-1">‹</button><span>${curPage + 1}/${pages}</span><button class="pgbtn" data-d="1">›</button>`;
      nav.querySelectorAll('.pgbtn').forEach(b => b.addEventListener('click', (e) => {
        e.stopPropagation();
        curPage = (curPage + Number(b.dataset.d) + pages) % pages;
        buildCards();
      }));
      wrap.appendChild(nav);
    }
    slice.forEach(({ k, i }, n) => {
      const d = document.createElement('div');
      d.className = 'card' + (k.isBuilding ? ' bld' : '') + (placingKind === i ? ' placing' : '');
      d.dataset.kind = i;
      d.dataset.cost = k.cost;
      const thumb = ASSET_BASE + k.body + ASSET_Q;
      d.innerHTML = `<span class="hot">${n + 1}</span>
        ${k.isBuilding ? '<span class="bldtag">建筑</span>' : ''}
        <div class="thumb"><img src="${thumb}" alt=""></div>
        <div class="nm">${k.name}</div><div class="cost">$${k.cost}</div>`;
      d.addEventListener('click', () => tryBuild(i));
      wrap.appendChild(d);
    });
    updateHud();
  }

  function tryBuild(kind) {
    if (gameState !== 'playing') return;
    const k = KIND[kind];
    if (!k) return;
    if (k.isBuilding) {
      placingKind = (placingKind === kind) ? null : kind;
      sfx('ui');
      showToast(placingKind === null ? '已取消放置' : '点击地图放置「' + k.name + '」');
      buildCards();
      return;
    }
    placingKind = null;
    const ok = exp.build(kind);
    if (ok) {
      sfx('ui');
      showToast('已加入生产队列：' + k.name);
    } else if (state[0] < k.cost) {
      showToast('资金不足');
    } else if (k.naval) {
      showToast('该单位需要水域');
    } else {
      showToast('生产队列已满');
    }
    readState();
    updateHud();
    buildCards();
  }

  function updateHud() {
    if (!exp) return;
    el('money').textContent = '$' + Math.floor(state[0]).toLocaleString('en-US');
    el('income').textContent = '+' + Math.round(state[2]) + '/s';
    const sel = Math.round(state[19]);
    el('unitCount').textContent = '部队 ' + Math.round(state[11]) + ' · 选中 ' + sel;
    el('hqP').style.width = Math.max(0, (state[3] / HQ_MAX) * 100) + '%';
    el('hqE').style.width = Math.max(0, (state[4] / HQ_MAX) * 100) + '%';
    const q = Math.round(state[13]);
    el('queueInfo').textContent = q ? ('生产中 ' + Math.round(state[14] * 100) + '% · 队列 ' + q) : '空闲';
    el('queueProg').style.width = (q ? state[14] * 100 : 0) + '%';
    document.querySelectorAll('.card').forEach(c => {
      const k = KIND[Number(c.dataset.kind)];
      if (!k) return;
      c.classList.toggle('disabled', !k.isBuilding && (state[0] < k.cost || q >= 8));
    });
  }

  /* ------------------------------- input ------------------------------- */
  function bindInput() {
    canvas.addEventListener('contextmenu', e => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => {
      if (gameState !== 'playing') return;
      canvas.setPointerCapture(e.pointerId);
      const p = { x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, p);
      if (pointers.size === 1) {
        if (e.button === 2) {
          drag = { mode: 'pan', x: p.x, y: p.y, camx: cam.x, camy: cam.y };
        } else if (settings.dragSelect === false) {
          drag = { mode: 'pan', x: p.x, y: p.y, camx: cam.x, camy: cam.y };
        } else {
          drag = { mode: 'maybe', x: p.x, y: p.y, cx: p.x, cy: p.y, id: e.pointerId };
        }
      } else if (pointers.size === 2) {
        const pts = [...pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        pinch = {
          dist, mid: { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 },
          cam: { x: cam.x, y: cam.y }, zoom: cam.zoom
        };
        drag = null;
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      p.x = e.clientX; p.y = e.clientY;
      if (placingKind != null) hoverWorld = screenToWorld(e.clientX, e.clientY);

      if (pinch && pointers.size >= 2) {
        const pts = [...pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        const z = clampZoom(pinch.zoom * (dist / Math.max(30, pinch.dist)));
        const beforeW = {
          x: pinch.cam.x + (pinch.mid.x - viewW / 2) / pinch.zoom,
          y: pinch.cam.y + (pinch.mid.y - viewH / 2) / pinch.zoom
        };
        cam.zoom = z;
        cam.x = beforeW.x - (mid.x - viewW / 2) / z;
        cam.y = beforeW.y - (mid.y - viewH / 2) / z;
        clampCamera();
        return;
      }

      if (!drag) return;
      if (drag.mode === 'pan') {
        cam.x = drag.camx - (p.x - drag.x) / cam.zoom;
        cam.y = drag.camy - (p.y - drag.y) / cam.zoom;
        clampCamera();
        return;
      }
      drag.cx = p.x; drag.cy = p.y;
      if (drag.mode === 'maybe' && Math.hypot(p.x - drag.x, p.y - drag.y) > 12) {
        drag.mode = 'marquee';
        marquee._active = true;
        marquee.style.display = 'block';
      }
    });

    const endPointer = (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      pointers.delete(e.pointerId);
      if (pinch) {
        if (pointers.size < 2) pinch = null;
        if (pointers.size === 0) drag = null;
        return;
      }
      if (!drag) return;
      if (drag.mode === 'marquee') {
        const a = screenToWorld(drag.x, drag.y);
        const b = screenToWorld(p.x, p.y);
        exp.select_box(a.x, a.y, b.x, b.y, 0);
        readState();
        marquee._active = false;
        marquee.style.display = 'none';
        if (state[19] > 0) showToast('已选中 ' + Math.round(state[19]) + ' 个单位');
      } else if (drag.mode === 'maybe') {
        handleTap(p.x, p.y);
      }
      if (pointers.size === 0) drag = null;
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', (e) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (pointers.size === 0) { drag = null; marquee._active = false; marquee.style.display = 'none'; }
    });

    canvas.addEventListener('wheel', (e) => {
      if (gameState !== 'playing') return;
      e.preventDefault();
      const before = screenToWorld(e.clientX, e.clientY);
      const f = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      cam.zoom = clampZoom(cam.zoom * f);
      const after = screenToWorld(e.clientX, e.clientY);
      cam.x += before.x - after.x;
      cam.y += before.y - after.y;
      clampCamera();
    }, { passive: false });

    let mmDown = false;
    const mmMove = (e) => {
      if (!mmDown) return;
      const r = minimap.getBoundingClientRect();
      const wx = (e.clientX - r.left) / r.width * WORLD;
      const wy = (e.clientY - r.top) / r.height * WORLD;
      cam.x = wx; cam.y = wy; clampCamera();
    };
    minimap.addEventListener('pointerdown', (e) => {
      mmDown = true; minimap.setPointerCapture(e.pointerId); mmMove(e);
    });
    minimap.addEventListener('pointermove', mmMove);
    minimap.addEventListener('pointerup', () => { mmDown = false; });
    minimap.addEventListener('pointercancel', () => { mmDown = false; });

    window.addEventListener('keydown', (e) => {
      if (gameState === 'playing') {
        const step = 90 / cam.zoom;
        if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') cam.x -= step;
        else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') cam.x += step;
        else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') cam.y -= step;
        else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') cam.y += step;
        else if (e.key === 'Escape') {
          if (placingKind != null) { placingKind = null; hoverWorld = null; buildCards(); }
          else togglePause();
          return;
        }
        else if (e.key === ' ') { centerBase(); e.preventDefault(); return; }
        else if (/^[1-9]$/.test(e.key)) {
          const v = visibleKinds();
          const item = v[Number(e.key) - 1];
          if (item) tryBuild(item.i);
          return;
        }
        clampCamera();
      } else if (e.key === 'Escape' && gameState === 'paused') {
        togglePause();
      }
    });
  }

  function findUnitAt(x, y) {
    let best = null, bd = Infinity;
    for (const u of units) {
      const r = u.radius + 14;
      const d = (u.x - x) ** 2 + (u.y - y) ** 2;
      if (d <= r * r && d < bd) { bd = d; best = u; }
    }
    return best;
  }

  function handleTap(sx, sy) {
    const p = screenToWorld(sx, sy);
    if (placingKind != null) {
      const kd = KIND[placingKind];
      const ok = exp.build_at(placingKind, p.x, p.y);
      if (ok) {
        sfx('ui');
        showToast('已建造：' + kd.name);
        placingKind = null;
        hoverWorld = null;
      } else {
        showToast(state[0] < kd.cost ? '资金不足' : (kd.generator > 0 ? '资源抽取器必须靠近矿点' : '此处无法建造'));
      }
      readState();
      updateHud();
      buildCards();
      return;
    }
    const hit = findUnitAt(p.x, p.y);
    const sel = state[19] | 0;
    if (hit && hit.team === PLAYER) {
      exp.select_at(p.x, p.y, 0);
      readState();
      sfx('ui');
      const kd = KIND[hit.kind];
      showToast('已选中 ' + kd.name + ' · ' + Math.round(hit.hp) + '/' + Math.round(hit.maxHp));
      return;
    }
    if (sel > 0) {
      const attack = hit && hit.team === ENEMY ? 1 : 0;
      const n = exp.command(p.x, p.y, attack);
      if (n > 0) {
        orders.push({ x: p.x, y: p.y, life: 0.8, max: 0.8, attack: !!attack });
        sfx('ui');
      }
      return;
    }
    exp.clear_selection();
    readState();
  }

  function centerBase() {
    cam.x = state[5] || 230;
    cam.y = state[6] || 1270;
    clampCamera();
  }

  /* ------------------------------- loop -------------------------------- */
  function frame(t) {
    requestAnimationFrame(frame);
    const rawDt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t;
    fpsAcc += rawDt; fpsN++;
    if (fpsAcc > 0.5) { fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }

    if (gameState === 'playing' && exp) {
      exp.update(rawDt);
      readState();
      consumeEffects();
      updateEffects(rawDt);
      updateHud();
      if (state[9] !== 0 && gameState === 'playing') endGame(state[9] === 1);
    } else if (gameState === 'loading' || gameState === 'start') {
      readState();
    } else {
      updateEffects(rawDt * 0.2);
    }

    if (exp) render();
    if (state[23]) drawMinimap(rawDt);

    const fpsEl = el('fps');
    if (settings.showFps) {
      fpsEl.style.display = 'block';
      fpsEl.textContent = fps + ' FPS';
    } else {
      fpsEl.style.display = 'none';
    }
  }

  function endGame(win) {
    gameState = 'over';
    el('overTitle').textContent = win ? '胜 利' : '失 败';
    el('overTitle').classList.toggle('lose', !win);
    el('overTitle').classList.toggle('win', win);
    const mm = Math.floor(state[10] / 60), ss = Math.floor(state[10] % 60);
    el('overDesc').innerHTML = win
      ? `敌军指挥中心已被摧毁。<br>用时 ${mm} 分 ${ss} 秒 · 剩余部队 ${Math.round(state[11])}`
      : `我方指挥中心失守。<br>坚持了 ${mm} 分 ${ss} 秒 · 敌军仍有 ${Math.round(state[12])} 个单位`;
    el('over').classList.remove('hidden');
    sfx(win ? 'spawn' : 'boom');
  }

  /* ------------------------------- boot -------------------------------- */
  async function boot() {
    bindInput();
    buildCards();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', () => setTimeout(resize, 200));
    resize();
    el('btnStart').addEventListener('click', () => {
      initAudio();
      el('start').classList.add('hidden');
      newGame();
    });
    el('btnBack').addEventListener('click', () => { location.href = '../rusted-warfare/'; });
    el('btnPause').addEventListener('click', () => togglePause(true));
    el('btnResume').addEventListener('click', () => togglePause());
    el('btnRestart').addEventListener('click', () => {
      document.getElementById('pause').classList.add('hidden');
      newGame();
    });
    el('btnAgain').addEventListener('click', () => newGame());
    const quit = () => { location.href = '../rusted-warfare/'; };
    el('btnQuit').addEventListener('click', quit);
    el('btnQuit2').addEventListener('click', quit);
    el('btnFull').addEventListener('click', () => {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    });
    el('btnSound').addEventListener('click', () => setMuted(!muted));
    el('btnCenter').addEventListener('click', centerBase);
    el('btnStop').addEventListener('click', () => { exp.command_stop(); readState(); });
    el('btnAttack').addEventListener('click', () => showToast('选中部队后点击敌人即攻击'));
    el('btnCancelQ').addEventListener('click', () => { exp.cancel_build(); readState(); updateHud(); });
    el('btnZoomIn').addEventListener('click', () => { cam.zoom = clampZoom(cam.zoom * 1.2); clampCamera(); });
    el('btnZoomOut').addEventListener('click', () => { cam.zoom = clampZoom(cam.zoom / 1.2); clampCamera(); });
    el('btnHowTo').addEventListener('click', () => el('howto').classList.remove('hidden'));
    el('btnHowTo2').addEventListener('click', () => el('howto').classList.remove('hidden'));
    el('btnCloseHow').addEventListener('click', () => el('howto').classList.add('hidden'));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && gameState === 'playing') togglePause(true);
    });
    try {
      await loadAll();
      readState();
      buildCards();
      el('loading').classList.add('hidden');
      el('start').classList.remove('hidden');
      el('hud').classList.add('hidden');
      gameState = 'start';
      requestAnimationFrame((t) => { lastT = t; frame(t); });
    } catch (e) {
      console.error(e);
      el('loadText').textContent = '资源加载失败：' + (e && e.message ? e.message : e);
    }
  }

  // bfcache 恢复会导致状态错乱，直接刷新
  window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

  boot();
})();
