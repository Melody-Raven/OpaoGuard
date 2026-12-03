/* Opao Games — portal settings/tabs/cache/save */
(() => {
  'use strict';
  const KEY = 'opao.settings.v1';
  const DEFAULTS = {
    music: 30, sfx: 70, quality: 'high', shadows: true, hpBars: true,
    difficulty: 1, showFps: false, touchSide: 'right',
    musicOn: true, sfxOn: true, dragSelect: true, preloadMusic: true, subtitle: true, fx: true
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
    // 复用侧栏内容
    drawer.appendChild(sidebar.querySelector('.list').cloneNode(true));
    const close = () => { drawer.classList.remove('open'); backdrop.classList.remove('show'); };
    btn.addEventListener('click', () => {
      drawer.classList.add('open');
      backdrop.classList.add('show');
    });
    backdrop.addEventListener('click', close);
    drawer.addEventListener('click', e => { if (e.target.closest('a')) close(); });
  }

  function initSettings() {
    const $ = (id) => document.getElementById(id);
    if (!$('set-difficulty')) return;
    const s = load();

    const difficulty = $('set-difficulty');
    const quality = $('set-quality');
    const qualityGroup = $('qualityGroup');
    const shadows = $('set-shadows'), hpBars = $('set-hpbars'), fps = $('set-fps');
    const music = $('set-music'), sfxV = $('set-sfx');
    const musicOn = $('set-musicon'), sfxOn = $('set-sfxon');
    const dragSelect = $('set-dragselect'), preload = $('set-preload');
    const lang = $('set-lang'), subtitle = $('set-subtitle'), fx = $('set-fx');
    const musicVal = $('musicVal'), sfxVal = $('sfxVal');

    function paintQuality() {
      if (!qualityGroup) return;
      qualityGroup.querySelectorAll('button').forEach(b => {
        b.classList.toggle('on', b.dataset.q === s.quality);
      });
    }
    function paint() {
      difficulty.value = String(s.difficulty);
      quality.value = s.quality;
      shadows.checked = !!s.shadows;
      hpBars.checked = !!s.hpBars;
      fps.checked = !!s.showFps;
      music.value = s.music;
      sfxV.value = s.sfx;
      musicVal.textContent = s.music + '%';
      sfxVal.textContent = s.sfx + '%';
      if (musicOn) musicOn.checked = s.musicOn !== false;
      if (sfxOn) sfxOn.checked = s.sfxOn !== false;
      if (dragSelect) dragSelect.checked = s.dragSelect !== false;
      if (preload) preload.checked = s.preloadMusic === false; // “减少预读”= 不预加载
      if (subtitle) subtitle.value = s.subtitle === false ? '0' : '1';
      if (fx) fx.value = s.fx === false ? 'close' : 'open';
      paintQuality();
    }
    function commit(silent) {
      s.difficulty = Number(difficulty.value) | 0;
      s.quality = quality.value;
      s.shadows = shadows.checked;
      s.hpBars = hpBars.checked;
      s.showFps = fps.checked;
      s.music = Number(music.value) | 0;
      s.sfx = Number(sfxV.value) | 0;
      if (musicOn) s.musicOn = musicOn.checked;
      if (sfxOn) s.sfxOn = sfxOn.checked;
      if (dragSelect) s.dragSelect = dragSelect.checked;
      if (preload) s.preloadMusic = !preload.checked;
      if (subtitle) s.subtitle = subtitle.value === '1';
      if (fx) s.fx = fx.value === 'open';
      save(s);
      paint();
      if (!silent) toast('设置已保存，下次进入游戏生效');
    }

    [difficulty, shadows, hpBars, fps, musicOn, sfxOn, dragSelect, preload, subtitle, fx]
      .filter(Boolean).forEach(el => el.addEventListener('change', () => commit()));
    quality.addEventListener('change', () => commit());
    if (qualityGroup) {
      qualityGroup.querySelectorAll('button').forEach(b => b.addEventListener('click', () => {
        quality.value = b.dataset.q;
        s.quality = b.dataset.q;
        save(s);
        paintQuality();
        toast('画质已设置为：' + b.textContent.trim());
      }));
    }
    music.addEventListener('input', () => {
      musicVal.textContent = music.value + '%';
      s.music = Number(music.value) | 0; save(s);
    });
    sfxV.addEventListener('input', () => {
      sfxVal.textContent = sfxV.value + '%';
      s.sfx = Number(sfxV.value) | 0; save(s);
    });
    music.addEventListener('change', () => toast('音乐音量已保存'));
    sfxV.addEventListener('change', () => toast('音效音量已保存'));

    $('btnSaveSet')?.addEventListener('click', () => commit());
    $('btnResetSet')?.addEventListener('click', () => {
      Object.assign(s, DEFAULTS); save(s); paint(); toast('已恢复默认设置');
    });
    paint();
  }

  function initCache() {
    const btn = document.getElementById('btnClearCache');
    if (btn) {
      btn.addEventListener('click', async () => {
        try {
          if (window.caches) {
            const keys = await caches.keys();
            await Promise.all(keys.map(k => caches.delete(k)));
          }
          toast('本地缓存已清除');
        } catch (e) { toast('清除失败，请刷新页面'); }
      });
    }
    const est = document.getElementById('cacheSize');
    if (est && navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(({ usage }) => {
        if (usage) est.textContent = (usage / 1048576).toFixed(1) + ' MB';
      }).catch(() => {});
    }
  }

  function initSave() {
    const exportBtn = document.getElementById('btnExport');
    const importInput = document.getElementById('importFile');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const blob = new Blob([JSON.stringify({ game: 'rusted-warfare', settings: load(), ts: Date.now() }, null, 2)],
          { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'opao-rusted-warfare-save.json';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        toast('存档已导出');
      });
    }
    if (importInput) {
      importInput.addEventListener('change', () => {
        const f = importInput.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => {
          try {
            const data = JSON.parse(r.result);
            save(Object.assign(load(), data.settings || {}));
            toast('存档已导入，刷新后生效');
            setTimeout(() => location.reload(), 700);
          } catch (e) { toast('文件格式不正确'); }
        };
        r.readAsText(f);
      });
    }
  }

  function initGameView() {
    const main = document.getElementById('mainArea');
    const frame = document.getElementById('gameFrame');
    if (!main || !frame) return;
    const page = document.querySelector('.page');
    const SRC = {
      senren: 'https://testr2china.neoorigin.cn/Games/senren/v10.html',
      changed: '/games/changed/'
    };
    function paint(id) {
      document.querySelectorAll('.gitem').forEach(a => a.classList.remove('selected'));
      const sel = id ? document.querySelector('.sidebar .gitem[data-game="' + id + '"]') : document.querySelector('[data-home]');
      if (sel) sel.classList.add('selected');
      document.querySelectorAll('.mcard').forEach(c => {
        c.classList.toggle('active', !!id && c.dataset.card === id);
      });
    }
    function open(id, push, play) {
      if (!SRC[id]) return;
      // Changed 需要跨源隔离（SharedArrayBuffer），必须作为顶层页面在新标签页打开
      if (id === 'changed') {
        const win = window.open(SRC[id], '_blank');
        if (!win) location.href = SRC[id];
        return;
      }
      if (frame.getAttribute('src') !== SRC[id]) frame.src = SRC[id];
      main.classList.add('gameMode');
      if (page) page.classList.toggle('gameMode', !!play);
      paint(id);
      if (push !== false) history.replaceState(null, '', '#' + (play ? 'play' : id));
      const drawer = document.getElementById('drawer');
      const backdrop = document.getElementById('backdrop');
      if (drawer) drawer.classList.remove('open');
      if (backdrop) backdrop.classList.remove('show');
    }
    function close(push) {
      main.classList.remove('gameMode');
      if (page) page.classList.remove('gameMode');
      paint(null);
      if (push !== false) history.replaceState(null, '', location.pathname);
    }
    document.addEventListener('click', (e) => {
      const g = e.target.closest('[data-game]');
      if (g) { e.preventDefault(); open(g.dataset.game); return; }
      const h = e.target.closest('[data-home]');
      if (h) { e.preventDefault(); close(); }
    });
    window.addEventListener('message', (e) => {
      if (e.origin !== new URL(SRC.senren).origin) return;
      if (e.data && e.data.type === 'opao-play') open('senren', true, true);
    });
    window.addEventListener('hashchange', () => {
      const id = location.hash.replace(/^#/, '');
      if (id === 'play') open('senren', false, true);
      else if (id) open(id, false, false);
      else close(false);
    });
    const initial = location.hash.replace(/^#/, '');
    if (initial === 'play') open('senren', false, true);
    else if (initial) open(initial, false, false);
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initDrawer();
    initSettings();
    initCache();
    initSave();
    initGameView();
  });

  window.OpaoGames = { load, save, toast, DEFAULTS };
})();
