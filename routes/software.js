const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');
const db = require('../database/db');
const { authRequired, roleRequired } = require('../middleware/auth');
const feedbackApi = require('./feedback');

const router = express.Router();
const softwareDir = path.join(__dirname, '..', 'uploads', 'software');
const screenshotDir = path.join(__dirname, '..', 'uploads', 'screenshots');
fs.mkdirSync(softwareDir, { recursive: true });
fs.mkdirSync(screenshotDir, { recursive: true });

const packageExtensions = new Set(['.exe', '.msi', '.zip', '.7z', '.apk', '.dmg', '.deb', '.rpm', '.tar.gz']);
const imageMimeTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);
const categorySlug = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
const upload = multer({
  storage: multer.diskStorage({
    destination(req, file, cb) {
      cb(null, file.fieldname === 'package' ? softwareDir : screenshotDir);
    },
    filename(req, file, cb) {
      const safeBase = path.extname(file.originalname).toLowerCase();
      cb(null, `${crypto.randomUUID()}${safeBase}`);
    }
  }),
  limits: { fileSize: 500 * 1024 * 1024, files: 11 },
  fileFilter(req, file, cb) {
    if (file.fieldname === 'package') {
      const name = file.originalname.toLowerCase();
      const supported = [...packageExtensions].some(ext => name.endsWith(ext));
      return supported ? cb(null, true) : cb(new Error('Dastur paket formati qo‘llab-quvvatlanmaydi.'));
    }
    if (file.fieldname === 'screenshots' || file.fieldname === 'icon') {
      return imageMimeTypes.has(file.mimetype) ? cb(null, true) : cb(new Error('Faqat PNG, JPG yoki WebP fayllar qabul qilinadi.'));
    }
    cb(new Error('Noma’lum fayl maydoni.'));
  }
});

router.get('/', async (req, res, next) => {
  try {
    const category = req.query.category ? String(req.query.category) : null;
    const search = req.query.q ? `%${String(req.query.q).trim()}%` : null;
    const sortOrders = {
      featured: 's.featured DESC, s.download_count DESC, s.updated_at DESC',
      latest: 's.updated_at DESC',
      popular: 's.download_count DESC, s.updated_at DESC'
    };
    const orderBy = sortOrders[String(req.query.sort)] || sortOrders.featured;
    const result = await db.query(`
      SELECT s.id, s.name, s.slug, s.short_description, s.status, s.featured,
             s.download_count, s.icon_path, s.updated_at, c.name AS category,
             dp.display_name AS developer, COALESCE(r.average_rating, 0)::float AS average_rating,
             COALESCE(r.review_count, 0)::int AS review_count,
             (SELECT COUNT(*)::bigint FROM software_views v WHERE v.software_id = s.id) AS view_count
      FROM software s
      LEFT JOIN categories c ON c.id = s.category_id
      LEFT JOIN developer_profiles dp ON dp.id = s.developer_id
      LEFT JOIN LATERAL (
        SELECT AVG(rating) AS average_rating, COUNT(*) AS review_count
        FROM reviews WHERE software_id = s.id AND status = 'published'
      ) r ON TRUE
      WHERE s.status = 'published'
        AND ($1::text IS NULL OR c.slug = $1 OR c.name = $1)
        AND ($2::text IS NULL OR s.name ILIKE $2 OR s.short_description ILIKE $2)
      ORDER BY ${orderBy}
      LIMIT 100
    `, [category, search]);
    res.json({ items: result.rows, total: result.rowCount });
  } catch (error) {
    if (error.code === 'DB_NOT_CONFIGURED') return res.json({ items: [], total: 0, warning: error.message });
    next(error);
  }
});

router.get('/categories', async (req, res, next) => {
  try {
    const result = await db.query(`
      SELECT c.id, c.name, c.slug, COUNT(s.id)::int AS software_count
      FROM categories c
      LEFT JOIN software s ON s.category_id = c.id
      GROUP BY c.id
      ORDER BY c.name
    `);
    res.json({ items: result.rows });
  } catch (error) {
    if (error.code === 'DB_NOT_CONFIGURED') return res.json({ items: [], warning: error.message });
    next(error);
  }
});

router.post('/categories', authRequired, roleRequired('owner', 'admin'), async (req, res, next) => {
  const name = String(req.body?.name || '').trim();
  if (!name || name.length > 80) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Kategoriya nomi 1–80 ta belgidan iborat bo‘lishi kerak.' } });
  }
  const slug = categorySlug(name);
  if (!slug) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Kategoriya nomida lotin harflari yoki raqam bo‘lishi kerak.' } });
  }

  try {
    const result = await db.query(
      'INSERT INTO categories (name, slug) VALUES ($1, $2) RETURNING id, name, slug',
      [name, slug]
    );
    res.status(201).json({ category: { ...result.rows[0], software_count: 0 } });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: { code: 'CATEGORY_EXISTS', message: 'Bu nomdagi kategoriya allaqachon mavjud.' } });
    }
    next(error);
  }
});

router.delete('/categories/:id', authRequired, roleRequired('owner', 'admin'), async (req, res, next) => {
  if (!/^[1-9]\d*$/.test(req.params.id)) {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Kategoriya ID raqami noto‘g‘ri.' } });
  }

  try {
    const removed = await db.query(`
      DELETE FROM categories c
      WHERE c.id = $1 AND NOT EXISTS (
        SELECT 1 FROM software s WHERE s.category_id = c.id
      )
      RETURNING c.id
    `, [req.params.id]);
    if (removed.rowCount) return res.json({ deleted: true, id: removed.rows[0].id });

    const existing = await db.query(`
      SELECT c.id, EXISTS (
        SELECT 1 FROM software s WHERE s.category_id = c.id
      ) AS has_software
      FROM categories c
      WHERE c.id = $1
    `, [req.params.id]);
    if (!existing.rowCount) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Kategoriya topilmadi.' } });
    }
    if (existing.rows[0].has_software) {
      return res.status(409).json({ error: { code: 'CATEGORY_IN_USE', message: 'Bu kategoriyada dasturlar bor. Avval ularni boshqa kategoriyaga o‘tkazing.' } });
    }
    return res.status(409).json({ error: { code: 'CATEGORY_IN_USE', message: 'Kategoriya hozir ishlatilmoqda. Qayta urinib ko‘ring.' } });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({ error: { code: 'CATEGORY_IN_USE', message: 'Bu kategoriyada dasturlar bor. Avval ularni boshqa kategoriyaga o‘tkazing.' } });
    }
    next(error);
  }
});

router.get('/admin/analytics', authRequired, roleRequired('owner', 'admin'), async (req, res, next) => {
  try {
    const period = String(req.query.period || 'week');
    const ranges = {
      day: { unit: 'hour', step: '1 hour', offset: '23 hours' },
      week: { unit: 'day', step: '1 day', offset: '6 days' },
      month: { unit: 'day', step: '1 day', offset: '29 days' }
    };
    const range = ranges[period];
    if (!range) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Davr day, week yoki month bo‘lishi kerak.' } });
    }

    const [softwareResult, timelineResult, totalsResult] = await Promise.all([
      db.query(`
        SELECT s.id, s.name, s.slug, s.status,
               COUNT(DISTINCT v.id)::bigint AS views,
               COUNT(DISTINCT d.id)::bigint AS downloads,
               COALESCE(AVG(r.rating), 0)::numeric(4,2) AS average_rating,
               COUNT(DISTINCT r.id)::int AS review_count
        FROM software s
        LEFT JOIN software_views v ON v.software_id = s.id
        LEFT JOIN downloads d ON d.software_id = s.id
        LEFT JOIN reviews r ON r.software_id = s.id AND r.status = 'published'
        GROUP BY s.id
        ORDER BY COUNT(DISTINCT d.id) DESC, COUNT(DISTINCT v.id) DESC, s.name
      `),
      db.query(`
        WITH buckets AS (
          SELECT generate_series(
            date_trunc('${range.unit}', NOW()) - INTERVAL '${range.offset}',
            date_trunc('${range.unit}', NOW()),
            INTERVAL '${range.step}'
          ) AS bucket
        ), view_counts AS (
          SELECT date_trunc('${range.unit}', viewed_at) AS bucket, COUNT(*)::bigint AS total
          FROM software_views
          WHERE viewed_at >= date_trunc('${range.unit}', NOW()) - INTERVAL '${range.offset}'
          GROUP BY 1
        ), download_counts AS (
          SELECT date_trunc('${range.unit}', created_at) AS bucket, COUNT(*)::bigint AS total
          FROM downloads
          WHERE created_at >= date_trunc('${range.unit}', NOW()) - INTERVAL '${range.offset}'
          GROUP BY 1
        )
        SELECT buckets.bucket, COALESCE(view_counts.total, 0)::bigint AS views,
               COALESCE(download_counts.total, 0)::bigint AS downloads
        FROM buckets
        LEFT JOIN view_counts USING (bucket)
        LEFT JOIN download_counts USING (bucket)
        ORDER BY buckets.bucket
      `),
      db.query(`
        SELECT
          (SELECT COUNT(*)::int FROM software) AS software_count,
          (SELECT COUNT(*)::bigint FROM software_views) AS total_views,
          (SELECT COUNT(*)::bigint FROM downloads) AS total_downloads,
          (SELECT COUNT(*)::bigint FROM software_views
           WHERE viewed_at >= date_trunc('${range.unit}', NOW()) - INTERVAL '${range.offset}') AS period_views,
          (SELECT COUNT(*)::bigint FROM downloads
           WHERE created_at >= date_trunc('${range.unit}', NOW()) - INTERVAL '${range.offset}') AS period_downloads,
          (SELECT COUNT(*)::int FROM users) AS user_count,
          (SELECT COUNT(*)::int FROM developer_submissions WHERE status = 'pending') AS pending_submission_count
      `)
    ]);

    const software = softwareResult.rows;
    res.json({
      period,
      totals: totalsResult.rows[0],
      timeline: timelineResult.rows,
      software,
      mostDownloaded: [...software].sort((a, b) => Number(b.downloads) - Number(a.downloads)).slice(0, 5),
      mostViewed: [...software].sort((a, b) => Number(b.views) - Number(a.views)).slice(0, 5),
      highestRated: software.filter(item => Number(item.review_count) > 0)
        .sort((a, b) => Number(b.average_rating) - Number(a.average_rating) || Number(b.review_count) - Number(a.review_count))
        .slice(0, 5)
    });
  } catch (error) {
    next(error);
  }
});

router.get('/admin/all', authRequired, roleRequired('owner', 'admin'), async (req, res, next) => {
  try {
    const result = await db.query(`
      SELECT s.id, s.name, s.slug, s.status, s.featured, s.download_count,
             s.icon_path, s.updated_at, s.created_at, c.name AS category
      FROM software s
      LEFT JOIN categories c ON c.id = s.category_id
      ORDER BY s.updated_at DESC
      LIMIT 500
    `);
    res.json({ items: result.rows, total: result.rowCount });
  } catch (error) {
    if (error.code === 'DB_NOT_CONFIGURED') return res.json({ items: [], total: 0, warning: error.message });
    next(error);
  }
});

router.get('/admin/feedback', authRequired, roleRequired('owner', 'admin'), async (req, res, next) => {
  try {
    const result = await db.query(`
      SELECT f.id, f.type, f.subject, f.body, f.status, f.created_at,
             s.name AS software_name
      FROM feedback f
      LEFT JOIN software s ON s.id = f.software_id
      ORDER BY f.created_at DESC
      LIMIT 500
    `);
    res.json({ items: result.rows, total: result.rowCount });
  } catch (error) {
    if (error.code === 'DB_NOT_CONFIGURED') return res.json({ items: [], total: 0, warning: error.message });
    next(error);
  }
});

router.post('/:slug/review', async (req, res, next) => {
  try {
    const rating = Number(req.body.rating);
    const title = String(req.body.title || '').trim();
    const body = String(req.body.body || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Reyting 1–5 yulduzcha bo‘lishi kerak.' } });
    }
    const softwareResult = await db.query('SELECT id FROM software WHERE slug = $1 AND status = $2', [req.params.slug, 'published']);
    const software = softwareResult.rows[0];
    if (!software) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Dastur topilmadi.' } });
    await db.query(`
      INSERT INTO reviews (user_id, software_id, rating, title, body, status)
      VALUES (NULL, $1, $2, $3, $4, 'published')
    `, [software.id, rating, title || null, body || null]);
    res.status(201).json({ saved: true });
  } catch (error) {
    next(error);
  }
});

router.post('/:slug/feedback', feedbackApi.optionalAuth, feedbackApi.createFeedback);

router.delete('/:id', authRequired, roleRequired('owner', 'admin'), async (req, res, next) => {
  try {
    const softwareResult = await db.query(`
      SELECT s.id, s.icon_path,
             COALESCE(
               ARRAY(
                 SELECT v.file_path FROM software_versions v WHERE v.software_id = s.id
               ),
               ARRAY[]::text[]
             ) AS version_files,
             COALESCE(
               ARRAY(
                 SELECT ss.file_path FROM software_screenshots ss WHERE ss.software_id = s.id
               ),
               ARRAY[]::text[]
             ) AS screenshot_files
      FROM software s
      WHERE s.id = $1
    `, [req.params.id]);
    const software = softwareResult.rows[0];
    if (!software) {
      return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Dastur topilmadi.' } });
    }

    await db.query('DELETE FROM software WHERE id = $1', [software.id]);

    const uploadRoot = path.resolve(__dirname, '..', 'uploads');
    const filePaths = [
      software.icon_path,
      ...software.version_files,
      ...software.screenshot_files
    ].filter(Boolean);
    for (const filePath of new Set(filePaths)) {
      const absolutePath = path.resolve(__dirname, '..', filePath.replace(/^\/uploads\//, 'uploads/'));
      if (absolutePath.startsWith(uploadRoot) && fs.existsSync(absolutePath)) {
        fs.unlinkSync(absolutePath);
      }
    }

    res.json({ deleted: true, id: software.id });
  } catch (error) {
    next(error);
  }
});

router.get('/:slug', async (req, res, next) => {
  try {
    const software = await db.query(`
      SELECT s.*, c.name AS category, c.slug AS category_slug, dp.display_name AS developer_name,
             COALESCE(AVG(r.rating), 0)::float AS average_rating,
             COUNT(DISTINCT r.id)::int AS review_count
      FROM software s
      LEFT JOIN categories c ON c.id = s.category_id
      LEFT JOIN developer_profiles dp ON dp.id = s.developer_id
      LEFT JOIN reviews r ON r.software_id = s.id AND r.status = 'published'
      WHERE s.slug = $1 AND s.status = 'published'
      GROUP BY s.id, c.name, c.slug, dp.display_name
    `, [req.params.slug]);
    if (!software.rows[0]) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Dastur topilmadi.' } });
    const item = software.rows[0];
    await db.query('INSERT INTO software_views (software_id) VALUES ($1)', [item.id]);
    const [versions, screenshots, reviews] = await Promise.all([
      db.query(`SELECT id, version, file_size, sha256, release_notes, installation_instructions, published_at
                FROM software_versions WHERE software_id = $1 AND status = 'published' ORDER BY published_at DESC`, [item.id]),
      db.query('SELECT id, file_path, sort_order FROM software_screenshots WHERE software_id = $1 ORDER BY sort_order, created_at', [item.id]),
      db.query(`SELECT r.rating, r.title, r.body, r.created_at, u.username
                FROM reviews r LEFT JOIN users u ON u.id = r.user_id
                WHERE r.software_id = $1 AND r.status = 'published' ORDER BY r.created_at DESC LIMIT 50`, [item.id])
    ]);
    res.json({ software: item, versions: versions.rows, screenshots: screenshots.rows, reviews: reviews.rows });
  } catch (error) {
    next(error);
  }
});

router.post('/', authRequired, roleRequired('owner', 'admin'), upload.fields([
  { name: 'icon', maxCount: 1 },
  { name: 'screenshots', maxCount: 10 },
  { name: 'package', maxCount: 1 }
]), async (req, res, next) => {
  try {
    const { name, shortDescription, description, category, version, supportedOS, releaseNotes, installationInstructions, publish } = req.body;
    if (!name || !category || !req.files?.package?.[0]) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Nomi, kategoriya va paket fayli kerak.' } });
    }
    const slug = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + crypto.randomBytes(3).toString('hex');
    const packageFile = req.files.package[0];
    const iconFile = req.files.icon?.[0];
    const checksum = await new Promise((resolve, reject) => {
      const hash = crypto.createHash('sha256');
      const stream = fs.createReadStream(packageFile.path);
      stream.on('error', reject);
      stream.on('data', chunk => hash.update(chunk));
      stream.on('end', () => resolve(hash.digest('hex')));
    });

    const categoryResult = await db.query(
      'SELECT id FROM categories WHERE slug = $1 OR name ILIKE $1 LIMIT 1',
      [category]
    );
    const softwareResult = await db.query(`
      INSERT INTO software (category_id, name, slug, short_description, description, icon_path, supported_os, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `, [
      categoryResult.rows[0]?.id || null,
      name.trim(),
      slug,
      shortDescription || null,
      description || null,
      iconFile ? `/uploads/screenshots/${iconFile.filename}` : null,
      supportedOS ? String(supportedOS).split(',').map(item => item.trim()).filter(Boolean) : [],
      publish === 'true' ? 'published' : 'draft'
    ]);
    const software = softwareResult.rows[0];
    await db.query(`
      INSERT INTO software_versions
      (software_id, version, file_path, original_filename, mime_type, file_size, sha256, release_notes, installation_instructions, status, published_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `, [
      software.id, version || '1.0.0', `/uploads/software/${packageFile.filename}`, packageFile.originalname,
      packageFile.mimetype, packageFile.size, checksum, releaseNotes || null, installationInstructions || null,
      publish === 'true' ? 'published' : 'pending', publish === 'true' ? new Date() : null
    ]);

    if (req.files.screenshots) {
      for (let index = 0; index < req.files.screenshots.length; index++) {
        await db.query(
          'INSERT INTO software_screenshots (software_id, file_path, sort_order) VALUES ($1, $2, $3)',
          [software.id, `/uploads/screenshots/${req.files.screenshots[index].filename}`, index]
        );
      }
    }
    res.status(201).json({ software });
  } catch (error) {
    next(error);
  }
});

router.get('/:slug/download', async (req, res, next) => {
  try {
    const result = await db.query(`
      SELECT s.id, s.download_count, v.id AS version_id, v.file_path, v.original_filename, v.status AS version_status
      FROM software s
      JOIN software_versions v ON v.software_id = s.id
      WHERE s.slug = $1 AND s.status = 'published' AND v.status = 'published'
      ORDER BY v.published_at DESC LIMIT 1
    `, [req.params.slug]);
    const item = result.rows[0];
    if (!item) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Ko‘chirish uchun fayl mavjud emas.' } });
    const absolutePath = path.resolve(__dirname, '..', item.file_path.replace(/^\/uploads\//, 'uploads/'));
    if (!absolutePath.startsWith(path.resolve(softwareDir)) || !fs.existsSync(absolutePath)) {
      return res.status(404).json({ error: { code: 'FILE_NOT_FOUND', message: 'Paket fayli serverda topilmadi.' } });
    }
    await db.query(`
      WITH counted AS (
        UPDATE software SET download_count = download_count + 1 WHERE id = $1 RETURNING id
      )
      INSERT INTO downloads (software_id, version_id)
      SELECT id, $2 FROM counted
    `, [item.id, item.version_id]);
    res.download(absolutePath, item.original_filename);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
