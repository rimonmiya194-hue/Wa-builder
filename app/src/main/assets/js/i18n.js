(function () {
  const DICTS = {
    en: {
      nav_home: 'Home',
      nav_projects: 'Projects',
      nav_settings: 'Settings',
      create_project: 'Create Project',
      import_project: 'Import',
      recent_projects: 'Recent Projects',
      view_all: 'View all',
      all_projects: 'Projects',
      search_projects: 'Search projects by name...',
      sort_modified: 'Recent',
      sort_name: 'Name',
      empty_title: 'No projects yet',
      empty_desc: 'Create your first offline website project or import an existing folder or ZIP archive.',
      create_first: 'Create Your First Project',
      storage_setup_title: 'Select Storage Folder',
      storage_setup_desc: 'Choose a writable location to store your real project files inside "WA Builder Project".',
      select_folder: 'Select Folder',
      settings_title: 'Settings',
      settings_general: 'General',
      settings_storage: 'Storage',
      settings_editor: 'Editor Preferences',
      settings_app: 'Application',
      theme_label: 'Appearance',
      lang_label: 'Display Language',
      haptics_label: 'Haptic Feedback',
      haptics_desc: 'Subtle tactile response on buttons and switches',
      animations_label: 'Smooth Animations',
      animations_desc: 'Enable transitions and spring UI motion',
      about_title: 'About WA Builder Studio'
    },
    bn: {
      nav_home: 'হোম',
      nav_projects: 'প্রজেক্ট',
      nav_settings: 'সেটিংস',
      create_project: 'নতুন প্রজেক্ট',
      import_project: 'ইম্পোর্ট',
      recent_projects: 'সাম্প্রতিক প্রজেক্ট',
      view_all: 'সব দেখুন',
      all_projects: 'প্রজেক্ট তালিকা',
      search_projects: 'প্রজেক্টের নাম খুঁজুন...',
      sort_modified: 'সাম্প্রতিক',
      sort_name: 'নাম',
      empty_title: 'কোনো প্রজেক্ট নেই',
      empty_desc: 'আপনার প্রথম ওয়েবসাইট প্রজেক্ট তৈরি করুন অথবা ফোল্ডার/ZIP ইম্পোর্ট করুন।',
      create_first: 'প্রথম প্রজেক্ট তৈরি করুন',
      storage_setup_title: 'স্টোরেজ ফোল্ডার নির্বাচন করুন',
      storage_setup_desc: '"WA Builder Project" ফোল্ডারে আসল প্রজেক্ট ফাইল রাখতে অনুমতি দিন।',
      select_folder: 'ফোল্ডার বাছুন',
      settings_title: 'সেটিংস',
      settings_general: 'সাধারণ',
      settings_storage: 'স্টোরেজ',
      settings_editor: 'এডিটর পছন্দ',
      settings_app: 'অ্যাপ্লিকেশন',
      theme_label: 'থিম',
      lang_label: 'ভাষা',
      haptics_label: 'হ্যাপটিক ফিডব্যাক',
      haptics_desc: 'বাটন ট্যাপে হালকা ভাইব্রেশন',
      animations_label: 'স্মুথ অ্যানিমেশন',
      animations_desc: 'ট্রানজিশন ও অ্যানিমেশন চালু রাখুন',
      about_title: 'WA Builder Studio সম্পর্কে'
    },
    es: {
      nav_home: 'Inicio',
      nav_projects: 'Proyectos',
      nav_settings: 'Ajustes',
      create_project: 'Crear Proyecto',
      import_project: 'Importar',
      recent_projects: 'Proyectos Recientes',
      view_all: 'Ver todo',
      all_projects: 'Proyectos',
      search_projects: 'Buscar proyectos por nombre...',
      sort_modified: 'Reciente',
      sort_name: 'Nombre',
      empty_title: 'Sin proyectos aún',
      empty_desc: 'Crea tu primer proyecto web o importa una carpeta o archivo ZIP existente.',
      create_first: 'Crear Tu Primer Proyecto',
      storage_setup_title: 'Seleccionar Carpeta',
      storage_setup_desc: 'Elige una ubicación para guardar tus archivos reales en "WA Builder Project".',
      select_folder: 'Elegir Carpeta',
      settings_title: 'Ajustes',
      settings_general: 'General',
      settings_storage: 'Almacenamiento',
      settings_editor: 'Preferencias del Editor',
      settings_app: 'Aplicación',
      theme_label: 'Apariencia',
      lang_label: 'Idioma',
      haptics_label: 'Vibración Háptica',
      haptics_desc: 'Respuesta táctil sutil al interactuar',
      animations_label: 'Animaciones Fluidas',
      animations_desc: 'Activa transiciones y movimiento visual',
      about_title: 'Acerca de WA Builder Studio'
    },
    zh: {
      nav_home: '首页',
      nav_projects: '项目',
      nav_settings: '设置',
      create_project: '新建项目',
      import_project: '导入',
      recent_projects: '最近项目',
      view_all: '查看全部',
      all_projects: '项目列表',
      search_projects: '按名称搜索项目...',
      sort_modified: '最近修改',
      sort_name: '名称',
      empty_title: '暂无项目',
      empty_desc: '创建你的第一个本地网页项目，或从文件夹 / ZIP 压缩包导入。',
      create_first: '创建第一个项目',
      storage_setup_title: '选择存储目录',
      storage_setup_desc: '请选择一个可写目录用于保存 "WA Builder Project" 中的真实文件。',
      select_folder: '选择目录',
      settings_title: '设置',
      settings_general: '通用',
      settings_storage: '存储',
      settings_editor: '编辑器偏好',
      settings_app: '应用',
      theme_label: '外观主题',
      lang_label: '显示语言',
      haptics_label: '触感反馈',
      haptics_desc: '点击按钮与开关时提供轻微震动',
      animations_label: '流畅动画',
      animations_desc: '启用页面切换与微交互动画',
      about_title: '关于 WA Builder Studio'
    }
  };

  let currentLang = 'en';

  function resolveLang(pref) {
    if (pref && pref !== 'system' && DICTS[pref]) return pref;
    const nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
    return DICTS[nav] ? nav : 'en';
  }

  function setLanguage(pref) {
    currentLang = resolveLang(pref);
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key);
    });
  }

  function t(key) {
    return (DICTS[currentLang] && DICTS[currentLang][key]) || DICTS.en[key] || key;
  }

  window.WAI18n = { setLanguage, t, getLang: () => currentLang };
})();
