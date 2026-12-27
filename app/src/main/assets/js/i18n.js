(function () {
  const DICT = {
    en: {
      nav_home: 'Home',
      nav_projects: 'Projects',
      nav_tools: 'Tools',
      nav_settings: 'Settings',
      create_project: 'New Project',
      project_list: 'Projects',
      search: 'Search projects...',
      no_projects: 'No projects yet. Create your first website or import a ZIP.',
      settings_panel: 'Settings',
      import_btn: 'Import',
      website: 'Project Files'
    },
    bn: {
      nav_home: 'হোম',
      nav_projects: 'প্রজেক্ট',
      nav_tools: 'টুলস',
      nav_settings: 'সেটিংস',
      create_project: 'নতুন প্রজেক্ট',
      project_list: 'প্রজেক্ট তালিকা',
      search: 'প্রজেক্ট খুঁজুন...',
      no_projects: 'এখনো কোনো প্রজেক্ট নেই। প্রথম ওয়েবসাইট তৈরি করুন।',
      settings_panel: 'সেটিংস',
      import_btn: 'ইমপোর্ট',
      website: 'প্রজেক্ট ফাইল'
    },
    es: {
      nav_home: 'Inicio',
      nav_projects: 'Proyectos',
      nav_tools: 'Herramientas',
      nav_settings: 'Ajustes',
      create_project: 'Nuevo Proyecto',
      project_list: 'Proyectos',
      search: 'Buscar proyectos...',
      no_projects: 'Aún no hay proyectos. Crea tu primer sitio web.',
      settings_panel: 'Ajustes',
      import_btn: 'Importar',
      website: 'Archivos del Proyecto'
    },
    zh: {
      nav_home: '主页',
      nav_projects: '项目',
      nav_tools: '工具',
      nav_settings: '设置',
      create_project: '新建项目',
      project_list: '项目列表',
      search: '搜索项目...',
      no_projects: '暂无项目，点击创建你的第一个网站。',
      settings_panel: '设置',
      import_btn: '导入',
      website: '项目文件'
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
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && DICT[currentLang]?.[key]) {
        el.textContent = DICT[currentLang][key];
      }
    });
  }

  function t(key) {
    return DICT[currentLang]?.[key] || DICT.en[key] || key;
  }

  window.WAI18n = { setLanguage, t, getLanguage: () => currentLang };
})();
