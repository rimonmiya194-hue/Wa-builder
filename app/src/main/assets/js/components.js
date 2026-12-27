(function () {
  const modalRoot = () => document.getElementById('modalRoot');
  const toastRoot = () => document.getElementById('toastRoot');
  const modalStack = [];
  let activePopup = null;
  const visibilityListeners = new Set();

  function onModalVisibilityChange(fn) {
    visibilityListeners.add(fn);
    return () => visibilityListeners.delete(fn);
  }

  function emitModalVisibility() {
    const isOpen = modalStack.length > 0 || !!activePopup;
    visibilityListeners.forEach((fn) => {
      try { fn(isOpen); } catch (_e) {}
    });
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDate(timestamp) {
    if (!timestamp) return '';
    const d = new Date(timestamp);
    if (Number.isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function toast(message, _type = 'info', duration = 2600) {
    const root = toastRoot();
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'hw-toast';
    el.textContent = String(message ?? '');
    root.appendChild(el);
    setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 220);
    }, duration);
  }

  function openModal({ title, bodyHtml, footerHtml = '', variant = 'center', closable = true, onMount, onClose }) {
    const root = modalRoot();
    if (!root) return null;

    const backdrop = document.createElement('div');
    backdrop.className = `hw-modal-backdrop ${variant === 'sheet' ? 'sheet' : ''}`;
    backdrop.innerHTML = `
      <div class="hw-modal-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <div class="hw-modal-header">
          <h2 class="hw-modal-title">${escapeHtml(title)}</h2>
          ${closable && variant === 'sheet' ? `<button class="hw-icon-btn modal-close-btn" type="button" aria-label="Close">${window.WAIcons.svg('x', 20)}</button>` : ''}
        </div>
        <div class="hw-modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="hw-modal-footer">${footerHtml}</div>` : ''}
      </div>
    `;

    const handle = {
      el: backdrop,
      closable,
      close() {
        const idx = modalStack.indexOf(handle);
        if (idx === -1) return;
        modalStack.splice(idx, 1);
        backdrop.remove();
        if (modalStack.length === 0) {
          root.classList.remove('open');
          root.setAttribute('aria-hidden', 'true');
        }
        emitModalVisibility();
        if (typeof onClose === 'function') onClose();
      },
      setBody(html) {
        const body = backdrop.querySelector('.hw-modal-body');
        if (body) body.innerHTML = html;
      }
    };

    if (closable) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) handle.close();
      });
      backdrop.querySelector('.modal-close-btn')?.addEventListener('click', () => handle.close());
    }

    root.appendChild(backdrop);
    root.classList.add('open');
    root.setAttribute('aria-hidden', 'false');
    modalStack.push(handle);
    emitModalVisibility();

    if (typeof onMount === 'function') onMount(backdrop, handle);
    return handle;
  }

  function closeTopModal() {
    if (modalStack.length === 0) return false;
    const top = modalStack[modalStack.length - 1];
    if (top.closable) top.close();
    return true;
  }

  function hasOpenModal() {
    return modalStack.length > 0 || !!activePopup;
  }

  function closeTopPopup() {
    if (!activePopup) return false;
    activePopup.close();
    return true;
  }

  function showPopupMenu(anchorEl, items) {
    closeTopPopup();
    const backdrop = document.createElement('div');
    backdrop.className = 'hw-popup-backdrop';

    const menu = document.createElement('div');
    menu.className = 'hw-popup-menu';
    menu.innerHTML = items.map((item, idx) => `
      <button type="button" class="hw-popup-item ${item.danger ? 'danger' : ''}" data-idx="${idx}">${escapeHtml(item.label)}</button>
    `).join('');

    document.body.appendChild(backdrop);
    document.body.appendChild(menu);

    const rect = anchorEl ? anchorEl.getBoundingClientRect() : { right: window.innerWidth - 12, bottom: 64, top: 64 };
    const menuW = Math.max(185, menu.offsetWidth || 185);
    const menuH = menu.offsetHeight || (items.length * 44 + 12);
    let left = Math.min(window.innerWidth - menuW - 8, Math.max(8, rect.right - menuW));
    let top = rect.bottom + 4;
    if (top + menuH > window.innerHeight - 16) {
      top = Math.max(12, rect.top - menuH - 4);
    }
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;

    const close = () => {
      backdrop.remove();
      menu.remove();
      if (activePopup && activePopup.close === close) {
        activePopup = null;
        emitModalVisibility();
      }
    };
    activePopup = { close };
    emitModalVisibility();

    backdrop.addEventListener('click', close);
    menu.querySelectorAll('.hw-popup-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-idx'));
        close();
        if (items[idx] && typeof items[idx].onClick === 'function') items[idx].onClick();
      });
    });
  }

  function confirmDialog({ title, message, confirmText = 'OK', cancelText = 'CANCEL', danger = false, onConfirm }) {
    return openModal({
      title,
      variant: 'center',
      bodyHtml: `<p style="color:var(--text-sub);font-size:14.5px;line-height:1.5;">${escapeHtml(message)}</p>`,
      footerHtml: `
        <button type="button" class="hw-dlg-btn" data-action="cancel">${escapeHtml(cancelText)}</button>
        <button type="button" class="hw-dlg-btn ${danger ? 'danger' : ''}" data-action="confirm">${escapeHtml(confirmText)}</button>
      `,
      onMount(el, h) {
        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-action="confirm"]')?.addEventListener('click', () => {
          window.WAStorage.haptic(danger ? 'heavy' : 'light');
          h.close();
          if (typeof onConfirm === 'function') onConfirm();
        });
      }
    });
  }

  function actionSheet({ title, items }) {
    return openModal({
      title,
      variant: 'center',
      bodyHtml: `
        <div class="hw-menu-list">
          ${items.map((item, idx) => `
            <button type="button" class="hw-menu-item ${item.danger ? 'danger' : ''}" data-idx="${idx}">
              ${item.icon ? window.WAIcons.svg(item.icon, 20) : ''}
              <span>${escapeHtml(item.label)}</span>
            </button>`).join('')}
        </div>
      `,
      onMount(el, h) {
        el.querySelectorAll('.hw-menu-item').forEach((btn) => {
          btn.addEventListener('click', () => {
            const idx = Number(btn.getAttribute('data-idx'));
            h.close();
            if (items[idx] && typeof items[idx].onClick === 'function') items[idx].onClick();
          });
        });
      }
    });
  }

  function progressDialog(title, initialMessage = 'Please wait...', onCancel = null) {
    const modal = openModal({
      title,
      variant: 'center',
      closable: false,
      bodyHtml: `
        <div style="display:flex;align-items:center;gap:12px;">
          <div class="hw-spinner"></div>
          <div data-role="progress-msg" style="font-size:14px;color:var(--text-sub);">${escapeHtml(initialMessage)}</div>
        </div>
        <div class="hw-progress-track"><div class="hw-progress-fill" data-role="progress-bar" style="width:6%"></div></div>
        <div data-role="progress-pct" style="font-size:12px;color:var(--text-sub);text-align:right;">6%</div>
      `,
      footerHtml: typeof onCancel === 'function'
        ? `<button type="button" class="hw-dlg-btn" data-action="cancel-progress">CANCEL</button>`
        : '',
      onMount(el) {
        if (typeof onCancel === 'function') {
          el.querySelector('[data-action="cancel-progress"]')?.addEventListener('click', onCancel);
        }
      }
    });
    return {
      update(percent, message) {
        const bar = modal?.el.querySelector('[data-role="progress-bar"]');
        const msg = modal?.el.querySelector('[data-role="progress-msg"]');
        const pct = modal?.el.querySelector('[data-role="progress-pct"]');
        const clamped = Math.max(0, Math.min(100, Math.round(percent)));
        if (bar) bar.style.width = `${clamped}%`;
        if (msg && message) msg.textContent = message;
        if (pct) pct.textContent = `${clamped}%`;
      },
      close() { modal?.close(); }
    };
  }

  function radioDialog({ title, options, selectedValue, onSelect }) {
    return openModal({
      title,
      variant: 'center',
      bodyHtml: `
        <div class="hw-menu-list">
          ${options.map((opt) => `
            <button type="button" class="hw-menu-item ${opt.value === selectedValue ? 'active' : ''}" data-value="${escapeHtml(opt.value)}">
              <span>${escapeHtml(opt.label)}</span>
              <span class="hw-radio-dot" aria-hidden="true"></span>
            </button>`).join('')}
        </div>
      `,
      onMount(el, h) {
        el.querySelectorAll('.hw-menu-item').forEach((btn) => {
          btn.addEventListener('click', () => {
            const val = btn.getAttribute('data-value');
            h.close();
            if (typeof onSelect === 'function') onSelect(val);
          });
        });
      }
    });
  }

  window.WAUI = {
    escapeHtml,
    formatDate,
    formatBytes,
    toast,
    openModal,
    closeTopModal,
    hasOpenModal,
    showPopupMenu,
    closeTopPopup,
    onModalVisibilityChange,
    confirmDialog,
    actionSheet,
    progressDialog,
    radioDialog
  };
})();
