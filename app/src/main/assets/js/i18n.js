(function () {
  const DICT = {
    en: {
      nav_home: 'Home',
      create_project: 'Create Project',
      no_projects: 'No projects.',
      project_list: 'Project List',
      search: 'Search',
      settings_panel: 'Settings Panel',
      website: 'Website',
      import_btn: 'Import',
      php_ready: 'PHP Server Ready',
      publish_btn: 'Publish Your Website',
      how_to_publish: 'How to publish?',
      recommendations: 'Recommendations',
      view_more: 'View More'
    },
    zh: {
      nav_home: '主页',
      create_project: '创建项目',
      no_projects: '暂无项目。',
      project_list: '项目列表',
      search: '搜索',
      settings_panel: '设置面板',
      website: '网站',
      import_btn: '导入',
      php_ready: 'PHP 服务器已就绪',
      publish_btn: '发布你的网站',
      how_to_publish: '如何发布？',
      recommendations: '推荐',
      view_more: '查看更多'
    },
    es: {
      nav_home: 'Inicio',
      create_project: 'Crear proyecto',
      no_projects: 'Sin proyectos.',
      project_list: 'Lista de proyectos',
      search: 'Buscar',
      settings_panel: 'Panel de ajustes',
      website: 'Sitio web',
      import_btn: 'Importar',
      php_ready: 'Servidor PHP listo',
      publish_btn: 'Publicar sitio web',
      how_to_publish: '¿Cómo publicar?',
      recommendations: 'Recomendaciones',
      view_more: 'Ver más'
    }
  };

  let currentLang = 'en';

  function resolveLang(lang) {
    if (lang === 'system') {
      const nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
      return DICT[nav] ? nav : 'en';
    }
    return DICT[lang] ? lang : 'en';
  }

  function setLanguage(lang) {
    currentLang = resolveLang(lang);
    applyStatic();
  }

  function t(key) {
    return (DICT[currentLang] && DICT[currentLang][key]) || DICT.en[key] || key;
  }

  function applyStatic() {
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
  }

  window.WAI18n = { setLanguage, t, applyStatic, getLang: () => currentLang };
})();
