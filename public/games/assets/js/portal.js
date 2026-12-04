/* Opao Games — portal: game library + senren page */
(() => {
  'use strict';

  const SENREN = 'https://testr2china.neoorigin.cn/Games/senren/v10.html';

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

    function showGame() {
      if (frame.getAttribute('src') !== SENREN) frame.src = SENREN;
      main.classList.add('gameMode');
      history.replaceState(null, '', '#senren');
    }

    function showHome() {
      main.classList.remove('gameMode');
      if (frame.getAttribute('src') && frame.getAttribute('src') !== 'about:blank') {
        frame.src = 'about:blank';
      }
      history.replaceState(null, '', location.pathname);
    }

    function route() {
      const h = location.hash.replace(/^#/, '');
      if (h === 'senren' || h === 'play') showGame();
      else if (h === 'changed') location.replace('https://testr2china.neoorigin.cn/Games/changed/index.html');
      else showHome();
    }

    document.addEventListener('click', (e) => {
      const g = e.target.closest('[data-game]');
      if (g && g.dataset.game === 'senren') { e.preventDefault(); showGame(); return; }
      const home = e.target.closest('[data-home]');
      if (home) { e.preventDefault(); showHome(); }
    });

    window.addEventListener('message', (e) => {
      if (e.origin !== new URL(SENREN).origin) return;
      if (e.data && e.data.type === 'opao-play') showGame();
    });

    window.addEventListener('hashchange', route);

    frame.addEventListener('load', () => {
      try { frame.contentWindow.focus(); } catch (e) {}
    });

    route();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initDrawer();
    initRouter();
  });

  window.OpaoGames = { toast };
})();
