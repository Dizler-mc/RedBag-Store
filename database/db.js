const { Pool } = require('pg');

const connectionString = process.env.DATABASE_URL;
const pool = connectionString
  ? new Pool({
      connectionString,
      ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined
    })
  : null;

async function query(text, params = []) {
  if (!pool) {
    throw Object.assign(new Error('PostgreSQL DATABASE_URL sozlanmagan.'), { code: 'DB_NOT_CONFIGURED' });
  }
  return pool.query(text, params);
}

async function testConnection() {
  if (!pool) return false;
  await pool.query('SELECT 1');
  return true;
}

async function initialize() {
  if (!pool) return false;

  await pool.query(`
    CREATE EXTENSION IF NOT EXISTS pgcrypto;

    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      username VARCHAR(40) UNIQUE NOT NULL,
      email VARCHAR(255) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'user',
      avatar_path TEXT,
      bio TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS developer_profiles (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      display_name VARCHAR(120) NOT NULL,
      website TEXT,
      status VARCHAR(20) NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS categories (
      id SMALLSERIAL PRIMARY KEY,
      name VARCHAR(80) UNIQUE NOT NULL,
      slug VARCHAR(80) UNIQUE NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS software (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      developer_id UUID REFERENCES developer_profiles(id) ON DELETE SET NULL,
      category_id SMALLINT REFERENCES categories(id),
      name VARCHAR(160) NOT NULL,
      slug VARCHAR(180) UNIQUE NOT NULL,
      short_description VARCHAR(300),
      description TEXT,
      icon_path TEXT,
      supported_os TEXT[] NOT NULL DEFAULT '{}',
      status VARCHAR(20) NOT NULL DEFAULT 'draft',
      featured BOOLEAN NOT NULL DEFAULT FALSE,
      download_count BIGINT NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS software_versions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      software_id UUID NOT NULL REFERENCES software(id) ON DELETE CASCADE,
      version VARCHAR(60) NOT NULL,
      file_path TEXT NOT NULL,
      original_filename TEXT NOT NULL,
      mime_type VARCHAR(120),
      file_size BIGINT NOT NULL,
      sha256 CHAR(64),
      release_notes TEXT,
      installation_instructions TEXT,
      status VARCHAR(20) NOT NULL DEFAULT 'pending',
      published_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS software_screenshots (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      software_id UUID NOT NULL REFERENCES software(id) ON DELETE CASCADE,
      file_path TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS downloads (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      software_id UUID NOT NULL REFERENCES software(id) ON DELETE CASCADE,
      version_id UUID REFERENCES software_versions(id) ON DELETE SET NULL,
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      ip_hash VARCHAR(64),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      software_id UUID NOT NULL REFERENCES software(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, software_id)
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      software_id UUID NOT NULL REFERENCES software(id) ON DELETE CASCADE,
      rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
      title VARCHAR(160),
      body TEXT,
      status VARCHAR(20) NOT NULL DEFAULT 'published',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (user_id, software_id)
    );

    CREATE TABLE IF NOT EXISTS comments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      software_id UUID NOT NULL REFERENCES software(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'published',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID REFERENCES users(id) ON DELETE SET NULL,
      software_id UUID REFERENCES software(id) ON DELETE SET NULL,
      type VARCHAR(30) NOT NULL,
      subject VARCHAR(160) NOT NULL,
      body TEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'open',
      sender_name VARCHAR(120),
      sender_email VARCHAR(255),
      access_token_hash CHAR(64),
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE feedback ADD COLUMN IF NOT EXISTS sender_name VARCHAR(120);
    ALTER TABLE feedback ADD COLUMN IF NOT EXISTS sender_email VARCHAR(255);
    ALTER TABLE feedback ADD COLUMN IF NOT EXISTS access_token_hash CHAR(64);
    ALTER TABLE feedback ADD COLUMN IF NOT EXISTS is_read BOOLEAN NOT NULL DEFAULT FALSE;
    UPDATE feedback SET status = 'pending' WHERE status = 'open';

    CREATE TABLE IF NOT EXISTS feedback_messages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      feedback_id UUID NOT NULL REFERENCES feedback(id) ON DELETE CASCADE,
      sender_role VARCHAR(10) NOT NULL CHECK (sender_role IN ('user', 'admin')),
      sender_name VARCHAR(120) NOT NULL,
      body TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    INSERT INTO feedback_messages (feedback_id, sender_role, sender_name, body, created_at)
    SELECT f.id, 'user', COALESCE(f.sender_name, 'Foydalanuvchi'), f.body, f.created_at
    FROM feedback f
    WHERE NOT EXISTS (
      SELECT 1 FROM feedback_messages fm WHERE fm.feedback_id = f.id
    );

    CREATE TABLE IF NOT EXISTS software_views (
      id BIGSERIAL PRIMARY KEY,
      software_id UUID NOT NULL REFERENCES software(id) ON DELETE CASCADE,
      viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS reports (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      reporter_id UUID REFERENCES users(id) ON DELETE SET NULL,
      target_type VARCHAR(30) NOT NULL,
      target_id UUID,
      reason TEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'open',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE reviews ALTER COLUMN user_id DROP NOT NULL;

    CREATE TABLE IF NOT EXISTS notifications (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title VARCHAR(160) NOT NULL,
      body TEXT,
      read_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS payments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      developer_id UUID NOT NULL REFERENCES developer_profiles(id) ON DELETE CASCADE,
      amount NUMERIC(12,2),
      currency VARCHAR(10) NOT NULL DEFAULT 'UZS',
      provider VARCHAR(40) NOT NULL DEFAULT 'manual',
      reference VARCHAR(160),
      status VARCHAR(20) NOT NULL DEFAULT 'pending',
      verified_by UUID REFERENCES users(id),
      verified_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS developer_submissions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      developer_id UUID NOT NULL REFERENCES developer_profiles(id) ON DELETE CASCADE,
      software_id UUID REFERENCES software(id) ON DELETE SET NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'pending',
      feedback TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      reviewed_at TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS admin_activity_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
      action VARCHAR(100) NOT NULL,
      entity_type VARCHAR(50),
      entity_id UUID,
      metadata JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key VARCHAR(100) PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS schema_migrations (
      name VARCHAR(120) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE name = 'seed-default-categories') THEN
        IF NOT EXISTS (SELECT 1 FROM categories) THEN
          INSERT INTO categories (name, slug) VALUES
            ('System Tools','system-tools'),
            ('Productivity','productivity'),
            ('Multimedia','multimedia'),
            ('Security','security'),
            ('Development','development'),
            ('Internet','internet'),
            ('Utilities','utilities'),
            ('Other','other')
          ON CONFLICT (slug) DO NOTHING;
        END IF;
        INSERT INTO schema_migrations (name) VALUES ('seed-default-categories');
      END IF;
    END $$;

    CREATE INDEX IF NOT EXISTS idx_software_status ON software(status);
    CREATE INDEX IF NOT EXISTS idx_software_category ON software(category_id);
    CREATE INDEX IF NOT EXISTS idx_software_downloads ON software(download_count DESC);
    CREATE INDEX IF NOT EXISTS idx_versions_software ON software_versions(software_id);
    CREATE INDEX IF NOT EXISTS idx_downloads_software ON downloads(software_id);
    CREATE INDEX IF NOT EXISTS idx_software_views_software_time ON software_views(software_id, viewed_at);
    CREATE INDEX IF NOT EXISTS idx_software_views_time ON software_views(viewed_at);
    CREATE INDEX IF NOT EXISTS idx_feedback_created ON feedback(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_feedback_messages_conversation ON feedback_messages(feedback_id, created_at);
    CREATE INDEX IF NOT EXISTS idx_reviews_published_software ON reviews(software_id, rating) WHERE status = 'published';
    CREATE INDEX IF NOT EXISTS idx_downloads_created ON downloads(created_at);
  `);

  return true;
}

module.exports = { pool, query, testConnection, initialize };