'use strict';
// The quick look at a product's live web build. One control, always top left, same place as in the hub.
const { ipcRenderer } = require('electron');
window.addEventListener('DOMContentLoaded', () => {
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647';
  let hovering = false;
  const btn = document.createElement('button');
  btn.textContent = '\u2190  DATUM';
  btn.setAttribute('aria-label', 'Back to the catalogue');
  btn.style.cssText = [
    'pointer-events:auto', 'position:absolute', 'top:16px', 'left:16px',
    'padding:10px 16px', 'border-radius:999px', 'border:1px solid rgba(255,255,255,.22)',
    'background:rgba(12,14,18,.72)', 'color:#eef1f6', 'font:600 13px/1 system-ui,sans-serif',
    'letter-spacing:.02em', 'cursor:pointer', 'backdrop-filter:blur(14px)',
    'box-shadow:0 6px 24px rgba(0,0,0,.45)', 'opacity:.92', 'transition:opacity .35s'
  ].join(';');

  btn.onclick = () => ipcRenderer.send('web:back');
  host.appendChild(btn);
  document.documentElement.appendChild(host);
  window.addEventListener('keydown', e => { if (e.key === 'Escape') ipcRenderer.send('web:back'); }, true);
  // It stays in the same corner, but gets out of the way of whatever the product draws there.
  setTimeout(() => { if (!hovering) btn.style.opacity = '.26'; }, 3200);
  btn.addEventListener('mouseenter', () => { hovering = true; btn.style.opacity = '1'; });
  btn.addEventListener('mouseleave', () => { hovering = false; btn.style.opacity = '.26'; });
});
