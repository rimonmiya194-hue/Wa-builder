(function () {
  const modalRoot = () => document.getElementById('modalRoot');
  const toastRoot = () => document.getElementById('toastRoot');
  const modalStack = [];
  const visibilityListeners = new Set();

  function onModalVisibilityChange(fn) {
    visibilityListeners.add(fn);
    return () => visibilityListeners.delete(fn);
  }

  function emitModalVisibility() {
    const isOpen = modalStack.length > 0;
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
    if (!timestamp) return 'Just now';
    const d = new Date(timestamp);
    if (Number.isNaN(d.getTime())) return 'Recent';
    const diff = Date.now() - d.getTime();
    if (diff < 60 * 1000) return 'Just now';
    if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)}h ago`;
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function toast(message, type = 'info', duration = 2900) {
    const root = toastRoot();
    if (!root) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    const iconName = type === 'success' ? 'check' : type === 'error' ? 'warning' : 'info';
    el.innerHTML = `<span class="toast-icon">${window.WAIcons.svg(iconName, 17, 2.2)}</span><span>${escapeHtml(message)}</span>`;
    root.appendChild(el);

    setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 240);
    }, duration);
  }

  function openModal({ title, bodyHtml, footerHtml = '', variant = 'sheet', closable = true, onMount, onClose }) {
    const root = modalRoot();
    if (!root) return null;

    const backdrop = document.createElement('div');
    backdrop.className = `modal-backdrop ${variant === 'center' ? 'center' : ''}`;
    backdrop.innerHTML = `
      <div class="modal-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        ${variant === 'sheet' ? '<div class="modal-handle" aria-hidden="true"></div>' : ''}
        <div class="modal-header">
          <h2 class="modal-title">${escapeHtml(title)}</h2>
          ${closable ? `<button class="icon-btn ghost modal-close-btn" type="button" aria-label="Close">${window.WAIcons.svg('x', 20)}</button>` : ''}
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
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
          emitModalVisibility();
        }
        if (typeof onClose === 'function') onClose();
      },
      setBody(html) {
        const body = backdrop.querySelector('.modal-body');
        if (body) body.innerHTML = html;
      }
    };

    if (closable) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) handle.close();
      });
      backdrop.querySelector('.modal-close-btn')?.addEventListener('click', () => {
        window.WAStorage.haptic('light');
        handle.close();
      });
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
    if (top.closable) {
      top.close();
      return true;
    }
    return true; // swallow back press while non-closable progress runs
  }

  function hasOpenModal() {
    return modalStack.length > 0;
  }

  function confirmDialog({ title, message, confirmText = 'Confirm', cancelText = 'Cancel', danger = false, onConfirm }) {
    const modal = openModal({
      title,
      variant: 'center',
      bodyHtml: `<p style="color:var(--text-secondary);font-size:14px;line-height:1.55;">${escapeHtml(message)}</p>`,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-action="cancel">${escapeHtml(cancelText)}</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm">${escapeHtml(confirmText)}</button>
      `,
      onMount(el, h) {
        el.querySelector('[data-action="cancel"]')?.addEventListener('click', () => h.close());
        el.querySelector('[data-action="confirm"]')?.addEventListener('click', () => {
          window.WAStorage.haptic(danger ? 'heavy' : 'medium');
          h.close();
          if (typeof onConfirm === 'function') onConfirm();
        });
      }
    });
    return modal;
  }

  function actionSheet({ title, items }) {
    return openModal({
      title,
      variant: 'sheet',
      bodyHtml: `
        <div class="action-list">
          ${items
            .map(
              (item, idx) => `
              <button type="button" class="action-item ${item.danger ? 'danger' : ''}" data-idx="${idx}">
                ${window.WAIcons.svg(item.icon || 'file', 19)}
                <span>${escapeHtml(item.label)}</span>
              </button>`
            )
            .join('')}
        </div>
      `,
      onMount(el, h) {
        el.querySelectorAll('.action-item').forEach((btn) => {
          btn.addEventListener('click', () => {
            window.WAStorage.haptic('light');
            const idx = Number(btn.getAttribute('data-idx'));
            h.close();
            if (items[idx] && typeof items[idx].onClick === 'function') {
              items[idx].onClick();
            }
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
          <div class="spinner"></div>
          <div data-role="progress-msg" style="font-size:14px;color:var(--text-secondary);">${escapeHtml(initialMessage)}</div>
        </div>
        <div class="progress-track"><div class="progress-fill" data-role="progress-bar" style="width:4%"></div></div>
        <div data-role="progress-pct" style="font-size:12px;color:var(--text-muted);text-align:right;">4%</div>
      `,
      footerHtml: typeof onCancel === 'function'
        ? `<button type="button" class="btn btn-secondary" data-action="cancel-progress">Cancel</button>`
        : '',
      onMount(el) {
        if (typeof onCancel === 'function') {
          el.querySelector('[data-action="cancel-progress"]')?.addEventListener('click', () => {
            onCancel();
          });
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
      close() {
        modal?.close();
      }
    };
  }

  function radioDialog({ title, options, selectedValue, onSelect }) {
    return openModal({
      title,
      variant: 'sheet',
      bodyHtml: `
        <div class="radio-list">
          ${options
            .map(
              (opt) => `
              <button type="button" class="radio-item ${opt.value === selectedValue ? 'active' : ''}" data-value="${escapeHtml(opt.value)}">
                <div>
                  <div style="font-size:14.5px;font-weight:700;">${escapeHtml(opt.label)}</div>
                  ${opt.desc ? `<div style="font-size:12px;color:var(--text-muted);margin-top:2px;">${escapeHtml(opt.desc)}</div>` : ''}
                </div>
                <span class="radio-dot" aria-hidden="true"></span>
              </button>`
            )
            .join('')}
        </div>
      `,
      onMount(el, h) {
        el.querySelectorAll('.radio-item').forEach((btn) => {
          btn.addEventListener('click', () => {
            window.WAStorage.haptic('light');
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
    onModalVisibilityChange,
    confirmDialog,
    actionSheet,
    progressDialog,
    radioDialog
  };
})();
