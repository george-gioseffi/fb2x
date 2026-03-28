import { getDatabase } from './database.js';
import { ProcessedPost } from '../types/post.js';

export class PostRepository {
  hasBeenProcessed(facebookPostId: string): boolean {
    const db = getDatabase();
    const row = db
      .prepare(
        'SELECT id FROM processed_posts WHERE facebook_post_id = ? AND status IN (?, ?)'
      )
      .get(facebookPostId, 'published', 'skipped') as { id: number } | undefined;
    return !!row;
  }

  findByFacebookPostId(facebookPostId: string): ProcessedPost | undefined {
    const db = getDatabase();
    return db
      .prepare('SELECT * FROM processed_posts WHERE facebook_post_id = ?')
      .get(facebookPostId) as ProcessedPost | undefined;
  }

  /**
   * Insert a new pending record, or return the existing one if it already exists.
   * Handles race conditions where two webhooks arrive for the same post.
   */
  upsertPending(facebookPostId: string, originalText: string | null, imageUrl: string | null): ProcessedPost {
    const db = getDatabase();

    // Try insert; ON CONFLICT do nothing (the record already exists)
    db.prepare(`
      INSERT INTO processed_posts (facebook_post_id, original_text, image_url, status)
      VALUES (?, ?, ?, 'pending')
      ON CONFLICT(facebook_post_id) DO NOTHING
    `).run(facebookPostId, originalText, imageUrl);

    // Always return the current record
    return this.findByFacebookPostId(facebookPostId)!;
  }

  markPublished(id: number, tweetId: string, adaptedText: string): void {
    const db = getDatabase();
    db.prepare(`
      UPDATE processed_posts
      SET status = 'published', twitter_tweet_id = ?, adapted_text = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(tweetId, adaptedText, id);
  }

  markFailed(id: number, errorMessage: string): void {
    const db = getDatabase();
    db.prepare(`
      UPDATE processed_posts
      SET status = 'failed', error_message = ?, retry_count = retry_count + 1, updated_at = datetime('now')
      WHERE id = ?
    `).run(errorMessage, id);
  }

  markSkipped(id: number, reason: string): void {
    const db = getDatabase();
    db.prepare(`
      UPDATE processed_posts
      SET status = 'skipped', error_message = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(reason, id);
  }

  getPendingRetries(maxRetries: number = 3): ProcessedPost[] {
    const db = getDatabase();
    return db
      .prepare(
        'SELECT * FROM processed_posts WHERE status = ? AND retry_count < ? ORDER BY created_at ASC'
      )
      .all('failed', maxRetries) as ProcessedPost[];
  }
}
