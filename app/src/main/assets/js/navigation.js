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
      try {
        currentCleanup();
      } catch (_err) {
        // ignore cleanup error during transition
      }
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
    const indicator = document.getElementById('navIndicator');
    const viewContainer = document.getElementById('viewContainer');
    const toastRoot = document.getElementById('toastRoot');

    const isPrimary = PRIMARY_TABS.includes(routeName);
    bottomNav?.classList.toggle('hidden', !isPrimary);
    viewContainer?.classList.toggle('no-nav', !isPrimary);
    viewContainer?.classList.toggle('editor-mode', routeName === 'editor');
    viewContainer?.classList.toggle('preview-mode', routeName === 'preview');
    viewContainer?.classList.toggle('dev-mode', routeName === 'developer');
    toastRoot?.classList.toggle('no-nav', !isPrimary);

    if (isPrimary) {
      const idx = PRIMARY_TABS.indexOf(routeName);
      if (indicator) {
        indicator.style.transform = `translateX(${idx * 100}%)`;
      }
      document.querySelectorAll('.nav-item').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-route') === routeName);
      });
    }
  }

  function navigate(routeName, params = {}, options = {}) {
    const renderer = routes.get(routeName);
    if (!renderer) return;

    runCleanup();

    const { replace = false, fromBack = false } = options;
    if (!fromBack && !replace && currentRoute && (currentRoute !== routeName || JSON.stringify(currentParams) !== JSON.stringify(params))) {
      // Keep stack clean when jumping between primary tabs
      if (PRIMARY_TABS.includes(routeName)) {
        historyStack.length = 0;
        if (routeName !== 'home') {
          historyStack.push({ route: 'home', params: {} });
        }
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
    wrapper.className = routeName === 'editor' ? 'screen' : 'screen anim-page';
    container.innerHTML = '';
    container.appendChild(wrapper);

    attachCleanup(renderer(wrapper, params));
  }

  function back() {
    if (window.WAUI.closeTopModal()) {
      return true;
    }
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

  window.__handleBackPress = function () {
    return back();
  };

  window.WANav = {
    register,
    navigate,
    back,
    rerender,
    getCurrentRoute: () => currentRoute,
    getCurrentParams: () => currentParams
  };
})();
