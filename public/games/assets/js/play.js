/* Opao Games — Changed player shell (cross-origin isolated) */
(() => {
  'use strict';

  const RELOAD_KEY = 'opao.coi.reloads';
  let started = false;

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

  function initPlayer() {
    const frame = document.getElementById('gameFrame');
    const loading = document.getElementById('coiLoading');
    const text = document.getElementById('coiText');
    if (!frame || !loading) return;

    // 让键盘输入直接进入游戏 iframe（同源，可聚焦其窗口）
    frame.addEventListener('load', () => {
      try { frame.contentWindow.focus(); } catch (e) {}
    });

    const start = () => {
      if (started) return;
      started = true;
      sessionStorage.removeItem(RELOAD_KEY);
      if (!frame.getAttribute('src')) frame.src = './game/';
      loading.style.display = 'none';
    };
    const fail = () => {
      if (started) return;
      if (text) text.innerHTML = '运行环境准备失败，请<a href="javascript:location.reload()">刷新页面</a>重试';
    };

    const tick = setInterval(() => {
      if (window.crossOriginIsolated) { clearInterval(tick); start(); }
    }, 500);

    if (window.crossOriginIsolated) {
      clearInterval(tick);
      start();
      return;
    }

    if (!('serviceWorker' in navigator)) { fail(); return; }

    // coi-serviceworker registers the SW; make sure the page is actually
    // controlled by it, reloading a couple of times if necessary.
    navigator.serviceWorker.ready.then(() => {
      if (window.crossOriginIsolated) { start(); return; }
      const times = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
      if (times < 3) {
        sessionStorage.setItem(RELOAD_KEY, String(times + 1));
        setTimeout(() => location.reload(), 700);
      } else {
        setTimeout(() => { if (!window.crossOriginIsolated) fail(); }, 5000);
      }
    }).catch(() => fail());
  }

  document.addEventListener('DOMContentLoaded', () => {
    initDrawer();
    initPlayer();
  });
})();
