document.querySelectorAll('.admin-nav a').forEach(link => {
  link.addEventListener('click', () => {
    document.querySelectorAll('.admin-nav a').forEach(item => item.classList.remove('active'));
    link.classList.add('active');
  });
});

const loginForm = document.querySelector('#admin-login-form');
const loginBox = document.querySelector('#admin-login');
const adminContent = document.querySelector('#admin-content');
const loginStatus = document.querySelector('#login-status');
const identity = document.querySelector('#admin-identity');
const tokenKey = 'redox_admin_token';
let softwarePendingDelete = null;
let activeFeedbackId = null;
let activeFeedback = null;
let previousUnreadCount = null;
let feedbackPoll = null;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
}

async function loadCategories() {
  const list = document.querySelector('#category-management-list');
  const select = document.querySelector('#software-category');
  if (!list || !select) return;
  const selected = select.value;
  const status = document.querySelector('#category-status');
  try {
    const data = await adminFetch('/api/software/categories');
    const categories = data.items || [];
    list.innerHTML = categories.length ? categories.map(category => `
      <article class="category-management-item">
        <div><strong>${escapeHtml(category.name)}</strong><small>${Number(category.software_count)} ta dastur</small></div>
        <button class="btn btn-ghost delete-category" type="button" data-category-id="${escapeHtml(category.id)}" ${Number(category.software_count) ? 'disabled title="Avval biriktirilgan dasturlarni boshqa kategoriyaga o‘tkazing"' : ''}>O‘chirish</button>
      </article>
    `).join('') : '<p class="chat-empty">Kategoriyalar mavjud emas.</p>';
    select.innerHTML = categories.map(category => `
      <option value="${escapeHtml(category.slug)}">${escapeHtml(category.name)}</option>
    `).join('');
    if (categories.some(category => category.slug === selected)) select.value = selected;
    if (!categories.length) select.innerHTML = '<option value="">Avval kategoriya qo‘shing</option>';
    if (status) status.textContent = `${categories.length} ta kategoriya`;
  } catch (error) {
    list.innerHTML = `<p class="chat-empty">${escapeHtml(error.message)}</p>`;
    select.innerHTML = '<option value="">Kategoriyalarni yuklab bo‘lmadi</option>';
    if (status) status.textContent = error.message;
  }
}

async function adminFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${sessionStorage.getItem(tokenKey)}`);
  const response = await fetch(url, { ...options, headers });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || 'So‘rov bajarilmadi.');
  return data;
}

async function loadSoftwareManagement() {
  const list = document.querySelector('#software-management-list');
  const status = document.querySelector('#software-list-status');
  if (!list) return;
  status.textContent = 'Dasturlar yuklanmoqda...';
  try {
    const data = await adminFetch('/api/software/admin/all');
    const stat = document.querySelector('#stat-software');
    if (stat) stat.textContent = data.total ?? data.items?.length ?? 0;
    status.textContent = `${data.items?.length || 0} ta dastur`;
    list.innerHTML = data.items?.length ? data.items.map(item => `
      <article class="software-management-item">
        ${item.icon_path
          ? `<img src="${escapeHtml(item.icon_path)}" alt="">`
          : '<span class="software-status">No icon</span>'}
        <div>
          <strong>${escapeHtml(item.name)}</strong>
          <small>${escapeHtml(item.category || 'Boshqa')} · ${escapeHtml(item.download_count || 0)} yuklab olish</small>
        </div>
        <span class="software-status ${item.status === 'published' ? 'published' : ''}">${escapeHtml(item.status)}</span>
        <button class="btn btn-ghost delete-software" type="button" data-software-id="${escapeHtml(item.id)}" data-software-name="${escapeHtml(item.name)}">O‘chirish</button>
      </article>
    `).join('') : '<p class="chat-empty">Hozircha dasturlar yo‘q.</p>';
  } catch (error) {
    status.textContent = error.message;
  }
}

function renderChart(timeline) {
  const container = document.querySelector('#analytics-chart');
  if (!timeline.length) {
    container.innerHTML = '<p class="chat-empty">Tanlangan davr uchun ma’lumot yo‘q.</p>';
    return;
  }
  const width = 900;
  const height = 220;
  const left = 38;
  const right = 12;
  const top = 14;
  const bottom = 32;
  const graphHeight = height - top - bottom;
  const graphWidth = width - left - right;
  const max = Math.max(1, ...timeline.flatMap(point => [Number(point.views), Number(point.downloads)]));
  const slot = graphWidth / timeline.length;
  const barWidth = Math.max(2, Math.min(12, slot * 0.32));
  const grid = [0, 0.5, 1].map(fraction => {
    const y = top + graphHeight * fraction;
    return `<line class="chart-grid" x1="${left}" y1="${y}" x2="${width - right}" y2="${y}"></line><text x="2" y="${y + 3}">${Math.round(max * (1 - fraction))}</text>`;
  }).join('');
  const bars = timeline.map((point, index) => {
    const x = left + slot * index + slot / 2;
    const views = Number(point.views);
    const downloads = Number(point.downloads);
    const viewsHeight = views / max * graphHeight;
    const downloadsHeight = downloads / max * graphHeight;
    return `<rect class="chart-views" x="${x - barWidth - 1}" y="${top + graphHeight - viewsHeight}" width="${barWidth}" height="${viewsHeight}" rx="2"><title>${views} ko‘rish</title></rect>
      <rect class="chart-downloads" x="${x + 1}" y="${top + graphHeight - downloadsHeight}" width="${barWidth}" height="${downloadsHeight}" rx="2"><title>${downloads} yuklab olish</title></rect>`;
  }).join('');
  const labelStep = Math.max(1, Math.ceil(timeline.length / 6));
  const labels = timeline.map((point, index) => {
    if (index % labelStep !== 0 && index !== timeline.length - 1) return '';
    const date = new Date(point.bucket);
    const label = document.querySelector('#analytics-period').value === 'day'
      ? date.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' })
      : date.toLocaleDateString('uz-UZ', { day: 'numeric', month: 'short' });
    const x = left + slot * index + slot / 2;
    return `<text x="${x}" y="${height - 7}" text-anchor="middle">${escapeHtml(label)}</text>`;
  }).join('');
  container.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Ko‘rishlar va yuklab olishlar">${grid}${bars}${labels}</svg>`;
}

function renderRankings(target, items, metric, suffix) {
  const list = document.querySelector(target);
  list.innerHTML = items.length
    ? items.map(item => `<li>${escapeHtml(item.name)}<span>${escapeHtml(item[metric])}${suffix}</span></li>`).join('')
    : '<li>Hozircha ma’lumot yo‘q</li>';
}

async function loadAnalytics() {
  const status = document.querySelector('#analytics-status');
  if (!status) return;
  status.textContent = 'Analitika yuklanmoqda...';
  try {
    const period = document.querySelector('#analytics-period').value;
    const data = await adminFetch(`/api/software/admin/analytics?period=${encodeURIComponent(period)}`);
    const totals = data.totals;
    document.querySelector('#analytics-total-views').textContent = Number(totals.total_views).toLocaleString('uz-UZ');
    document.querySelector('#analytics-period-views').textContent = `Davr bo‘yicha: ${Number(totals.period_views).toLocaleString('uz-UZ')}`;
    document.querySelector('#analytics-total-downloads').textContent = Number(totals.total_downloads).toLocaleString('uz-UZ');
    document.querySelector('#analytics-period-downloads').textContent = `Davr bo‘yicha: ${Number(totals.period_downloads).toLocaleString('uz-UZ')}`;
    document.querySelector('#analytics-most-viewed').textContent = data.mostViewed[0]?.name || 'Ma’lumot yo‘q';
    document.querySelector('#analytics-most-downloaded').textContent = data.mostDownloaded[0]?.name || 'Ma’lumot yo‘q';
    document.querySelector('#stat-software').textContent = Number(totals.software_count).toLocaleString('uz-UZ');
    document.querySelector('#stat-downloads').textContent = Number(totals.total_downloads).toLocaleString('uz-UZ');
    document.querySelector('#stat-users').textContent = Number(totals.user_count).toLocaleString('uz-UZ');
    document.querySelector('#stat-pending').textContent = Number(totals.pending_submission_count).toLocaleString('uz-UZ');
    renderChart(data.timeline);
    renderRankings('#popular-software-list', data.mostDownloaded, 'downloads', ' yuklab olish');
    renderRankings('#rated-software-list', data.highestRated, 'average_rating', ' ★');
    const body = document.querySelector('#analytics-software-list');
    body.innerHTML = data.software.length ? data.software.map(item => `
      <tr><td title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</td><td>${Number(item.views).toLocaleString('uz-UZ')}</td>
        <td>${Number(item.downloads).toLocaleString('uz-UZ')}</td>
        <td>${Number(item.review_count) ? `${Number(item.average_rating).toFixed(1)} / 5` : '—'}</td>
        <td>${Number(item.review_count).toLocaleString('uz-UZ')}</td></tr>
    `).join('') : '<tr><td colspan="5">Dasturlar mavjud emas.</td></tr>';
    status.textContent = `Haqiqiy PostgreSQL ma’lumotlari · ${data.period === 'day' ? '24 soat' : data.period === 'week' ? '7 kun' : '30 kun'}`;
  } catch (error) {
    status.textContent = error.message;
  }
}

function renderFeedbackList(items) {
  const list = document.querySelector('#feedback-management-list');
  list.innerHTML = items.length ? items.map(item => `
    <button class="feedback-conversation ${item.is_read ? '' : 'unread'} ${activeFeedbackId === item.id ? 'active' : ''}"
      type="button" data-feedback-id="${escapeHtml(item.id)}">
      <span class="feedback-conversation-meta"><span class="software-status ${item.status === 'replied' ? 'published' : ''}">${escapeHtml(item.status)}</span><small>${item.is_read ? 'O‘qilgan' : 'Yangi'}</small></span>
      <strong>${escapeHtml(item.subject)}</strong>
      <small>${escapeHtml(item.sender_name || 'Foydalanuvchi')} · ${escapeHtml(item.sender_email || 'Email yo‘q')}</small>
      <small>${escapeHtml(item.software_name || 'Umumiy')} · ${Number(item.message_count)} xabar</small>
    </button>
  `).join('') : '<p class="chat-empty">Feedback topilmadi.</p>';
}

async function loadFeedbackManagement(notify = false) {
  const status = document.querySelector('#feedback-list-status');
  if (!status) return;
  status.textContent = 'Feedbacklar yuklanmoqda...';
  try {
    const params = new URLSearchParams();
    const filter = document.querySelector('#feedback-status-filter').value;
    const search = document.querySelector('#feedback-search').value.trim();
    if (filter) params.set('status', filter);
    if (search) params.set('q', search);
    const data = await adminFetch(`/api/feedback/admin/conversations${params.size ? `?${params}` : ''}`);
    const count = Number(data.unreadCount);
    const badge = document.querySelector('#feedback-unread-badge');
    badge.hidden = count === 0;
    badge.textContent = count > 99 ? '99+' : String(count);
    if (notify && previousUnreadCount !== null && count > previousUnreadCount) {
      showToast(`${count - previousUnreadCount} ta yangi feedback yoki javob keldi.`);
    }
    previousUnreadCount = count;
    renderFeedbackList(data.items);
    status.textContent = `${data.items.length} ta suhbat · ${count} ta o‘qilmagan`;
  } catch (error) {
    status.textContent = error.message;
  }
}

function showToast(message) {
  const toast = document.querySelector('#admin-toast');
  toast.textContent = message;
  toast.classList.add('visible');
  window.setTimeout(() => toast.classList.remove('visible'), 4500);
}

function resetChat() {
  document.querySelector('#feedback-chat-subject').textContent = 'Suhbatni tanlang';
  document.querySelector('#feedback-chat-contact').textContent = '';
  document.querySelector('#feedback-chat-messages').innerHTML = '<p class="chat-empty">Suhbat tarixini ko‘rish uchun feedbackni tanlang.</p>';
  document.querySelector('#feedback-chat-status').disabled = true;
  document.querySelector('#feedback-read-toggle').disabled = true;
  document.querySelector('#feedback-delete').disabled = true;
  document.querySelector('#feedback-reply-form').elements.body.disabled = true;
  document.querySelector('#feedback-reply-form').querySelector('button[type="submit"]').disabled = true;
}

function renderAdminMessages(messages) {
  const container = document.querySelector('#feedback-chat-messages');
  container.innerHTML = messages.length ? messages.map(message => `
    <article class="chat-message ${message.sender_role === 'admin' ? 'from-admin' : 'from-user'}">
      <div><strong>${escapeHtml(message.sender_name)}</strong><time>${new Date(message.created_at).toLocaleString('uz-UZ')}</time></div>
      <p>${escapeHtml(message.body)}</p>
    </article>
  `).join('') : '<p class="chat-empty">Xabarlar mavjud emas.</p>';
  container.scrollTop = container.scrollHeight;
}

async function openFeedback(id) {
  activeFeedbackId = id;
  const item = (await loadFeedbackItem(id));
  if (!item) return;
  activeFeedback = item;
  document.querySelector('#feedback-chat-subject').textContent = item.subject;
  document.querySelector('#feedback-chat-contact').textContent = `${item.sender_name || 'Foydalanuvchi'} · ${item.sender_email || 'Email yo‘q'}`;
  const statusSelect = document.querySelector('#feedback-chat-status');
  statusSelect.disabled = false;
  statusSelect.value = item.status;
  document.querySelector('#feedback-read-toggle').disabled = false;
  document.querySelector('#feedback-read-toggle').textContent = item.is_read ? 'O‘qilmagan deb belgilash' : 'O‘qilgan deb belgilash';
  document.querySelector('#feedback-delete').disabled = false;
  document.querySelector('#feedback-reply-form').elements.body.disabled = item.status === 'closed';
  document.querySelector('#feedback-reply-form').querySelector('button[type="submit"]').disabled = item.status === 'closed';
  try {
    const data = await adminFetch(`/api/feedback/admin/conversations/${encodeURIComponent(id)}/messages`);
    renderAdminMessages(data.messages);
    activeFeedback = { ...activeFeedback, is_read: true };
    document.querySelector('#feedback-read-toggle').textContent = 'O‘qilmagan deb belgilash';
  } catch (error) {
    document.querySelector('#feedback-chat-messages').innerHTML = `<p class="chat-empty">${escapeHtml(error.message)}</p>`;
  }
  await loadFeedbackManagement();
}

async function loadFeedbackItem(id) {
  const params = new URLSearchParams();
  const filter = document.querySelector('#feedback-status-filter').value;
  const search = document.querySelector('#feedback-search').value.trim();
  if (filter) params.set('status', filter);
  if (search) params.set('q', search);
  try {
    const data = await adminFetch(`/api/feedback/admin/conversations${params.size ? `?${params}` : ''}`);
    return data.items.find(item => item.id === id) || null;
  } catch (error) {
    document.querySelector('#feedback-list-status').textContent = error.message;
    return null;
  }
}

function showAdmin(user) {
  if (!['admin', 'owner'].includes(user.role)) {
    sessionStorage.removeItem(tokenKey);
    throw new Error('Bu akkaunt admin emas. Admin yoki owner rolidagi akkauntdan foydalaning.');
  }
  loginBox.hidden = true;
  adminContent.hidden = false;
  identity.textContent = `Kirish: ${user.username} (${user.role})`;
  loadCategories();
  loadSoftwareManagement();
  loadAnalytics();
  loadFeedbackManagement();
  if (feedbackPoll) window.clearInterval(feedbackPoll);
  feedbackPoll = window.setInterval(() => {
    if (!document.hidden) loadFeedbackManagement(true);
  }, 20000);
}

async function verifySession() {
  const token = sessionStorage.getItem(tokenKey);
  if (!token) return;
  try {
    const response = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || 'Sessiya tugagan.');
    showAdmin(data.user);
  } catch {
    sessionStorage.removeItem(tokenKey);
  }
}

if (loginForm) {
  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    loginStatus.textContent = 'Tekshirilmoqda...';
    const credentials = Object.fromEntries(new FormData(loginForm));
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'Kirish amalga oshmadi.');
      sessionStorage.setItem(tokenKey, data.token);
      showAdmin(data.user);
      loginStatus.textContent = '';
    } catch (error) {
      loginStatus.textContent = error.message;
    }
  });
}

document.querySelector('#admin-logout')?.addEventListener('click', () => {
  sessionStorage.removeItem(tokenKey);
  if (feedbackPoll) window.clearInterval(feedbackPoll);
  adminContent.hidden = true;
  loginBox.hidden = false;
  loginForm.reset();
});

document.querySelector('#analytics-period')?.addEventListener('change', loadAnalytics);

let feedbackSearchTimer;
document.querySelector('#feedback-search')?.addEventListener('input', () => {
  window.clearTimeout(feedbackSearchTimer);
  feedbackSearchTimer = window.setTimeout(() => loadFeedbackManagement(), 250);
});
document.querySelector('#feedback-status-filter')?.addEventListener('change', loadFeedbackManagement);

document.querySelector('#feedback-management-list')?.addEventListener('click', event => {
  const button = event.target.closest('[data-feedback-id]');
  if (button) openFeedback(button.dataset.feedbackId);
});

document.querySelector('#feedback-chat-status')?.addEventListener('change', async event => {
  if (!activeFeedbackId) return;
  try {
    await adminFetch(`/api/feedback/admin/conversations/${encodeURIComponent(activeFeedbackId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: event.target.value })
    });
    activeFeedback = { ...activeFeedback, status: event.target.value };
    await loadFeedbackManagement();
    document.querySelector('#feedback-reply-form').elements.body.disabled = event.target.value === 'closed';
    document.querySelector('#feedback-reply-form').querySelector('button[type="submit"]').disabled = event.target.value === 'closed';
  } catch (error) {
    document.querySelector('#feedback-reply-status').textContent = error.message;
  }
});

document.querySelector('#feedback-read-toggle')?.addEventListener('click', async () => {
  if (!activeFeedback) return;
  try {
    await adminFetch(`/api/feedback/admin/conversations/${encodeURIComponent(activeFeedbackId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isRead: !activeFeedback.is_read })
    });
    activeFeedback = { ...activeFeedback, is_read: !activeFeedback.is_read };
    document.querySelector('#feedback-read-toggle').textContent = activeFeedback.is_read ? 'O‘qilmagan deb belgilash' : 'O‘qilgan deb belgilash';
    await loadFeedbackManagement();
  } catch (error) {
    document.querySelector('#feedback-reply-status').textContent = error.message;
  }
});

document.querySelector('#feedback-delete')?.addEventListener('click', async () => {
  if (!activeFeedbackId || !window.confirm('Ushbu feedback va suhbat tarixini butunlay o‘chirasizmi?')) return;
  try {
    await adminFetch(`/api/feedback/admin/conversations/${encodeURIComponent(activeFeedbackId)}`, { method: 'DELETE' });
    activeFeedbackId = null;
    activeFeedback = null;
    resetChat();
    await loadFeedbackManagement();
  } catch (error) {
    document.querySelector('#feedback-reply-status').textContent = error.message;
  }
});

document.querySelector('#feedback-reply-form')?.addEventListener('submit', async event => {
  event.preventDefault();
  if (!activeFeedbackId) return;
  const form = event.currentTarget;
  const status = document.querySelector('#feedback-reply-status');
  status.textContent = 'Javob yuborilmoqda...';
  try {
    const data = await adminFetch(`/api/feedback/admin/conversations/${encodeURIComponent(activeFeedbackId)}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: form.elements.body.value, sendEmail: form.elements.sendEmail.checked })
    });
    form.elements.body.value = '';
    const emailStatus = form.elements.sendEmail.checked
      ? (data.emailSent ? ' Email yuborildi.' : ` ${data.emailError || 'Email yuborilmadi.'}`)
      : '';
    status.textContent = `Javob suhbatga saqlandi.${emailStatus}`;
    const messages = await adminFetch(`/api/feedback/admin/conversations/${encodeURIComponent(activeFeedbackId)}/messages`);
    renderAdminMessages(messages.messages);
    activeFeedback = { ...activeFeedback, status: 'replied', is_read: true };
    document.querySelector('#feedback-chat-status').value = activeFeedback.status;
    await loadFeedbackManagement();
  } catch (error) {
    status.textContent = error.message;
  }
});

const uploadForm = document.querySelector('#software-upload-form');
if (uploadForm) {
  uploadForm.addEventListener('submit', async event => {
    event.preventDefault();
    const status = document.querySelector('#upload-status');
    const token = sessionStorage.getItem(tokenKey);
    if (!token) {
      status.textContent = 'Sessiya tugagan. Qayta kiring.';
      return;
    }
    status.textContent = 'Saqlanmoqda...';
    const formData = new FormData(uploadForm);
    formData.set('publish', uploadForm.elements.publish.checked ? 'true' : 'false');
    try {
      const response = await fetch('/api/software', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'Dastur saqlanmadi.');
      status.textContent = 'Dastur saqlandi.';
      uploadForm.reset();
      loadSoftwareManagement();
      loadAnalytics();
    } catch (error) {
      status.textContent = error.message;
    }
  });
}

document.querySelector('#category-form')?.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = document.querySelector('#category-status');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  status.textContent = 'Kategoriya saqlanmoqda...';
  try {
    await adminFetch('/api/software/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: form.elements.name.value })
    });
    form.reset();
    await loadCategories();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

document.querySelector('#category-management-list')?.addEventListener('click', async event => {
  const button = event.target.closest('.delete-category');
  if (!button || button.disabled) return;
  if (!window.confirm('Ushbu kategoriyani o‘chirmoqchimisiz?')) return;
  button.disabled = true;
  button.textContent = 'O‘chirilmoqda...';
  try {
    await adminFetch(`/api/software/categories/${encodeURIComponent(button.dataset.categoryId)}`, { method: 'DELETE' });
    await loadCategories();
  } catch (error) {
    document.querySelector('#category-status').textContent = error.message;
    button.disabled = false;
    button.textContent = 'O‘chirish';
  }
});

document.querySelector('#reload-software')?.addEventListener('click', loadSoftwareManagement);

document.querySelector('#software-management-list')?.addEventListener('click', async event => {
  const button = event.target.closest('.delete-software');
  if (!button) return;
  softwarePendingDelete = { id: button.dataset.softwareId, name: button.dataset.softwareName || 'Bu dastur', button };
  document.querySelector('#delete-software-name').textContent = softwarePendingDelete.name;
  document.querySelector('#delete-software-dialog').showModal();
});

document.querySelector('#delete-software-dialog')?.addEventListener('close', async event => {
  if (!softwarePendingDelete) return;
  if (event.currentTarget.returnValue !== 'confirm') {
    softwarePendingDelete = null;
    return;
  }
  const pending = softwarePendingDelete;
  softwarePendingDelete = null;
  pending.button.disabled = true;
  pending.button.textContent = 'O‘chirilmoqda...';
  try {
    await adminFetch(`/api/software/${encodeURIComponent(pending.id)}`, { method: 'DELETE' });
    await Promise.all([loadSoftwareManagement(), loadAnalytics()]);
  } catch (error) {
    pending.button.disabled = false;
    pending.button.textContent = 'O‘chirish';
    document.querySelector('#software-list-status').textContent = error.message;
  }
});

verifySession();
