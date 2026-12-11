const express = require('express');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const db = require('../database/db');
const { authRequired, optionalAuth, roleRequired } = require('../middleware/auth');

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanHeader(value) {
  return String(value || '').replace(/[\r\n]+/g, ' ').trim();
}

function accessTokenHash(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function conversationToken(req) {
  return req.get('x-conversation-token') || '';
}

function emailTransport() {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}

async function sendEmail(options) {
  const transporter = emailTransport();
  if (!transporter) return { sent: false, error: 'SMTP sozlanmagan.' };
  try {
    await transporter.sendMail({
      from: `"REDOX Feedback" <${process.env.SMTP_USER}>`,
      ...options
    });
    return { sent: true };
  } catch (error) {
    console.error(`Feedback email delivery failed: ${error.message}`);
    return { sent: false, error: 'Email yuborilmadi, xabar suhbatda saqlandi.' };
  }
}

async function findConversation(id, token) {
  if (!id || !token || token.length > 200) return null;
  const result = await db.query(
    'SELECT id, status FROM feedback WHERE id = $1 AND access_token_hash = $2',
    [id, accessTokenHash(token)]
  );
  return result.rows[0] || null;
}

async function createFeedback(req, res, next) {
  try {
    const legacyRequest = Boolean(req.params.slug && !req.body.softwareSlug);
    const senderName = String(req.body.name || req.body.username || (legacyRequest ? 'Foydalanuvchi' : '')).trim();
    const senderEmail = String(req.body.email || '').trim().toLowerCase();
    const subject = cleanHeader(req.body.subject).slice(0, 160);
    const body = String(req.body.body || '').trim();
    const type = String(req.body.type || 'feedback').trim().slice(0, 30);
    const softwareSlug = String(req.body.softwareSlug || req.params.slug || '').trim();

    if (!senderName || senderName.length > 120 || (!legacyRequest && !emailPattern.test(senderEmail)) ||
        (senderEmail && (!emailPattern.test(senderEmail) || senderEmail.length > 255)) || !subject || !body || body.length > 10000) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Ism, to‘g‘ri email, mavzu va 10 000 belgidan oshmagan xabar kerak.' }
      });
    }

    let softwareId = null;
    let softwareName = null;
    if (softwareSlug) {
      const software = await db.query(
        'SELECT id, name FROM software WHERE slug = $1 AND status = $2',
        [softwareSlug, 'published']
      );
      if (!software.rows[0]) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Dastur topilmadi.' } });
      }
      softwareId = software.rows[0].id;
      softwareName = software.rows[0].name;
    }

    const token = crypto.randomBytes(32).toString('base64url');
    const result = await db.query(`
      WITH new_feedback AS (
        INSERT INTO feedback
          (user_id, software_id, type, subject, body, status, sender_name, sender_email, access_token_hash)
        VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7, $8)
        RETURNING id, created_at
      ), first_message AS (
        INSERT INTO feedback_messages (feedback_id, sender_role, sender_name, body)
        SELECT id, 'user', $6, $5 FROM new_feedback
      )
      SELECT id, created_at FROM new_feedback
    `, [req.auth?.sub || null, softwareId, type, subject, body, senderName, senderEmail || null, accessTokenHash(token)]);
    const conversation = result.rows[0];
    const appBaseUrl = String(process.env.APP_BASE_URL || 'http://localhost:3001').replace(/\/+$/, '');
    const conversationUrl = `${appBaseUrl}/feedback.html?conversation=${encodeURIComponent(conversation.id)}&token=${encodeURIComponent(token)}`;
    let notificationEmailSent = false;
    if (process.env.FEEDBACK_TO) {
      const emailResult = await sendEmail({
        to: process.env.FEEDBACK_TO,
        subject: `[REDOX feedback] ${subject}`,
        text: `Yangi xabar: ${senderName} <${senderEmail}>\nDastur: ${softwareName || 'Umumiy'}\n\n${body}`
      });
      notificationEmailSent = emailResult.sent;
    }
    const accessEmail = senderEmail ? await sendEmail({
      to: senderEmail,
      subject: `REDOX feedback suhbatiga kirish: ${subject}`,
      text: `Salom ${senderName},\n\nXabaringiz qabul qilindi. Suhbatni ko‘rish va javob yozish uchun quyidagi shaxsiy havoladan foydalaning:\n${conversationUrl}\n\nHavolani boshqalarga ulashmang.`
    }) : { sent: false };

    res.status(201).json({
      conversation: { id: conversation.id, createdAt: conversation.created_at },
      accessToken: token,
      notificationEmailSent,
      accessEmailSent: accessEmail.sent,
      saved: true,
      emailed: notificationEmailSent
    });
  } catch (error) {
    next(error);
  }
}

router.post('/', optionalAuth, createFeedback);
router.optionalAuth = optionalAuth;
router.createFeedback = createFeedback;

router.get('/:id/messages', async (req, res, next) => {
  try {
    const conversation = await findConversation(req.params.id, conversationToken(req));
    if (!conversation) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Suhbat topilmadi yoki kirish kaliti noto‘g‘ri.' } });
    }
    const result = await db.query(
      `SELECT id, sender_role, sender_name, body, created_at
       FROM feedback_messages WHERE feedback_id = $1 ORDER BY created_at, id`,
      [conversation.id]
    );
    res.json({ messages: result.rows });
  } catch (error) {
    next(error);
  }
});

router.post('/:id/messages', async (req, res, next) => {
  try {
    const conversation = await findConversation(req.params.id, conversationToken(req));
    if (!conversation) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Suhbat topilmadi yoki kirish kaliti noto‘g‘ri.' } });
    }
    if (conversation.status === 'closed') {
      return res.status(409).json({ error: { code: 'CONVERSATION_CLOSED', message: 'Suhbat yopilgan. Yangi murojaat yuboring.' } });
    }
    const body = String(req.body.body || '').trim();
    const senderName = String(req.body.name || 'Foydalanuvchi').trim().slice(0, 120);
    if (!body || body.length > 10000) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Xabar bo‘sh bo‘lmasin va 10 000 belgidan oshmasin.' } });
    }
    const result = await db.query(`
      WITH saved_message AS (
        INSERT INTO feedback_messages (feedback_id, sender_role, sender_name, body)
        VALUES ($1, 'user', $2, $3)
        RETURNING id, sender_role, sender_name, body, created_at
      ), updated_feedback AS (
        UPDATE feedback
        SET is_read = FALSE, status = CASE WHEN status = 'closed' THEN 'pending' ELSE status END
        WHERE id = $1
      )
      SELECT * FROM saved_message
    `, [conversation.id, senderName || 'Foydalanuvchi', body]);
    if (process.env.FEEDBACK_TO) {
      await sendEmail({
        to: process.env.FEEDBACK_TO,
        subject: '[REDOX feedback] Yangi javob',
        text: `${senderName} suhbatga yangi xabar yubordi:\n\n${body}`
      });
    }
    res.status(201).json({ message: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

router.get('/admin/conversations', authRequired, roleRequired('owner', 'admin'), async (req, res, next) => {
  try {
    const status = ['pending', 'replied', 'closed'].includes(String(req.query.status)) ? String(req.query.status) : null;
    const search = String(req.query.q || '').trim().slice(0, 120);
    const result = await db.query(`
      SELECT f.id, f.type, f.subject, f.body, f.status, f.is_read, f.sender_name, f.sender_email,
             f.created_at, s.name AS software_name,
             (SELECT COUNT(*)::int FROM feedback_messages m WHERE m.feedback_id = f.id) AS message_count,
             (SELECT MAX(m.created_at) FROM feedback_messages m WHERE m.feedback_id = f.id) AS last_message_at
      FROM feedback f
      LEFT JOIN software s ON s.id = f.software_id
      WHERE ($1::text IS NULL OR f.status = $1)
        AND ($2::text = '' OR f.subject ILIKE '%' || $2 || '%' OR f.sender_name ILIKE '%' || $2 || '%' OR f.sender_email ILIKE '%' || $2 || '%')
      ORDER BY f.is_read ASC, last_message_at DESC NULLS LAST
      LIMIT 500
    `, [status, search]);
    const unread = await db.query('SELECT COUNT(*)::int AS count FROM feedback WHERE is_read = FALSE AND status <> $1', ['closed']);
    res.json({ items: result.rows, unreadCount: unread.rows[0].count });
  } catch (error) {
    next(error);
  }
});

router.get('/admin/conversations/:id/messages', authRequired, roleRequired('owner', 'admin'), async (req, res, next) => {
  try {
    const found = await db.query('SELECT id FROM feedback WHERE id = $1', [req.params.id]);
    if (!found.rows[0]) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Feedback topilmadi.' } });
    }
    await db.query('UPDATE feedback SET is_read = TRUE WHERE id = $1', [found.rows[0].id]);
    const result = await db.query(
      `SELECT id, sender_role, sender_name, body, created_at
       FROM feedback_messages WHERE feedback_id = $1 ORDER BY created_at, id`,
      [found.rows[0].id]
    );
    res.json({ messages: result.rows });
  } catch (error) {
    next(error);
  }
});

router.post('/admin/conversations/:id/messages', authRequired, roleRequired('owner', 'admin'), async (req, res, next) => {
  try {
    const body = String(req.body.body || '').trim();
    if (!body || body.length > 10000) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Javob bo‘sh bo‘lmasin va 10 000 belgidan oshmasin.' } });
    }
    const conversationResult = await db.query(
      'SELECT id, subject, sender_email, sender_name FROM feedback WHERE id = $1',
      [req.params.id]
    );
    const conversation = conversationResult.rows[0];
    if (!conversation) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Feedback topilmadi.' } });
    }
    const result = await db.query(`
      WITH saved_message AS (
        INSERT INTO feedback_messages (feedback_id, sender_role, sender_name, body)
        VALUES ($1, 'admin', $2, $3)
        RETURNING id, sender_role, sender_name, body, created_at
      ), updated_feedback AS (
        UPDATE feedback SET status = 'replied', is_read = TRUE WHERE id = $1
      )
      SELECT * FROM saved_message
    `, [conversation.id, String(req.auth.username || 'Admin').slice(0, 120), body]);

    let emailResult = { sent: false, error: 'Email orqali yuborish tanlanmadi.' };
    if (req.body.sendEmail === true && conversation.sender_email) {
      emailResult = await sendEmail({
        to: conversation.sender_email,
        subject: `REDOX javobi: ${cleanHeader(conversation.subject)}`,
        text: `Salom ${conversation.sender_name || ''},\n\n${body}\n\nREDOX Support`
      });
    } else if (req.body.sendEmail === true) {
      emailResult = { sent: false, error: 'Foydalanuvchining email manzili mavjud emas.' };
    }
    res.status(201).json({ message: result.rows[0], emailSent: emailResult.sent, emailError: emailResult.error || null });
  } catch (error) {
    next(error);
  }
});

router.patch('/admin/conversations/:id', authRequired, roleRequired('owner', 'admin'), async (req, res, next) => {
  try {
    const updates = [];
    const values = [req.params.id];
    if (['pending', 'replied', 'closed'].includes(req.body.status)) {
      values.push(req.body.status);
      updates.push(`status = $${values.length}`);
    }
    if (typeof req.body.isRead === 'boolean') {
      values.push(req.body.isRead);
      updates.push(`is_read = $${values.length}`);
    }
    if (!updates.length) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Yangilash uchun status yoki isRead kerak.' } });
    }
    const result = await db.query(
      `UPDATE feedback SET ${updates.join(', ')} WHERE id = $1 RETURNING id, status, is_read`,
      values
    );
    if (!result.rows[0]) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Feedback topilmadi.' } });
    }
    res.json({ conversation: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

router.delete('/admin/conversations/:id', authRequired, roleRequired('owner', 'admin'), async (req, res, next) => {
  try {
    const result = await db.query('DELETE FROM feedback WHERE id = $1 RETURNING id', [req.params.id]);
    if (!result.rows[0]) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Feedback topilmadi.' } });
    }
    res.json({ deleted: true, id: result.rows[0].id });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
