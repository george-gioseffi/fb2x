# Starter issues to create after publishing

Create these three issues in the GitHub repository after making it public.

---

## Issue 1

**Title:** feat: thread support for long Facebook posts

**Labels:** `enhancement`, `good first issue`

**Body:**

### Problem

When a Facebook post exceeds 280 characters, fb2x currently truncates the text with smart sentence/word boundary detection. While this works well, the truncated content loses information.

### Proposal

Add optional thread support: when a post is too long for a single tweet, split it into a thread (multiple chained tweets) instead of truncating.

**Suggested behavior:**
- Split at sentence boundaries when possible
- Each tweet in the thread stays within the 280-character limit
- First tweet includes the image (if any)
- Thread is posted as a reply chain
- Configurable via environment variable (e.g. `ENABLE_THREADS=true`)

**Scope:**
- Modify `ContentAdapter` to produce an array of tweet texts when threading is enabled
- Modify `TwitterService` to post reply chains
- Update `ProcessedPost` schema if needed to track thread IDs
- Update README with new env var

---

## Issue 2

**Title:** feat: multi-image upload support

**Labels:** `enhancement`

**Body:**

### Problem

Facebook posts can contain multiple images (albums / carousel posts), but fb2x currently only uploads the `full_picture` field — a single image.

### Proposal

Support uploading up to 4 images per tweet (X's maximum).

**Suggested approach:**
- Parse `attachments.data[].subattachments` from the Graph API response to extract all image URLs
- Download and upload up to 4 images to X
- Attach all media IDs to the tweet
- Fall back to single image if multi-upload fails

**Scope:**
- Modify `FacebookService` or `ContentAdapter` to extract multiple image URLs
- Modify `TwitterService` to upload and attach multiple media IDs
- Handle partial upload failures gracefully

---

## Issue 3

**Title:** docs: improve guidance on Meta long-lived token renewal

**Labels:** `documentation`, `good first issue`

**Body:**

### Problem

Facebook Page Access Tokens expire after approximately 60 days. The README mentions this limitation but doesn't provide detailed renewal steps or automation guidance.

### Proposal

Add a dedicated section or guide covering:

1. **How to tell when your token is about to expire** — Use the [Access Token Debugger](https://developers.facebook.com/tools/debug/accesstoken/) to check expiry date
2. **Step-by-step renewal** — Exact Graph API calls to exchange a short-lived token for a new long-lived one
3. **Automation options** — Brief overview of approaches:
   - Cron job that calls the token refresh endpoint
   - Monitoring script that alerts N days before expiry
   - Link to relevant Meta documentation
4. **What happens when the token expires** — fb2x behavior (Graph API calls fail, posts are marked as failed, retryable after token renewal)

This would significantly improve the day-to-day operational experience for self-hosted users.
