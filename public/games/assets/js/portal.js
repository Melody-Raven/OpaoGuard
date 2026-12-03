/* Opao Games — portal: welcome / game detail / shared player / settings */
(() => {
  'use strict';

  const KEY = 'opao.settings.v1';
  const DEFAULTS = { volume: 70, muted: false, touchPad: true };
  // ?coi=1：同一门户的跨源隔离模式，仅用于 Changed
  const COI = new URLSearchParams(location.search).get('coi') === '1';
  const urlFor = (hash) => location.pathname + (COI ? '?coi=1' : '') + (hash || '');

  const GAMES = {
    senren: {
      title: '千恋＊万花',
      cover: 'assets/img/senren-cover.jpg',
      desc: '由柚子社（Yuzusoft）制作的恋爱冒险游戏。以温泉小镇为舞台，围绕神刀“丛雨丸”与三位女主角展开的和风奇幻故事。',
      engine: 'Kirikiri 引擎 / Web',
      size: '约 2.36GB（首次进入下载）',
      controls: '鼠标 / 触屏',
      src: 'https://testr2china.neoorigin.cn/Games/senren/v10.html'
    },
    changed: {
      title: 'Changed',
      cover: 'assets/img/changed-cover.jpg',
      desc: 'RPG Maker VX 制作的冒险游戏。在被未知液体改造身体后，于封闭的研究所中探索、躲避危险并寻找出路。',
      engine: 'RPG Maker VX / mkxp-z WebAssembly',
      size: '约 82MB（引擎 43MB + 游戏包 39MB，首次进入下载）',
      controls: '键盘方向键 / 触屏虚拟按键',
      src: '/games/coi/embed.html?coi=1'
    }
  };

  function load() {
    try { return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch (e) { return Object.assign({}, DEFAULTS); }
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {}
  }

  let toastTimer = null;
  function toast(msg) {
    let el = document.querySelector('.toastbar');
    if (!el) { el = document.createElement('div'); el.className = 'toastbar'; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
  }

  function initTabs() {
    const tabs = document.querySelectorAll('.sideTabs button[data-tab]');
    if (!tabs.length) return;
    tabs.forEach(btn => btn.addEventListener('click', () => {
      tabs.forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tabpane').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const pane = document.getElementById(btn.dataset.tab);
      if (pane) pane.classList.add('active');
      const main = document.querySelector('.main');
      if (main) main.scrollTo({ top: 0, behavior: 'smooth' });
    }));
  }

  function initDrawer() {
    const btn = document.getElementById('menuBtn');
    const drawer = document.getElementById('drawer');
    const backdrop = document.getElementById('backdrop');
    const sidebar = document.querySelector('.sidebar');
    if (!btn || !drawer || !sidebar) return;
    drawer.appendChild(sidebar.querySelector('.list').cloneNode(true));
    const close = () => { drawer.classList.remove('open'); backdrop.classList.remove('show'); };
    btn.addEventListener('click', () => {
      drawer.classList.add('open');
      backdrop.classList.add('show');
    });
    backdrop.addEventListener('click', close);
    drawer.addEventListener('click', e => { if (e.target.closest('a')) close(); });
  }

  const settings = load();

  function applySettings() {
    const frame = document.getElementById('gameFrame');
    if (!frame) return;
    try {
      const api = frame.contentWindow && frame.contentWindow.__opao;
      if (!api) return;
      api.setVolume(settings.volume);
      api.setMuted(settings.muted);
      api.setPadVisible(settings.touchPad !== false);
    } catch (e) {}
  }

  function initSettings() {
    const $ = (id) => document.getElementById(id);
    const vol = $('setVolume');
    if (!vol) return;
    const volVal = $('volumeVal');
    const muted = $('setMuted');
    const pad = $('setPad');

    function paint() {
      vol.value = settings.volume;
      if (volVal) volVal.textContent = settings.volume + '%';
      if (muted) muted.checked = !!settings.muted;
      if (pad) pad.checked = settings.touchPad !== false;
    }

    vol.addEventListener('input', () => {
      settings.volume = Number(vol.value) | 0;
      if (volVal) volVal.textContent = settings.volume + '%';
      save(settings);
      applySettings();
    });
    if (muted) muted.addEventListener('change', () => {
      settings.muted = muted.checked;
      save(settings);
      applySettings();
    });
    if (pad) pad.addEventListener('change', () => {
      settings.touchPad = pad.checked;
      save(settings);
      applySettings();
    });
    const reset = $('btnReset');
    if (reset) reset.addEventListener('click', () => {
      Object.assign(settings, DEFAULTS);
      save(settings);
      paint();
      applySettings();
      toast('已恢复默认设置');
    });

    paint();
  }

  function initRouter() {
    const main = document.getElementById('mainArea');
    const frame = document.getElementById('gameFrame');
    const detail = document.getElementById('detailView');
    if (!main || !frame || !detail) return;
    const page = document.querySelector('.page');
    const $ = (id) => document.getElementById(id);
    let current = null;

    function paint(id) {
      document.querySelectorAll('.gitem').forEach(a => a.classList.remove('selected'));
      const sel = id ? document.querySelector('.sidebar .gitem[data-game="' + id + '"]') : document.querySelector('[data-home]');
      if (sel) sel.classList.add('selected');
      document.querySelectorAll('.mcard').forEach(c => c.classList.toggle('active', !!id && c.dataset.card === id));
    }

    function fill(id) {
      const g = GAMES[id];
      if (!g) return;
      $('dCover').src = g.cover;
      $('dCover').alt = g.title;
      $('dTitle').textContent = g.title;
      $('dDesc').textContent = g.desc;
      $('dEngine').textContent = g.engine;
      $('dSize').textContent = g.size;
      $('dControls').textContent = g.controls;
      frame.title = g.title;
      document.querySelectorAll('[data-game-only]').forEach(el => {
        el.style.display = el.dataset.gameOnly === id ? '' : 'none';
      });
    }

    function showDetail(id, keepUrl) {
      current = id;
      fill(id);
      main.classList.remove('gameMode');
      main.classList.add('detailMode');
      page && page.classList.remove('gameMode');
      document.body.classList.remove('playing');
      paint(id);
      main.scrollTop = 0;
      if (!keepUrl) history.replaceState(null, '', urlFor('#' + id));
    }

    function showWelcome() {
      // 隔离模式下不能承载千恋，切回普通门户
      if (COI) { location.href = location.pathname; return; }
      current = null;
      main.classList.remove('gameMode', 'detailMode');
      page && page.classList.remove('gameMode');
      document.body.classList.remove('playing');
      paint(null);
      history.replaceState(null, '', urlFor(''));
    }

    function play(id) {
      const g = GAMES[id];
      if (!g) return;

      // Changed 需要跨源隔离：切换到同一门户的隔离模式（同一页面、同一播放器）
      if (id === 'changed' && !COI) {
        location.href = location.pathname + '?coi=1&play=changed#changed';
        return;
      }
      // 千恋必须留在普通模式，避免丢失 2.36GB 资源缓存与存档
      if (id !== 'changed' && COI) {
        location.href = location.pathname + '#' + id;
        return;
      }
      if (id === 'changed' && !window.crossOriginIsolated) {
        toast('正在准备运行环境，请稍候…');
        return;
      }

      current = id;
      fill(id);
      main.classList.remove('detailMode');
      main.classList.add('gameMode');
      page && page.classList.add('gameMode');
      document.body.classList.add('playing');
      if (frame.getAttribute('src') !== g.src) frame.src = g.src;
      paint(id);
      history.replaceState(null, '', urlFor('#play'));
      applySettings();
      setTimeout(() => {
        try { frame.contentWindow.focus(); } catch (e) {}
        applySettings();
      }, 400);
      const drawer = document.getElementById('drawer');
      const backdrop = document.getElementById('backdrop');
      if (drawer) drawer.classList.remove('open');
      if (backdrop) backdrop.classList.remove('show');
    }

    function route() {
      // 从普通门户切到隔离模式后，自动继续播放 Changed
      if (new URLSearchParams(location.search).get('play') === 'changed') {
        showDetail('changed', true);
        if (window.crossOriginIsolated) play('changed');
        else toast('正在准备运行环境…');
        return;
      }
      const h = location.hash.replace(/^#/, '');
      if (h === 'play') {
        if (COI) play('changed');
        else play(current || 'senren');
      } else if (GAMES[h]) {
        if (COI && h !== 'changed') { location.href = location.pathname + '#' + h; return; }
        showDetail(h);
      } else {
        showWelcome();
      }
    }

    $('dPlayBtn').addEventListener('click', () => play(current || (COI ? 'changed' : 'senren')));
    $('gameBack').addEventListener('click', () => {
      if (current) showDetail(current);
      else showWelcome();
    });

    document.addEventListener('click', (e) => {
      const g = e.target.closest('[data-game]');
      if (g) {
        e.preventDefault();
        const id = g.dataset.game;
        if (COI && id !== 'changed') { location.href = location.pathname + '#' + id; return; }
        showDetail(id);
        return;
      }
      const h = e.target.closest('[data-home]');
      if (h) { e.preventDefault(); showWelcome(); }
    });

    window.addEventListener('message', (e) => {
      if (COI) return;
      if (e.origin !== new URL(GAMES.senren.src).origin) return;
      if (e.data && e.data.type === 'opao-play') play('senren');
    });

    window.addEventListener('hashchange', route);

    frame.addEventListener('load', () => { applySettings(); });

    // 设置面板可能在游戏开始后才调整，定时同步给游戏
    setInterval(() => {
      if (main.classList.contains('gameMode')) applySettings();
    }, 1500);

    route();
  }

  function initFullscreen() {
    const btn = document.getElementById('fsBtn');
    const view = document.getElementById('gameView');
    if (!btn || !view) return;
    const update = () => {
      const on = !!document.fullscreenElement;
      btn.title = on ? '退出全屏' : '全屏';
      btn.querySelector('span').textContent = on ? '退出全屏' : '全屏';
    };
    btn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        const p = view.requestFullscreen && view.requestFullscreen();
        if (p && p.catch) p.catch(() => {});
      } else {
        document.exitFullscreen && document.exitFullscreen();
      }
    });
    document.addEventListener('fullscreenchange', update);
    update();
  }

  // 清理旧版 /games/coi/ 播放页注册的 Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(list => {
      list.forEach(r => {
        if (r.scope === location.origin + '/games/coi/') r.unregister();
      });
    }).catch(() => {});
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initDrawer();
    initSettings();
    initRouter();
    initFullscreen();
  });

  window.OpaoGames = { load, save, toast, DEFAULTS, GAMES };
})();
