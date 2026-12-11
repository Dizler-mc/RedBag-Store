# REDOX Software Store

## Run locally

1. Copy `.env.example` to `.env` and set `DATABASE_URL`, `JWT_SECRET`, and `OWNER_SETUP_TOKEN`.
2. Install dependencies with `npm install`.
3. Apply the idempotent PostgreSQL schema migration with `npm run db:init`.
4. Start the web app with `npm start`, then open `http://localhost:3001`.
5. Open `/admin/dashboard.html` and sign in with an existing admin or owner account.

The schema initializer also runs when the server starts with `DATABASE_URL` set.

## Feedback email (optional)

Set these server-side environment variables to enable feedback notifications, conversation links, and email replies:

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-mailbox@example.com
SMTP_PASS=your-mail-provider-app-password
FEEDBACK_TO=support@example.com
APP_BASE_URL=https://store.example.com
```

SMTP credentials are only used by the server. Feedback conversations remain available in the website when SMTP is not configured. Guest access links use a random capability token; only its SHA-256 hash is stored in PostgreSQL.

## Analytics data

Software views are recorded when a published software detail API is opened. Successful downloads are recorded in the existing `downloads` table. Analytics uses these PostgreSQL event records and published reviews; it does not estimate missing historical page-view data. View reporting begins after the schema migration creates `software_views`.

## Checks

Run `npm test` for JavaScript syntax checks and the feedback API authorization/conversation tests.
