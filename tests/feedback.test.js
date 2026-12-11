const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'feedback-tests-use-a-temporary-secret';
delete process.env.SMTP_HOST;
delete process.env.SMTP_USER;
delete process.env.SMTP_PASS;
delete process.env.FEEDBACK_TO;

const db = require('../database/db');
const feedbackRouter = require('../routes/feedback');
const softwareRouter = require('../routes/software');

test('feedback conversations require scoped tokens and admin roles', async () => {
  const originalQuery = db.query;
  const requests = [];
  const conversationId = 'c0a80123-4567-489a-8abc-123456789abc';
  const storedMessages = [
    { id: 'm1', sender_role: 'user', sender_name: 'Test User', body: 'Initial message', created_at: new Date().toISOString() }
  ];
  let validAccessTokenHash;

  db.query = async (text, params = []) => {
    requests.push({ text, params });
    if (text.includes('WITH new_feedback')) {
      validAccessTokenHash = params[7];
      return { rows: [{ id: conversationId, created_at: new Date().toISOString() }] };
    }
    if (text.includes('SELECT id, status FROM feedback WHERE id = $1 AND access_token_hash = $2')) {
      return params[1] === validAccessTokenHash
        ? { rows: [{ id: conversationId, status: 'pending' }] }
        : { rows: [] };
    }
    if (text.includes('SELECT id, sender_role, sender_name, body, created_at')) {
      return { rows: storedMessages };
    }
    if (text.includes('INSERT INTO feedback_messages (feedback_id, sender_role, sender_name, body)')) {
      const message = {
        id: `m${storedMessages.length + 1}`,
        sender_role: text.includes("'admin'") ? 'admin' : 'user',
        sender_name: params[1],
        body: params[2],
        created_at: new Date().toISOString()
      };
      storedMessages.push(message);
      return { rows: [message] };
    }
    if (text.includes('SELECT f.id, f.type, f.subject')) {
      return { rows: [{ id: conversationId, subject: 'Test subject', status: 'pending', is_read: false, message_count: storedMessages.length }] };
    }
    if (text.includes('SELECT COUNT(*)::int AS count FROM feedback')) return { rows: [{ count: 1 }] };
    if (text.includes('SELECT id FROM feedback WHERE id = $1')) return { rows: [{ id: conversationId }] };
    if (text.includes('UPDATE feedback SET is_read = TRUE')) return { rows: [] };
    if (text.includes('SELECT id, subject, sender_email, sender_name FROM feedback')) {
      return { rows: [{ id: conversationId, subject: 'Test subject', sender_email: 'user@example.test', sender_name: 'Test User' }] };
    }
    if (text.includes('UPDATE feedback SET status =')) return { rows: [{ id: conversationId, status: 'replied', is_read: true }] };
    if (text.includes('DELETE FROM feedback')) return { rows: [{ id: conversationId }] };
    throw new Error(`Unexpected database query in test: ${text.slice(0, 100)}`);
  };

  const app = express();
  app.use(express.json());
  app.use('/api/feedback', feedbackRouter);
  app.use('/api/software', softwareRouter);
  const server = app.listen(0);

  try {
    await new Promise(resolve => server.once('listening', resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const userToken = jwt.sign({ sub: 'user-id', role: 'user', username: 'ordinary-user' }, process.env.JWT_SECRET);
    const adminToken = jwt.sign({ sub: 'admin-id', role: 'owner', username: 'test-owner' }, process.env.JWT_SECRET);
    const call = (path, options = {}) => fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        ...(options.conversationToken ? { 'X-Conversation-Token': options.conversationToken } : {}),
        ...options.headers
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });

    const invalid = await call('/api/feedback', {
      method: 'POST',
      body: { name: '', email: 'bad', subject: '', body: '' }
    });
    assert.equal(invalid.status, 400);
    assert.equal(requests.length, 0, 'invalid feedback must not touch the database');

    const createdResponse = await call('/api/feedback', {
      method: 'POST',
      body: { name: 'Test User', email: 'user@example.test', subject: 'Test subject', body: 'Initial message' }
    });
    assert.equal(createdResponse.status, 201);
    const created = await createdResponse.json();
    assert.equal(created.conversation.id, conversationId);
    assert.equal(created.accessEmailSent, false);
    assert.equal(
      validAccessTokenHash,
      crypto.createHash('sha256').update(created.accessToken).digest('hex'),
      'database should store only the hash of the user access token'
    );

    const deniedConversation = await call(`/api/feedback/${conversationId}/messages`, {
      conversationToken: 'invalid-token'
    });
    assert.equal(deniedConversation.status, 404);
    const ownConversation = await call(`/api/feedback/${conversationId}/messages`, {
      conversationToken: created.accessToken
    });
    assert.equal(ownConversation.status, 200);
    assert.equal((await ownConversation.json()).messages[0].body, 'Initial message');

    const publicReply = await call(`/api/feedback/${conversationId}/messages`, {
      method: 'POST',
      conversationToken: created.accessToken,
      body: { name: 'Test User', body: 'More details' }
    });
    assert.equal(publicReply.status, 201);

    const unauthorizedAdmin = await call('/api/feedback/admin/conversations');
    assert.equal(unauthorizedAdmin.status, 401);
    const nonAdmin = await call('/api/feedback/admin/conversations', { token: userToken });
    assert.equal(nonAdmin.status, 403);
    const adminList = await call('/api/feedback/admin/conversations', { token: adminToken });
    assert.equal(adminList.status, 200);
    assert.equal((await adminList.json()).unreadCount, 1);

    const adminReply = await call(`/api/feedback/admin/conversations/${conversationId}/messages`, {
      method: 'POST',
      token: adminToken,
      body: { body: 'Thanks for your feedback.', sendEmail: false }
    });
    assert.equal(adminReply.status, 201);
    assert.equal((await adminReply.json()).emailSent, false);

    const invalidPeriod = await call('/api/software/admin/analytics?period=year', { token: adminToken });
    assert.equal(invalidPeriod.status, 400);

    const deleted = await call(`/api/feedback/admin/conversations/${conversationId}`, {
      method: 'DELETE',
      token: adminToken
    });
    assert.equal(deleted.status, 200);
  } finally {
    db.query = originalQuery;
    await new Promise(resolve => server.close(resolve));
  }
});
