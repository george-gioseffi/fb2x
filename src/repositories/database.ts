import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { logger } from '../config/logger.js';

let db: Database.Database;

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase() first.');
  }
  return db;
}

export function initDatabase(dbPath: string): void {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS processed_posts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facebook_post_id TEXT UNIQUE NOT NULL,
      twitter_tweet_id TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      original_text TEXT,
      adapted_text TEXT,
      image_url TEXT,
      error_message TEXT,
      retry_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_processed_posts_fb_id
      ON processed_posts(facebook_post_id);

    CREATE INDEX IF NOT EXISTS idx_processed_posts_status
      ON processed_posts(status);
  `);

  logger.info({ dbPath }, 'Database initialized');
}

export function closeDatabase(): void {
  if (db) {
    db.close();
    logger.info('Database closed');
  }
}
