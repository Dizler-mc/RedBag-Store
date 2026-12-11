let categories = [];
const categoryIcons = [
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M7 8h10M7 12h4"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 7h8M8 11h8M8 15h5"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M5 16l4-4 3 3 2-2 5 4"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.6-2.9 8.3-7 10-4.1-1.7-7-5.4-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19 12l2-2-2-3-3 1-2-1V4h-4v3L8 8 5 7l-2 3 2 2-1 2 3 2 2-1 2 2v3h4v-3l2-1 3 1 2-3-3-2z"/></svg>',
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>'
];
const translations = {
  en: {
    menu:'Menu', home:'Home', allSoftware:'All Software', popular:'Popular', latest:'Latest', login:'Sign in', store:'Explore store',
    heroTitle:'Professional software.<br><em>One secure marketplace.</em>', heroDescription:'Curated, updated and moderated software for the Red|Bag ecosystem.',
    searchPlaceholder:'Software name, category or developer...', search:'Search', catalogs:'CATALOGS', categoriesTitle:'Categories',
    viewAll:'View all', featured:'FEATURED', featuredTitle:'Featured software', newest:'LATEST', newestTitle:'Newest', trending:'TREND', trendingTitle:'Popular',
    loadingDatabase:'Database connection pending.', noDatabase:'Database is not configured.', all:'All', down:'downloads', details:'Details',
    pageAll:'All Software', catalogSearch:'Search software...', feedbackTitle:'Problem or suggestion?', subject:'Subject', message:'Message',
    submit:'Send', ratingTitle:'Rate this software', rate:'Submit rating', downloads:'downloads', open:'View details',
    categorySystem:'System & tools', categoryProductivity:'Productivity', categoryMultimedia:'Photo & video',
    categorySecurity:'Security', categoryDevelopment:'Developer tools', categoryUtilities:'Utilities', categoryOther:'Other',
    discover:'Discover your next favorite app', safeDownloads:'Hand-picked apps. Trusted downloads.',
    emptyCatalog:'No apps found. Try a different search or category.',
    footerDescription:'A trusted place to find professional software.', platform:'Platform', developerCenter:'Developer Center',
    company:'Company', help:'Help', privacy:'Privacy', contact:'Contact', rights:'All rights reserved.',
    promoFeaturedKicker:'EDITOR’S PICK', promoFeaturedTitle:'Top-rated software',
    promoFeaturedText:'Explore our expert-selected collection', promoSecurityKicker:'SECURITY',
    promoSecurityTitle:'Protect your device', promoSecurityText:'Find trusted security software'
  },
  uz: {
    menu:'Menu', home:'Bosh sahifa', allSoftware:'Barcha dasturlar', popular:'Mashhur', latest:'Yangi', login:'Kirish', store:'Do‘kon',
    heroTitle:'Professional dasturlar.<br><em>Bir xavfsiz markaz.</em>', heroDescription:'Red|Bag ekotizimi uchun tanlangan, yangilanadigan dasturlar.',
    searchPlaceholder:'Dastur nomi, kategoriya yoki ishlab chiquvchi...', search:'Izlash', catalogs:'KATALOGLAR', categoriesTitle:'Kategoriyalar',
    viewAll:'Barchasini ko‘rish', featured:'TAVSIYA ETILADI', featuredTitle:'Tanlangan dasturlar', newest:'SO‘NGGI', newestTitle:'Eng yangi', trending:'TREND', trendingTitle:'Eng mashhur',
    loadingDatabase:'Ma’lumotlar bazasi ulanmoqda.', noDatabase:'Ma’lumotlar bazasi ulanmagan.', all:'Barchasi', down:'yuklab olish', details:'Batafsil',
    pageAll:'Barcha dasturlar', catalogSearch:'Dastur nomini izlash...', feedbackTitle:'Muammo yoki taklif bormi?', subject:'Mavzu', message:'Xabar',
    submit:'Yuborish', ratingTitle:'Dasturga baho bering', rate:'Bahoni yuborish', downloads:'yuklab olish', open:'Batafsil',
    categorySystem:'Tizim va vositalar', categoryProductivity:'Samaradorlik', categoryMultimedia:'Foto va video',
    categorySecurity:'Xavfsizlik', categoryDevelopment:'Dasturchilar uchun', categoryUtilities:'Yordamchi vositalar', categoryOther:'Boshqa',
    discover:'O‘zingizga mos yangi dasturlarni toping', safeDownloads:'Tanlangan dasturlar. Ishonchli yuklab olish.',
    emptyCatalog:'Dastur topilmadi. Boshqa qidiruv yoki kategoriyani sinab ko‘ring.',
    footerDescription:'Professional dasturlarni topish uchun ishonchli platforma.', platform:'Platforma', developerCenter:'Developer markazi',
    company:'Kompaniya', help:'Yordam', privacy:'Maxfiylik', contact:'Aloqa', rights:'Barcha huquqlar himoyalangan.',
    promoFeaturedKicker:'MAXSUS TANLOV', promoFeaturedTitle:'Eng yaxshi dasturlar',
    promoFeaturedText:'Mutaxassislar tanlagan to‘plamni ko‘ring', promoSecurityKicker:'XAVFSIZLIK',
    promoSecurityTitle:'Qurilmangizni himoya qiling', promoSecurityText:'Ishonchli himoya dasturlarini toping'
  },
  ru: {
    menu:'Меню', home:'Главная', allSoftware:'Все приложения', popular:'Популярные', latest:'Новые', login:'Войти', store:'Магазин',
    heroTitle:'Профессиональные приложения.<br><em>Одна безопасная площадка.</em>', heroDescription:'Отобранное и обновляемое программное обеспечение экосистемы Red|Bag.',
    searchPlaceholder:'Название, категория или разработчик...', search:'Поиск', catalogs:'КАТАЛОГИ', categoriesTitle:'Категории',
    viewAll:'Смотреть все', featured:'РЕКОМЕНДУЕМ', featuredTitle:'Избранные приложения', newest:'НОВЫЕ', newestTitle:'Самые новые', trending:'ТРЕНД', trendingTitle:'Популярные',
    loadingDatabase:'Подключение к базе данных.', noDatabase:'База данных не настроена.', all:'Все', down:'скачиваний', details:'Подробнее',
    pageAll:'Все приложения', catalogSearch:'Поиск приложения...', feedbackTitle:'Есть проблема или предложение?', subject:'Тема', message:'Сообщение',
    submit:'Отправить', ratingTitle:'Оцените приложение', rate:'Отправить оценку', downloads:'скачиваний', open:'Подробнее',
    categorySystem:'Система и инструменты', categoryProductivity:'Продуктивность', categoryMultimedia:'Фото и видео',
    categorySecurity:'Безопасность', categoryDevelopment:'Для разработчиков', categoryUtilities:'Утилиты', categoryOther:'Другое',
    discover:'Найдите приложение для себя', safeDownloads:'Подборка приложений. Надёжные загрузки.',
    emptyCatalog:'Приложения не найдены. Попробуйте другой запрос или категорию.',
    footerDescription:'Надёжная площадка для профессиональных программ.', platform:'Платформа', developerCenter:'Для разработчиков',
    company:'Компания', help:'Помощь', privacy:'Конфиденциальность', contact:'Контакты', rights:'Все права защищены.',
    promoFeaturedKicker:'ВЫБОР РЕДАКЦИИ', promoFeaturedTitle:'Лучшие приложения',
    promoFeaturedText:'Коллекция, отобранная экспертами', promoSecurityKicker:'БЕЗОПАСНОСТЬ',
    promoSecurityTitle:'Защитите своё устройство', promoSecurityText:'Найдите надёжные приложения безопасности'
  }
};

function applyLanguage(language) {
  const lang = translations[language] ? language : 'en';
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(element => {
    const key = element.dataset.i18n;
    if (translations[lang][key]) element.textContent = translations[lang][key];
  });
  document.querySelectorAll('[data-i18n-html]').forEach(element => {
    const key = element.dataset.i18nHtml;
    if (translations[lang][key]) element.innerHTML = translations[lang][key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(element => {
    const key = element.dataset.i18nPlaceholder;
    if (translations[lang][key]) element.placeholder = translations[lang][key];
  });
  const languageSelect = document.querySelector('#language-select');
  if (languageSelect) languageSelect.value = lang;
  renderCategoryCards(lang);
}

function initPreferences() {
  const language = localStorage.getItem('redbag_language') || 'en';
  const theme = localStorage.getItem('redbag_theme') || 'dark';
  document.body.classList.toggle('light-theme', theme === 'light');
  const header = document.querySelector('.header-inner');
  if (header && !document.querySelector('#site-controls')) {
    const controls = document.createElement('div');
    controls.id = 'site-controls';
    controls.className = 'site-controls';
    controls.innerHTML = `
      <select id="language-select" class="language-select" aria-label="Language">
        <option value="en">EN</option><option value="uz">UZ</option><option value="ru">RU</option>
      </select>
      <button id="theme-toggle" class="theme-toggle" type="button" aria-label="Toggle theme">☀</button>
      <button id="particles-toggle" class="theme-toggle particles-toggle" type="button" aria-pressed="true" aria-label="Toggle mouse particle effect">✦ Effects on</button>
    `;
    header.appendChild(controls);
  }
  applyLanguage(language);
  const themeButton = document.querySelector('#theme-toggle');
  if (themeButton) themeButton.textContent = theme === 'light' ? '☾' : '☀';
  document.querySelector('#language-select')?.addEventListener('change', event => {
    localStorage.setItem('redbag_language', event.target.value);
    applyLanguage(event.target.value);
  });
  themeButton?.addEventListener('click', () => {
    const light = !document.body.classList.contains('light-theme');
    document.body.classList.toggle('light-theme', light);
    localStorage.setItem('redbag_theme', light ? 'light' : 'dark');
    themeButton.textContent = light ? '☾' : '☀';
  });
}

initPreferences();
const categoryGrid = document.querySelector('#category-grid');
function renderCategoryCards(language = document.documentElement.lang) {
  const categoryGrid = document.querySelector('#category-grid');
  const categoryNav = document.querySelector('#store-category-list');
  const selectedCategory = new URLSearchParams(location.search).get('category');
  if (categoryGrid) categoryGrid.innerHTML = categories.map((category, index) => `
    <a class="category-card" href="/software.html?category=${encodeURIComponent(category.slug)}">
      <span class="category-icon category-icon-${String(index + 1).padStart(2, '0')}">${categoryIcons[index % categoryIcons.length]}</span>
      <div><strong>${escapeHtml(category.name)}</strong><small>${Number(category.software_count || 0)} ta dastur</small></div>
      <span class="category-arrow" aria-hidden="true">↗</span>
    </a>`).join('');
  if (categoryNav) {
    categoryNav.innerHTML = `
      <a class="store-category-link ${selectedCategory ? '' : 'active'}" href="/software.html">Barchasi</a>
      ${categories.map(category => `
        <a class="store-category-link ${selectedCategory === category.slug ? 'active' : ''}"
          href="/software.html?category=${encodeURIComponent(category.slug)}">${escapeHtml(category.name)}</a>
      `).join('')}`;
  }
}

async function loadCategories() {
  if (!document.querySelector('#category-grid, #store-category-list')) return;
  try {
    const response = await fetch('/api/software/categories');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || 'Kategoriyalar yuklanmadi.');
    categories = data.items || [];
    renderCategoryCards();
  } catch (error) {
    const categoryGrid = document.querySelector('#category-grid');
    const categoryNav = document.querySelector('#store-category-list');
    if (categoryGrid) categoryGrid.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
    if (categoryNav) categoryNav.innerHTML = `<p class="store-category-error">${escapeHtml(error.message)}</p>`;
  }
}
const menuToggle = document.querySelector('.menu-toggle');
const mainNav = document.querySelector('#main-nav');
if (menuToggle && mainNav) {
  menuToggle.addEventListener('click', () => {
    const open = mainNav.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded',String(open));
  });
}
const searchForm = document.querySelector('#search-form');
if (searchForm) {
  searchForm.addEventListener('submit', event => {
    event.preventDefault();
    const query = new FormData(searchForm).get('q')?.trim();
    window.location.href = query ? `/software.html?q=${encodeURIComponent(query)}` : '/software.html';
  });
}
const year = document.querySelector('#year');
if (year) year.textContent = new Date().getFullYear();

async function loadHome() {
  const featuredGrid = document.querySelector('#featured-grid');
  const latestGrid = document.querySelector('#latest-grid');
  const popularGrid = document.querySelector('#popular-grid');
  if (!featuredGrid && !latestGrid && !popularGrid) return;
  try {
    const response = await fetch('/api/software');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || 'Dasturlar yuklanmadi.');
    const items = data.items || [];
    const suggestions = document.querySelector('#software-suggestions');
    if (suggestions) {
      suggestions.replaceChildren(...items.map(item => {
        const option = document.createElement('option');
        option.value = item.name;
        return option;
      }));
    }
    const recent = [...items].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at)).slice(0, 6);
    const popular = [...items].sort((a, b) => Number(b.download_count) - Number(a.download_count)).slice(0, 6);
    const featured = items.filter(item => item.featured).slice(0, 6);
    if (featuredGrid) featuredGrid.innerHTML = (featured.length ? featured : popular).map(softwareCard).join('') || '<div class="empty-state">Hozircha nashr qilingan dastur yo‘q.</div>';
    if (latestGrid) latestGrid.innerHTML = recent.map(softwareCard).join('') || '<div class="empty-state">Yangi dasturlar hozircha mavjud emas.</div>';
    if (popularGrid) popularGrid.innerHTML = popular.map(softwareCard).join('') || '<div class="empty-state">Hozircha statistik ma’lumot mavjud emas.</div>';
  } catch (error) {
    for (const grid of [featuredGrid, latestGrid, popularGrid]) {
      if (grid) grid.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
    }
  }
}

function softwareCard(item) {
  const language = translations[document.documentElement.lang] || translations.en;
  const initials = escapeHtml(String(item.name || 'R').trim().slice(0, 1).toUpperCase());
  const category = escapeHtml(item.category || 'Other');
  const downloadCount = new Intl.NumberFormat(document.documentElement.lang).format(Number(item.download_count || 0));
  const averageRating = Number(item.average_rating || 0);
  const viewCount = new Intl.NumberFormat(document.documentElement.lang).format(Number(item.view_count || 0));
  return `
    <article class="software-card store-app-card">
      <a class="app-card-main" href="/details.html?software=${encodeURIComponent(item.slug)}" aria-label="${escapeHtml(item.name)}">
        <span class="app-icon-wrap">${item.icon_path
          ? `<img class="app-icon" src="${escapeHtml(item.icon_path)}" alt="">`
          : `<span class="app-icon-placeholder">${initials}</span>`}</span>
        <span class="app-card-copy">
          <span class="app-category">${category}</span>
          <strong class="app-title">${escapeHtml(item.name)}</strong>
          <span class="app-description">${escapeHtml(item.short_description || '')}</span>
          ${item.developer ? `<span class="app-developer">${escapeHtml(item.developer)}</span>` : ''}
        </span>
      </a>
      <div class="app-card-footer">
        <span class="app-card-metrics">
          <span class="app-rating" aria-label="Reyting">${averageRating ? `★ ${averageRating.toFixed(1)}` : 'Yangi'}</span>
          <span class="app-downloads"><span aria-hidden="true">↓</span> ${downloadCount} ${language.downloads}</span>
          <span class="app-views" aria-label="Ko‘rishlar">${viewCount} ko‘rish</span>
        </span>
        <a class="app-open-link" href="/details.html?software=${encodeURIComponent(item.slug)}">${language.open} <span aria-hidden="true">→</span></a>
      </div>
    </article>
  `;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
}

function formatFileSize(bytes) {
  const size = Number(bytes || 0);
  if (!size) return 'Ko‘rsatilmagan';
  const units = ['B', 'KB', 'MB', 'GB'];
  const unit = Math.min(Math.floor(Math.log(size) / Math.log(1024)), units.length - 1);
  return `${(size / (1024 ** unit)).toFixed(unit ? 1 : 0)} ${units[unit]}`;
}

function bindSoftwareFeedback(slug) {
  let selectedRating = 0;
  const stars = document.querySelectorAll('#rating-stars button');
  stars.forEach(star => {
    star.addEventListener('mouseenter', () => {
      const rating = Number(star.dataset.rating);
      stars.forEach((item, index) => item.classList.toggle('active', index < rating));
    });
    star.addEventListener('click', () => {
      selectedRating = Number(star.dataset.rating);
      stars.forEach((item, index) => item.classList.toggle('selected', index < selectedRating));
    });
  });
  document.querySelector('#rating-stars')?.addEventListener('mouseleave', () => {
    stars.forEach((item, index) => item.classList.toggle('active', index < selectedRating));
  });
  document.querySelector('#submit-review')?.addEventListener('click', async () => {
    const status = document.querySelector('#review-status');
    if (!selectedRating) {
      status.textContent = 'Avval yulduzchadan baho tanlang.';
      return;
    }
    status.textContent = 'Yuborilmoqda...';
    const response = await fetch(`/api/software/${encodeURIComponent(slug)}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rating: selectedRating,
        body: document.querySelector('#review-comment')?.value.trim() || ''
      })
    });
    const data = await response.json();
    status.textContent = response.ok ? 'Baho muvaffaqiyatli saqlandi.' : (data.error?.message || 'Baho saqlanmadi.');
  });
  document.querySelector('#feedback-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const status = document.querySelector('#feedback-status');
    status.textContent = 'Yuborilmoqda...';
    try {
      const payload = Object.fromEntries(new FormData(form));
      payload.softwareSlug = slug;
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'Xabar yuborilmadi.');
      saveFeedbackConversation(data.conversation.id, data.accessToken, payload.name);
      status.textContent = data.accessEmailSent
        ? 'Xabar yuborildi. Suhbat havolasi emailga ham jo‘natildi.'
        : 'Xabar saqlandi. Suhbatni ko‘rish uchun Feedback Center sahifasidan foydalaning.';
      form.reset();
    } catch (error) {
      status.textContent = error.message || 'Serverga ulanib bo‘lmadi.';
    }
  });
}

function saveFeedbackConversation(id, token, name) {
  const key = 'redbag_feedback_conversations';
  const existing = JSON.parse(localStorage.getItem(key) || '[]')
    .filter(item => item && item.id !== id && typeof item.token === 'string');
  existing.unshift({ id, token, name: String(name || 'Feedback').slice(0, 120) });
  localStorage.setItem(key, JSON.stringify(existing.slice(0, 20)));
}

async function loadCatalog() {
  const catalog = document.querySelector('#software-catalog');
  if (!catalog) return;
  catalog.setAttribute('aria-busy', 'true');
  catalog.innerHTML = Array.from({ length: 8 }, () => `
    <div class="store-skeleton-card" aria-hidden="true">
      <span class="store-skeleton-icon"></span><span class="store-skeleton-line"></span>
      <span class="store-skeleton-line short"></span><span class="store-skeleton-footer"></span>
    </div>`).join('');
  const params = new URLSearchParams(location.search);
  const query = params.get('q');
  const category = params.get('category');
  const sort = params.get('sort');
  const queryInput = document.querySelector('#catalog-query');
  if (query && queryInput) queryInput.value = query;
  const apiParams = new URLSearchParams();
  if (query) apiParams.set('q', query);
  if (category) apiParams.set('category', category);
  if (sort) apiParams.set('sort', sort);
  try {
    const response = await fetch(`/api/software${apiParams.size ? `?${apiParams}` : ''}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || 'Dasturlar yuklanmadi.');
    catalog.innerHTML = data.items?.length
      ? data.items.map(softwareCard).join('')
      : `<div class="empty-state">${translations[document.documentElement.lang].emptyCatalog}</div>`;
  } catch (error) {
    catalog.innerHTML = `<div class="empty-state">${escapeHtml(error.message || 'Dasturlarni yuklab bo‘lmadi.')}</div>`;
  } finally {
    catalog.setAttribute('aria-busy', 'false');
  }
}

document.querySelector('#catalog-search')?.addEventListener('submit', event => {
  event.preventDefault();
  const query = new FormData(event.currentTarget).get('q')?.trim();
  const params = new URLSearchParams(location.search);
  if (query) params.set('q', query);
  else params.delete('q');
  window.location.href = `/software.html${params.size ? `?${params}` : ''}`;
});

async function loadDetails() {
  const root = document.querySelector('#software-details');
  if (!root) return;
  const slug = new URLSearchParams(location.search).get('software');
  if (!slug) {
    root.innerHTML = '<div class="empty-state">Dastur ko‘rsatilmagan.</div>';
    return;
  }
  try {
    const response = await fetch(`/api/software/${encodeURIComponent(slug)}`);
    if (!response.ok) throw new Error();
    const data = await response.json();
    const item = data.software;
    const latest = data.versions[0];
    document.title = `${item.name} — Red|Bag`;
    root.innerHTML = `
      <section class="software-detail">
        <div>
          ${item.icon_path ? `<img src="${item.icon_path}" alt="" style="width:96px;height:96px;border-radius:18px;object-fit:cover">` : '<div class="category-icon" style="width:96px;height:96px">R</div>'}
          <span class="section-kicker">${escapeHtml(item.category || 'Boshqa')}</span>
          <h1>${escapeHtml(item.name)}</h1>
          <p>${escapeHtml(item.description || item.short_description || '')}</p>
          <p><strong>Developer:</strong> ${escapeHtml(item.developer_name || 'Red|Bag')} · <strong>Versiya:</strong> ${escapeHtml(latest?.version || '1.0.0')} · <strong>Hajmi:</strong> ${formatFileSize(latest?.file_size)}</p>
          <p><strong>Yuklab olish:</strong> ${escapeHtml(item.download_count || 0)} · <strong>OS:</strong> ${escapeHtml(item.supported_os?.join(', ') || 'Ko‘rsatilmagan')}</p>
          ${latest ? `<a class="btn btn-primary" href="/api/software/${encodeURIComponent(slug)}/download">Yuklab olish</a>` : '<button class="btn btn-ghost" disabled>Fayl hali mavjud emas</button>'}
        </div>
        <div class="software-detail-meta">
          <article><span>Reyting</span><strong>${Number(item.average_rating || 0).toFixed(1)} / 5</strong></article>
          <article><span>Sharhlar</span><strong>${item.review_count || 0}</strong></article>
          <article><span>Operatsion tizimlar</span><strong>${escapeHtml(item.supported_os?.join(', ') || 'Ko‘rsatilmagan')}</strong></article>
        </div>
      </section>
      ${data.screenshots?.length ? `<section class="section"><h2>Skrinshotlar</h2><div class="software-grid">${data.screenshots.map(image => `<img src="${image.file_path}" alt="${escapeHtml(item.name)} skrinshoti" style="width:100%;border-radius:10px;border:1px solid var(--border)">`).join('')}</div></section>` : ''}
      ${latest?.installation_instructions ? `<section class="section"><h2>O‘rnatish ko‘rsatmasi</h2><p>${escapeHtml(latest.installation_instructions)}</p></section>` : ''}
      ${latest?.release_notes ? `<section class="section"><h2>O‘zgartirishlar</h2><p>${escapeHtml(latest.release_notes)}</p></section>` : ''}
      <section class="section">
        <div class="section-heading"><div><span class="section-kicker">USER REVIEWS</span><h2>Sharhlar</h2></div></div>
        <div class="review-list">${data.reviews?.length ? data.reviews.map(review => `
          <article class="review-card"><div><strong>${escapeHtml(review.username || 'Foydalanuvchi')}</strong><span>${'★'.repeat(Number(review.rating))}</span></div>
            ${review.title ? `<h3>${escapeHtml(review.title)}</h3>` : ''}
            ${review.body ? `<p>${escapeHtml(review.body)}</p>` : ''}
            <small>${new Date(review.created_at).toLocaleDateString(document.documentElement.lang)}</small>
          </article>`).join('') : '<p class="empty-state">Hozircha sharhlar yo‘q.</p>'}</div>
      </section>
      <section class="feedback-section section">
        <div class="section-heading">
          <div><span class="section-kicker">OVOZ BERISH</span><h2>Dasturga baho bering</h2></div>
        </div>
        <div class="rating-panel">
          <div id="rating-stars" class="rating-stars" aria-label="1 dan 5 gacha baholash">
            ${[1,2,3,4,5].map(value => `<button type="button" data-rating="${value}" aria-label="${value} yulduzcha">★</button>`).join('')}
          </div>
          <textarea id="review-comment" rows="3" placeholder="Qisqa fikr va tavsiya (ixtiyoriy)"></textarea>
          <button class="btn btn-primary" id="submit-review" type="button">Bahoni yuborish</button>
          <p id="review-status" class="feedback-status" aria-live="polite"></p>
        </div>
      </section>
      <section class="feedback-section section">
        <div class="section-heading">
          <div><span class="section-kicker">ALOQA</span><h2>Muammo yoki taklif bormi?</h2></div>
        </div>
        <form id="feedback-form" class="feedback-form">
          <input type="hidden" name="type" value="problem">
          <label>Ismingiz<input name="name" maxlength="120" required autocomplete="name"></label>
          <label>Email manzilingiz<input name="email" type="email" maxlength="255" required autocomplete="email"></label>
          <label>Mavzu<input name="subject" maxlength="160" required placeholder="Masalan: O‘rnatishda muammo"></label>
          <label>Xabar<textarea name="body" rows="5" required placeholder="Muammo yoki taklifingizni batafsil yozing..."></textarea></label>
          <button class="btn btn-primary" type="submit">Yuborish</button>
          <p id="feedback-status" class="feedback-status" aria-live="polite"></p>
        </form>
      </section>
    `;
    bindSoftwareFeedback(slug);
  } catch {
    root.innerHTML = '<div class="empty-state">Dastur topilmadi yoki bazaga ulanib bo‘lmadi.</div>';
  }
}

loadCatalog();
loadCategories();
loadHome();
loadDetails();

const splash = document.querySelector('#splash-screen');
if (splash) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.setTimeout(() => splash.classList.add('is-hidden'), reduceMotion ? 300 : 2000);
  splash.addEventListener('transitionend', () => splash.remove());
}
