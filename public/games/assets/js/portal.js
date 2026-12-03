/* Opao Games — portal: game library + shared inline player */
(() => {
  'use strict';

  const GAMES = {
    senren: {
      title: '千恋＊万花',
      src: 'https://testr2china.neoorigin.cn/Games/senren/v10.html'
    },
    changed: {
      title: 'Changed',
      src: '/games/coi/embed.html?coi=1'
    }
  };

  // ?coi=1：同一门户的跨源隔离模式，仅用于 Changed
  const COI = new URLSearchParams(location.search).get('coi') === '1';
  const urlFor = (hash) => location.pathname + (COI ? '?coi=1' : '') + (hash || '');

  let toastTimer = null;
  function toast(msg) {
    let el = document.querySelector('.toastbar');
    if (!el) { el = document.createElement('div'); el.className = 'toastbar'; document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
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

  function initRouter() {
    const main = document.getElementById('mainArea');
    const frame = document.getElementById('gameFrame');
    if (!main || !frame) return;
    const page = document.querySelector('.page');

    function closeDrawer() {
      const drawer = document.getElementById('drawer');
      const backdrop = document.getElementById('backdrop');
      if (drawer) drawer.classList.remove('open');
      if (backdrop) backdrop.classList.remove('show');
    }

    function open(id) {
      const g = GAMES[id];
      if (!g) return;

      // Changed 需要跨源隔离：切到同一门户的隔离模式，直接进入游戏页
      if (id === 'changed' && !COI) {
        location.href = location.pathname + '?coi=1&play=changed#changed';
        return;
      }
      // 千恋必须留在普通模式，避免丢失 2.36GB 资源缓存与存档
      if (id !== 'changed' && COI) {
        sessionStorage.setItem('opao.lastGame', id);
        location.href = location.pathname + '#' + id;
        return;
      }
      if (id === 'changed' && !window.crossOriginIsolated) {
        toast('正在准备运行环境，请稍候…');
        return;
      }

      sessionStorage.setItem('opao.lastGame', id);
      if (frame.getAttribute('src') !== g.src) frame.src = g.src;
      frame.title = g.title;
      main.classList.add('gameMode');
      page && page.classList.add('gameMode');
      document.body.classList.add('playing');
      history.replaceState(null, '', urlFor('#' + id));
      closeDrawer();
    }

    function home() {
      if (COI) { location.href = location.pathname; return; }
      main.classList.remove('gameMode');
      page && page.classList.remove('gameMode');
      document.body.classList.remove('playing');
      history.replaceState(null, '', location.pathname);
    }

    function route() {
      // 从普通门户切到隔离模式后，自动继续打开 Changed
      if (new URLSearchParams(location.search).get('play') === 'changed') {
        open('changed');
        return;
      }
      const h = location.hash.replace(/^#/, '');
      if (h === 'play') {
        open(sessionStorage.getItem('opao.lastGame') || (COI ? 'changed' : 'senren'));
      } else if (GAMES[h]) {
        open(h);
      } else {
        home();
      }
    }

    const back = document.getElementById('gameBack');
    if (back) back.addEventListener('click', home);

    document.addEventListener('click', (e) => {
      const g = e.target.closest('[data-game]');
      if (g) { e.preventDefault(); open(g.dataset.game); return; }
      const h = e.target.closest('[data-home]');
      if (h) { e.preventDefault(); home(); }
    });

    window.addEventListener('message', (e) => {
      if (COI) return;
      if (e.origin !== new URL(GAMES.senren.src).origin) return;
      if (e.data && e.data.type === 'opao-play') open('senren');
    });

    window.addEventListener('hashchange', route);

    frame.addEventListener('load', () => {
      try { frame.contentWindow.focus(); } catch (e) {}
    });

    route();
  }

  function initFullscreen() {
    const btn = document.getElementById('fsBtn');
    const view = document.getElementById('gameView');
    if (!btn || !view) return;
    const update = () => {
      const on = !!document.fullscreenElement;
      btn.title = on ? '退出全屏' : '全屏';
      const span = btn.querySelector('span');
      if (span) span.textContent = on ? '退出全屏' : '全屏';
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
    initDrawer();
    initRouter();
    initFullscreen();
  });

  window.OpaoGames = { toast, GAMES };
})();
