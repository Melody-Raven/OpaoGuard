/* Opao Games — shared portal logic: settings, tabs, cache, save data */
(() => {
  'use strict';
  const KEY = 'opao.settings.v1';
  const DEFAULTS = {
    music: 30, sfx: 70, quality: 'high', shadows: true, hpBars: true,
    difficulty: 1, showFps: false, touchSide: 'right'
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
    if (!el) {
      el = document.createElement('div');
      el.className = 'toastbar';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
  }

  function initTabs() {
    const tabs = document.querySelectorAll('.tabs button');
    if (!tabs.length) return;
    tabs.forEach(btn => btn.addEventListener('click', () => {
      tabs.forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tabpane').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      const pane = document.getElementById(btn.dataset.tab);
      if (pane) pane.classList.add('active');
    }));
  }

  function initSettings() {
    const $ = (id) => document.getElementById(id);
    if (!$('set-difficulty')) return;
    const s = load();

    const difficulty = $('set-difficulty'), quality = $('set-quality');
    const shadows = $('set-shadows'), hpBars = $('set-hpbars'), fps = $('set-fps');
    const music = $('set-music'), sfxV = $('set-sfx');
    const musicVal = $('musicVal'), sfxVal = $('sfxVal');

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
    }
    function commit() {
      s.difficulty = Number(difficulty.value) | 0;
      s.quality = quality.value;
      s.shadows = shadows.checked;
      s.hpBars = hpBars.checked;
      s.showFps = fps.checked;
      s.music = Number(music.value) | 0;
      s.sfx = Number(sfxV.value) | 0;
      save(s);
      paint();
      toast('设置已保存，下次进入游戏生效');
    }

    [difficulty, quality, shadows, hpBars, fps].forEach(el => el.addEventListener('change', commit));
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

    $('btnSaveSet')?.addEventListener('click', commit);
    $('btnResetSet')?.addEventListener('click', () => {
      Object.assign(s, DEFAULTS);
      save(s); paint(); toast('已恢复默认设置');
    });
    paint();
  }

  function initCache() {
    const btn = document.getElementById('btnClearCache');
    if (!btn) return;
    btn.addEventListener('click', async () => {
      try {
        if (window.caches) {
          const keys = await caches.keys();
          await Promise.all(keys.map(k => caches.delete(k)));
        }
        toast('本地缓存已清除');
      } catch (e) { toast('清除失败，请刷新页面'); }
    });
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
        const s = load();
        const blob = new Blob([JSON.stringify({ game: 'rusted-warfare', settings: s, ts: Date.now() }, null, 2)],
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
            const s = Object.assign(load(), data.settings || {});
            save(s);
            toast('存档已导入，刷新后生效');
            setTimeout(() => location.reload(), 700);
          } catch (e) { toast('文件格式不正确'); }
        };
        r.readAsText(f);
      });
    }
  }

  function initButtons() {
    document.querySelectorAll('[data-toast]').forEach(el => {
      el.addEventListener('click', (e) => {
        if (el.dataset.toast) { e.preventDefault(); toast(el.dataset.toast); }
      });
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTabs();
    initSettings();
    initCache();
    initSave();
    initButtons();
  });

  window.OpaoGames = { load, save, toast, DEFAULTS };
})();
