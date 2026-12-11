(() => {
  const storageKey = 'redbag_feedback_conversations';
  const form = document.querySelector('#public-feedback-form');
  const list = document.querySelector('#user-conversation-list');
  const chat = document.querySelector('#user-chat-messages');
  const replyForm = document.querySelector('#user-reply-form');
  const query = new URLSearchParams(location.search);
  const linkedId = query.get('conversation');
  const linkedToken = query.get('token');
  let selectedConversation = null;
  let previousMessageCount = 0;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[character]));
  }

  function conversations() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '[]');
      return Array.isArray(saved) ? saved.filter(item => item && typeof item.id === 'string' && typeof item.token === 'string') : [];
    } catch (error) {
      console.error('Saved feedback conversations could not be read.', error);
      return [];
    }
  }

  function saveConversation(id, token, name) {
    const saved = conversations().filter(item => item.id !== id);
    saved.unshift({ id, token, name: String(name || 'Feedback').slice(0, 120) });
    localStorage.setItem(storageKey, JSON.stringify(saved.slice(0, 20)));
    renderConversationList();
    openConversation(id);
  }

  function renderConversationList() {
    if (!list) return;
    const saved = conversations();
    list.innerHTML = saved.length ? saved.map(item => `
      <button class="user-conversation-button ${selectedConversation?.id === item.id ? 'active' : ''}" type="button" data-conversation-id="${escapeHtml(item.id)}">
        <strong>${escapeHtml(item.name || 'Feedback')}</strong><small>${escapeHtml(item.id.slice(0, 8))}</small>
      </button>
    `).join('') : '<p class="chat-empty">Hozircha saqlangan suhbat yo‘q.</p>';
  }

  function renderMessages(messages) {
    chat.innerHTML = messages.length ? messages.map(message => `
      <article class="chat-message ${message.sender_role === 'admin' ? 'from-admin' : 'from-user'}">
        <div><strong>${escapeHtml(message.sender_name)}</strong><time>${new Date(message.created_at).toLocaleString(document.documentElement.lang)}</time></div>
        <p>${escapeHtml(message.body)}</p>
      </article>
    `).join('') : '<p class="chat-empty">Xabarlar mavjud emas.</p>';
    chat.scrollTop = chat.scrollHeight;
  }

  async function loadMessages(conversation, notify = false) {
    const response = await fetch(`/api/feedback/${encodeURIComponent(conversation.id)}/messages`, {
      headers: { 'X-Conversation-Token': conversation.token }
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || 'Suhbat yuklanmadi.');
    renderMessages(data.messages);
    if (notify && data.messages.length > previousMessageCount && previousMessageCount > 0) {
      document.querySelector('#user-conversations-status').textContent = 'Suhbatga yangi xabar keldi.';
    }
    previousMessageCount = data.messages.length;
  }

  async function openConversation(id) {
    selectedConversation = conversations().find(item => item.id === id) || null;
    previousMessageCount = 0;
    renderConversationList();
    const subject = document.querySelector('#user-chat-subject');
    const textarea = replyForm.elements.body;
    const submit = replyForm.querySelector('button[type="submit"]');
    if (!selectedConversation) return;
    subject.textContent = `Suhbat · ${selectedConversation.name || selectedConversation.id.slice(0, 8)}`;
    textarea.disabled = false;
    submit.disabled = false;
    try {
      await loadMessages(selectedConversation);
      document.querySelector('#user-conversations-status').textContent = '';
    } catch (error) {
      chat.innerHTML = `<p class="chat-empty">${escapeHtml(error.message)}</p>`;
      textarea.disabled = true;
      submit.disabled = true;
    }
  }

  if (linkedId && linkedToken) {
    saveConversation(linkedId, linkedToken, 'Email orqali ochilgan suhbat');
    history.replaceState(null, '', `${location.pathname}${location.hash}`);
  }

  form?.addEventListener('submit', async event => {
    event.preventDefault();
    const status = document.querySelector('#public-feedback-status');
    status.textContent = 'Yuborilmoqda...';
    const payload = Object.fromEntries(new FormData(form));
    try {
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'Xabar yuborilmadi.');
      saveConversation(data.conversation.id, data.accessToken, payload.name);
      form.reset();
      status.textContent = data.accessEmailSent
        ? 'Xabar saqlandi. Suhbat havolasi emailga yuborildi.'
        : 'Xabar saqlandi. Javoblaringiz shu sahifadagi suhbatda ko‘rinadi.';
    } catch (error) {
      status.textContent = error.message || 'Serverga ulanib bo‘lmadi.';
    }
  });

  list?.addEventListener('click', event => {
    const button = event.target.closest('[data-conversation-id]');
    if (button) openConversation(button.dataset.conversationId);
  });

  replyForm?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!selectedConversation) return;
    const status = document.querySelector('#user-reply-status');
    status.textContent = 'Yuborilmoqda...';
    try {
      const response = await fetch(`/api/feedback/${encodeURIComponent(selectedConversation.id)}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Conversation-Token': selectedConversation.token },
        body: JSON.stringify({ body: replyForm.elements.body.value, name: selectedConversation.name })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || 'Javob yuborilmadi.');
      replyForm.reset();
      await loadMessages(selectedConversation);
      status.textContent = 'Javob suhbatga yuborildi.';
    } catch (error) {
      status.textContent = error.message || 'Serverga ulanib bo‘lmadi.';
    }
  });

  renderConversationList();
  if (linkedId && !linkedToken) openConversation(linkedId);
  window.setInterval(() => {
    if (selectedConversation && !document.hidden) {
      loadMessages(selectedConversation, true).catch(error => {
        document.querySelector('#user-conversations-status').textContent = error.message;
      });
    }
  }, 20000);
})();
