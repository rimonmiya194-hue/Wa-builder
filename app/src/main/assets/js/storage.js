(function () {
  let reqCounter = 0;
  const pending = new Map();
  const listeners = new Map();

  window.__onNativeCallback = function (requestId, payload) {
    const entry = pending.get(requestId);
    if (!entry) return;
    pending.delete(requestId);
    entry.resolve(payload || { ok: false, error: 'Empty native response.' });
  };

  window.__onNativeEvent = function (eventName, payload) {
    const set = listeners.get(eventName);
    if (!set) return;
    set.forEach((fn) => {
      try {
        fn(payload || {});
      } catch (_) {}
    });
  };

  function hasNativeBridge() {
    return typeof window.WABridge === 'object' && typeof window.WABridge.call === 'function';
  }

  function call(method, payload = {}) {
    if (!hasNativeBridge()) {
      return Promise.resolve({
        ok: false,
        nativeUnavailable: true,
        error: 'Android native bridge is unavailable in this browser preview.'
      });
    }
    return new Promise((resolve) => {
      const id = `req_${++reqCounter}_${Date.now()}`;
      pending.set(id, { resolve });
      try {
        window.WABridge.call(method, JSON.stringify(payload), id);
      } catch (err) {
        pending.delete(id);
        resolve({ ok: false, error: String(err) });
      }
    });
  }

  function on(eventName, callback) {
    if (!listeners.has(eventName)) listeners.set(eventName, new Set());
    listeners.get(eventName).add(callback);
    return () => listeners.get(eventName)?.delete(callback);
  }

  function haptic(type = 'light') {
    if (hasNativeBridge() && typeof window.WABridge.performHaptic === 'function') {
      try {
        window.WABridge.performHaptic(type);
      } catch (_) {}
    }
  }

  window.WAStorage = {
    hasNativeBridge,
    call,
    on,
    haptic
  };
})();
