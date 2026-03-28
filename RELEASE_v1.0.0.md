# fb2x v1.0.0 — First public release

**fb2x** is an open-source, self-hosted bot that automatically cross-posts new Facebook Page posts to X/Twitter.

You bring your own Meta and X API credentials. Nothing leaves your server.

## Key capabilities

- **Real-time cross-posting** — Triggered by Facebook webhooks, not polling
- **Smart text adaptation** — Truncates at sentence/word boundaries; counts emojis as 2 characters per X rules
- **Image support** — Downloads from Facebook and uploads to X (graceful fallback to text-only)
- **Deduplication** — SQLite UNIQUE constraint prevents duplicate tweets, even under concurrent webhooks
- **Retry mechanism** — Failed posts retryable via admin endpoint (max 3 attempts)
- **Admin API** — Manual processing and bulk retry, protected by API key
- **Health check** — `/health` endpoint with database status and uptime

## Stack

- **Runtime:** Node.js 18+
- **Language:** TypeScript (strict mode)
- **Framework:** Fastify
- **Database:** SQLite (better-sqlite3, WAL mode)
- **Logger:** Pino with secret redaction
- **APIs:** Facebook Graph API v21.0, X/Twitter API v2

## Production-readiness highlights

- HMAC-SHA256 webhook signature validation with constant-time comparison
- Security headers (HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy)
- Admin endpoints blocked in production if `ADMIN_API_KEY` is not set
- Graceful shutdown with 10-second timeout
- Automatic retries for Facebook API transient failures (timeout, 429, 5xx)
- X/Twitter rate limit detection with structured logging
- Docker multi-stage build, non-root user, built-in HEALTHCHECK
- Ready to deploy on Railway, Render, or any VPS with Docker

## Self-hosted

fb2x runs entirely on your own infrastructure. No third-party SaaS involved. Your API credentials stay on your server.

## Credentials

Users must provide their own:
- Meta/Facebook App credentials (App ID, App Secret, Page Access Token, Page ID)
- X/Twitter App credentials (API Key, API Secret, Access Token, Access Secret)

See the [README](README.md) for step-by-step setup instructions.

## Known limitations

- X media upload requires the Basic plan ($200/month); free plan publishes text only
- Facebook Page Access Tokens expire after ~60 days (manual renewal required)
- Video posts are not supported in this version
- SQLite is single-writer — run one instance per database

## What's next

- Thread support for long Facebook posts
- Multi-image upload
- Smart hashtag injection
- AI-powered content rewriting
- Automatic Facebook token renewal
- Failure alerts via Telegram/Discord
