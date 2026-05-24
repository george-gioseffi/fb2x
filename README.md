<h1 align="center">fb2x</h1>

<p align="center">
  <strong>Automatically cross-post from Facebook Pages to X/Twitter.</strong>
  <br />
  Open-source · Self-hosted · Docker-ready
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="MIT License" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/node-18%2B-green.svg" alt="Node.js 18+" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/typescript-strict-blue.svg" alt="TypeScript strict" /></a>
  <a href="Dockerfile"><img src="https://img.shields.io/badge/docker-ready-blue.svg" alt="Docker ready" /></a>
</p>

---

**fb2x** listens for Facebook Page webhook events, fetches the full post data via the Graph API, adapts the content for X's 280-character limit, and publishes a tweet — including images when possible.

All state is tracked in a local SQLite database for deduplication and retries. You bring your own API credentials. Nothing leaves your server.

```
Facebook Page ──webhook──▶ fb2x ──tweet──▶ X/Twitter
                             │
                     SQLite (state)
```

> **Status:** early but functional. The core cross-posting flow works end to end, but there is no automated test suite yet — see [Testing](#testing) for the manual checks I use.

## Why fb2x?

- **Zero manual effort** — Publish on Facebook, it appears on X automatically
- **Self-hosted** — Your credentials never leave your server
- **Open-source** — MIT licensed, no tracking, no vendor lock-in
- **One-command deploy** — Docker image with health checks, graceful shutdown, and auto-restart
- **Reliability built in** — Deduplication, retry logic, transient error handling, structured logging

## Use cases

- **Businesses & brands** — Maintain presence on both Facebook and X without double-posting
- **Content creators** — Mirror page announcements to X automatically
- **Communities** — Keep X followers in sync with your Facebook Page
- **Developers** — Fork and extend for your own social media pipelines

## Features

| Category | Details |
|----------|---------|
| **Cross-posting** | Real-time via Facebook webhooks |
| **Text adaptation** | Smart truncation at sentence/word boundaries; emoji-aware (2-char weight) |
| **Image support** | Downloads from Facebook, uploads to X; falls back to text if upload fails |
| **Deduplication** | SQLite UNIQUE constraint; safe under concurrent webhooks |
| **Retry** | Failed posts retryable via admin endpoint (max 3 attempts) |
| **Webhook security** | HMAC-SHA256 with raw body; constant-time comparison |
| **Admin API** | Manual process and bulk retry; protected by API key |
| **Health check** | `/health` with DB status and uptime |
| **HTTP hardening** | HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy |
| **Log safety** | Tokens and secrets redacted via pino |
| **Shutdown** | Graceful with 10 s timeout |
| **Error handling** | Auto-retries for Facebook API transient failures (timeout, 429, 5xx) |
| **Docker** | Multi-stage build, non-root user, built-in HEALTHCHECK |

<details>
<summary><strong>How it works — step by step</strong></summary>

1. You publish a post on your Facebook Page
2. Facebook sends a webhook event to fb2x
3. fb2x validates the HMAC-SHA256 signature using the raw request body
4. Filters: only new posts (`verb: add`) authored by the page (visitors are ignored)
5. Fetches the full post via Graph API (text, image, link)
6. Inserts into SQLite with `ON CONFLICT DO NOTHING` (dedup + race-condition safe)
7. Adapts text for X's 280-char limit (correct Unicode/emoji weighting)
8. Downloads image (if any) and uploads to X (5 MB limit)
9. Publishes the tweet
10. Updates the record in the database

</details>

**Built with:** [Fastify](https://fastify.dev/) · [TypeScript](https://www.typescriptlang.org/) · [SQLite](https://github.com/WiseLibs/better-sqlite3) · [Pino](https://getpino.io/) · [twitter-api-v2](https://github.com/PLhery/node-twitter-api-v2)

---

## Quick start

```bash
git clone https://github.com/george-gioseffi/fb2x.git
cd fb2x
npm install
cp .env.example .env
# Fill in your Meta and X/Twitter credentials (see below)
npm run dev
```

Or with Docker:

```bash
docker build -t fb2x .
docker run --env-file .env -p 3000:3000 fb2x
```

---

## Setting up credentials

### 1. Facebook App

1. Go to [developers.facebook.com](https://developers.facebook.com/) → create a new App (type: Business)
2. **Settings → Basic** — copy `App ID` → `META_APP_ID`, `App Secret` → `META_APP_SECRET`
3. Add the **Webhooks** product
4. Add **Facebook Login** (needed to generate tokens)
5. **Graph API Explorer** — select your app and page, generate a Page Access Token with:
   - `pages_read_engagement`
   - `pages_read_user_content`
6. Convert to a long-lived token (~60 days):
   ```
   GET /oauth/access_token?grant_type=fb_exchange_token
     &client_id={APP_ID}
     &client_secret={APP_SECRET}
     &fb_exchange_token={SHORT_LIVED_TOKEN}
   ```
   Copy → `META_PAGE_ACCESS_TOKEN`
7. Get your Page ID: `GET /me?fields=id,name` → `META_PAGE_ID`
8. Choose any random string → `META_VERIFY_TOKEN`

### 2. Facebook Webhook

1. Start fb2x locally and expose with ngrok:
   ```bash
   npm run dev          # Terminal 1
   ngrok http 3000      # Terminal 2
   ```
2. In Facebook App → **Webhooks** → **Page**:
   - **Callback URL**: `https://YOUR-SUBDOMAIN.ngrok-free.app/webhook`
   - **Verify Token**: same as `META_VERIFY_TOKEN`
   - Click **Verify and Save**
3. Subscribe to the **feed** field
4. **Page Settings → Subscribed Apps** — confirm your app is subscribed

### 3. X/Twitter App

1. Go to [developer.x.com](https://developer.x.com/) → create a new Project + App
2. Set **App permissions** to **Read and Write**
3. **Keys and tokens**:
   - API Key / Secret → `TWITTER_API_KEY` / `TWITTER_API_SECRET`
   - Access Token / Secret (Read and Write) → `TWITTER_ACCESS_TOKEN` / `TWITTER_ACCESS_SECRET`

---

## Running

### Development

```bash
npm run dev
```

### Production

```bash
npm run build
NODE_ENV=production npm start
```

### Docker

```bash
docker build -t fb2x .

docker run -d \
  --name fb2x \
  --env-file .env \
  -e NODE_ENV=production \
  -p 3000:3000 \
  -v fb2x-data:/app/data \
  --restart unless-stopped \
  fb2x
```

### Local development with ngrok

```bash
# Terminal 1
npm run dev

# Terminal 2
ngrok http 3000
# Copy the HTTPS URL → set as Callback URL in Facebook App → Webhooks → Page
```

> The free ngrok URL changes on every restart. Update the Callback URL in your Facebook App each time.

---

## Testing

```bash
# Webhook verification
curl "http://localhost:3000/webhook?hub.mode=subscribe&hub.verify_token=YOUR_TOKEN&hub.challenge=test"

# Health check
curl http://localhost:3000/health

# Simulate webhook (edit examples/test-webhook.sh with your Page ID first)
bash examples/test-webhook.sh

# Manually process a post
curl -X POST http://localhost:3000/admin/process \
  -H "Content-Type: application/json" \
  -H "X-Admin-Key: your_key" \
  -d '{"postId": "PAGE_ID_POST_ID"}'

# Retry all failed posts
curl -X POST http://localhost:3000/admin/retry \
  -H "X-Admin-Key: your_key"
```

---

## API endpoints

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| `GET` | `/webhook` | — | Facebook webhook verification |
| `POST` | `/webhook` | HMAC-SHA256 | Receive Facebook webhook events |
| `GET` | `/health` | — | Health check with database status |
| `POST` | `/admin/process` | API Key | Process a specific post `{ "postId": "..." }` |
| `POST` | `/admin/retry` | API Key | Retry all failed posts |

---

## Content adaptation

| Scenario | Behavior |
|----------|----------|
| Text < 280 chars | Published as-is |
| Text > 280 chars | Smart truncation at sentence/word boundaries |
| Emojis | Counted as 2 characters (per X rules) |
| Post with link | Appended if space allows (23 chars reserved for t.co) |
| Post with image | Downloaded + uploaded to X (5 MB limit) |
| Image upload fails | Text-only tweet (graceful degradation) |
| No text or image | Skipped |
| Already processed | Skipped (deduplicated) |
| Publishing fails | Saved as failed; retryable via `/admin/retry` (max 3) |

---

## Environment variables

### Required

| Variable | Description |
|----------|-------------|
| `META_APP_ID` | Facebook App ID |
| `META_APP_SECRET` | Facebook App Secret |
| `META_PAGE_ACCESS_TOKEN` | Page Access Token (long-lived) |
| `META_PAGE_ID` | Numeric ID of your Facebook Page |
| `META_VERIFY_TOKEN` | Webhook verification token (you define this) |
| `TWITTER_API_KEY` | X/Twitter API Key |
| `TWITTER_API_SECRET` | X/Twitter API Secret |
| `TWITTER_ACCESS_TOKEN` | X/Twitter Access Token (write permission) |
| `TWITTER_ACCESS_SECRET` | X/Twitter Access Token Secret |

### Optional

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `NODE_ENV` | `development` | `development` or `production` |
| `LOG_LEVEL` | `info` | `fatal` / `error` / `warn` / `info` / `debug` / `trace` |
| `ADMIN_API_KEY` | *(empty)* | Protects `/admin/*`. **Required in production.** |
| `DATABASE_PATH` | `./data/fb2x.db` | SQLite database path |

---

## Security

| Measure | Details |
|---------|---------|
| Webhook signature | HMAC-SHA256 validated against raw body (not re-serialized JSON) |
| Constant-time comparison | `timingSafeEqual` for webhook signature and admin API key |
| Admin lockdown | `/admin/*` returns 503 in production if `ADMIN_API_KEY` is unset |
| HTTP headers | X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy |
| HSTS | Strict-Transport-Security in production |
| Log redaction | All tokens, keys, and secrets are redacted |
| Origin check | Only processes posts authored by the configured `META_PAGE_ID` |
| Image limit | Downloads capped at 5 MB |
| Trust proxy | Correct client IP behind reverse proxies |
| Dev mode | Signature and API key checks relaxed for local testing only |

---

## Deployment

### Railway

1. [railway.app](https://railway.app/) → **New Project → Deploy from GitHub**
2. Connect your repository — Railway detects the Dockerfile automatically
3. Add all required env vars + `NODE_ENV=production` + `ADMIN_API_KEY`
4. Mount a volume at `/app/data` for SQLite persistence
5. Set the webhook Callback URL to the Railway HTTPS URL + `/webhook`
6. Test: `curl https://your-app.up.railway.app/health`

### Render

1. [render.com](https://render.com/) → **New → Web Service** → connect your repository
2. Environment: **Docker** · Health check path: `/health`
3. Add env vars + create a **Disk** at `/app/data`
4. Set the webhook Callback URL to the Render HTTPS URL + `/webhook`

> Render's free tier sleeps after 15 min of inactivity. Use Starter ($7/month) to keep it always on.

### VPS with Docker

Works with any provider (DigitalOcean, Hetzner, Linode, OVH, etc.).

```bash
git clone https://github.com/george-gioseffi/fb2x.git && cd fb2x
cp .env.example .env && nano .env   # fill in values + NODE_ENV=production

docker build -t fb2x .
docker run -d --name fb2x --env-file .env \
  -p 3000:3000 -v fb2x-data:/app/data \
  --restart unless-stopped fb2x

curl http://localhost:3000/health
```

Then set up **Nginx + Let's Encrypt** for HTTPS:

```nginx
server {
    listen 443 ssl;
    server_name bot.yourdomain.com;

    ssl_certificate     /etc/letsencrypt/live/bot.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/bot.yourdomain.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo certbot --nginx -d bot.yourdomain.com
```

Set the webhook Callback URL to `https://bot.yourdomain.com/webhook`.

<details>
<summary><strong>Updating the bot on VPS</strong></summary>

```bash
cd fb2x && git pull
docker build -t fb2x .
docker stop fb2x && docker rm fb2x
docker run -d --name fb2x --env-file .env \
  -p 3000:3000 -v fb2x-data:/app/data \
  --restart unless-stopped fb2x
```

</details>

---

## Limitations

| Limitation | Details |
|------------|---------|
| **X media upload** | Requires X Basic plan ($200/month). Free plan publishes text only. |
| **X rate limits** | Free: 1,500 tweets/month · Basic: 3,000/month |
| **Facebook token expiry** | Long-lived tokens last ~60 days. Manual renewal required. |
| **Facebook API limits** | 200 calls/hour per user token |
| **HTTPS required** | Facebook webhooks need HTTPS. Use ngrok (dev) or SSL (prod). |
| **No video support** | Only text and image posts are cross-posted. |
| **Single instance** | SQLite is single-writer. Don't run multiple instances on the same DB. |

---

## Go-live checklist

- [ ] `.env` created with all required variables
- [ ] `NODE_ENV=production`
- [ ] `ADMIN_API_KEY` set (min 32 characters)
- [ ] All Meta and X/Twitter tokens valid and active
- [ ] HTTPS configured
- [ ] Webhook Callback URL set in Facebook App
- [ ] Webhook verified (Facebook shows "Verified")
- [ ] **feed** field subscribed
- [ ] App subscribed to the page (Page Settings → Subscribed Apps)
- [ ] Health check passing: `curl https://YOUR_DOMAIN/health`
- [ ] End-to-end test: publish on the page → verify it appears on X
- [ ] SQLite volume/disk mounted for persistence
- [ ] Auto-restart configured (`--restart unless-stopped`)
- [ ] Log monitoring active (`docker logs -f fb2x`)

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Webhook verification fails | Check `META_VERIFY_TOKEN` matches the Facebook App value. Ensure HTTPS is reachable. |
| Posts not detected | Verify **feed** is subscribed, app is subscribed to the page, `META_PAGE_ID` is correct. Use `LOG_LEVEL=debug`. |
| Tweets not publishing | Check X Access Token has **Read and Write**. Check rate limits. Review logs. |
| Images not uploading | X Basic plan ($200/month) required. Free plan skips images silently. |
| Facebook token expired | Regenerate in Graph API Explorer → update `META_PAGE_ACCESS_TOKEN`. Tokens last ~60 days. |

---

## Project structure

```
src/
├── config/
│   ├── env.ts              # Typed environment variables with validation
│   └── logger.ts           # Pino logger with secret redaction
├── repositories/
│   ├── database.ts         # SQLite initialization (WAL mode)
│   └── post-repository.ts  # CRUD + upsert + deduplication
├── routes/
│   ├── webhook.ts          # Webhook verification + event processing
│   └── admin.ts            # Admin endpoints (process / retry)
├── services/
│   ├── facebook-service.ts # Graph API v21.0 client with auto-retry
│   ├── twitter-service.ts  # X API v2 client + media upload
│   ├── content-adapter.ts  # Facebook → X content transformation
│   └── post-processor.ts   # Processing pipeline + retry orchestration
├── types/
│   ├── facebook.ts         # Webhook and Graph API types
│   └── post.ts             # Internal types
└── index.ts                # Fastify server, security, health, shutdown
```

---

## Roadmap

- [ ] Thread support for long Facebook posts
- [ ] Multi-image upload
- [ ] Smart hashtag injection
- [ ] AI-powered content rewriting (LLM integration)
- [ ] Tweet scheduling
- [ ] Web dashboard for status and statistics
- [ ] Multi-network support (Instagram, Threads, Bluesky)
- [ ] Automatic Facebook token renewal
- [ ] Failure alerts via Telegram / Discord
- [ ] PostgreSQL support for higher-volume deployments

---

## Contributing

Contributions are welcome! Please open an issue to discuss before submitting a large PR.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Run `npm run typecheck` to verify
4. Commit, push, and open a Pull Request

---

## License

[MIT](LICENSE)
