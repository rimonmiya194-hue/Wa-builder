(function () {
  const PRIMARY_TABS = ['home', 'projects', 'tools', 'settings'];
  const historyStack = [];
  const routes = new Map();
  let currentRoute = 'home';
  let currentParams = {};
  let currentCleanup = null;

  function register(routeName, renderer) {
    routes.set(routeName, renderer);
  }

  function runCleanup() {
    if (typeof currentCleanup === 'function') {
      try { currentCleanup(); } catch (_err) {}
      currentCleanup = null;
    }
  }

  function attachCleanup(result) {
    if (typeof result === 'function') {
      currentCleanup = result;
    } else if (result && typeof result.then === 'function') {
      const targetRoute = currentRoute;
      result.then((fn) => {
        if (typeof fn === 'function') {
          if (currentRoute === targetRoute) currentCleanup = fn;
          else fn();
        }
      }).catch(() => {});
    }
  }

  function updateNavVisuals(routeName) {
    const bottomNav = document.getElementById('bottomNav');
    const viewContainer = document.getElementById('viewContainer');
    const toastRoot = document.getElementById('toastRoot');

    const isPrimary = PRIMARY_TABS.includes(routeName);
    bottomNav?.classList.toggle('hidden', !isPrimary);
    viewContainer?.classList.toggle('no-nav', !isPrimary);
    viewContainer?.classList.toggle('editor-mode', routeName === 'editor');
    viewContainer?.classList.toggle('preview-mode', routeName === 'preview');
    toastRoot?.classList.toggle('no-nav', !isPrimary);

    document.querySelectorAll('.wa-nav-item').forEach((btn) => {
      const r = btn.getAttribute('data-route');
      const active = r === routeName;
      btn.classList.toggle('active', active);
      const iconEl = btn.querySelector('.wa-nav-icon');
      if (!iconEl) return;
      if (r === 'home') iconEl.innerHTML = window.WAIcons.svg(active ? 'homeFilled' : 'home', 22, 1.9);
      else if (r === 'projects') iconEl.innerHTML = window.WAIcons.svg(active ? 'projectsFilled' : 'projects', 22, 1.9);
      else if (r === 'tools') iconEl.innerHTML = window.WAIcons.svg('tools', 21, active ? 2.2 : 1.85);
      else if (r === 'settings') iconEl.innerHTML = window.WAIcons.svg('settings', 21, active ? 2.2 : 1.85);
    });
  }

  function navigate(routeName, params = {}, options = {}) {
    const renderer = routes.get(routeName);
    if (!renderer) return;

    runCleanup();
    const { replace = false, fromBack = false } = options;
    if (!fromBack && !replace && currentRoute && (currentRoute !== routeName || JSON.stringify(currentParams) !== JSON.stringify(params))) {
      if (PRIMARY_TABS.includes(routeName)) {
        historyStack.length = 0;
        if (routeName !== 'home') historyStack.push({ route: 'home', params: {} });
      } else {
        historyStack.push({ route: currentRoute, params: currentParams });
      }
    }

    currentRoute = routeName;
    currentParams = params;
    updateNavVisuals(routeName);

    const container = document.getElementById('viewContainer');
    if (!container) return;
    container.scrollTop = 0;

    const wrapper = document.createElement('div');
    wrapper.className = 'screen';
    container.innerHTML = '';
    container.appendChild(wrapper);

    attachCleanup(renderer(wrapper, params));
  }

  function back() {
    if (window.WAUI.closeTopPopup && window.WAUI.closeTopPopup()) return true;
    if (window.WAUI.closeTopModal()) return true;
    if (historyStack.length > 0) {
      const prev = historyStack.pop();
      navigate(prev.route, prev.params, { fromBack: true });
      return true;
    }
    if (currentRoute !== 'home') {
      navigate('home', {}, { fromBack: true });
      return true;
    }
    return false;
  }

  function rerender() {
    const renderer = routes.get(currentRoute);
    if (!renderer) return;
    runCleanup();
    const container = document.getElementById('viewContainer');
    if (!container) return;
    const scrollPos = container.scrollTop;
    const wrapper = document.createElement('div');
    wrapper.className = 'screen';
    container.innerHTML = '';
    container.appendChild(wrapper);
    attachCleanup(renderer(wrapper, currentParams));
    container.scrollTop = scrollPos;
  }

  window.__handleBackPress = () => back();

  window.WANav = {
    register,
    navigate,
    back,
    rerender,
    getCurrentRoute: () => currentRoute,
    getCurrentParams: () => currentParams
  };
})();
