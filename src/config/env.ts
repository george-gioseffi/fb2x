import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

function required(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function optional(key: string, fallback: string): string {
  return process.env[key] || fallback;
}

export const env = {
  port: parseInt(optional('PORT', '3000'), 10),
  nodeEnv: optional('NODE_ENV', 'development'),
  logLevel: optional('LOG_LEVEL', 'info'),
  adminApiKey: process.env.ADMIN_API_KEY || '',

  meta: {
    appId: required('META_APP_ID'),
    appSecret: required('META_APP_SECRET'),
    pageAccessToken: required('META_PAGE_ACCESS_TOKEN'),
    pageId: required('META_PAGE_ID'),
    verifyToken: required('META_VERIFY_TOKEN'),
  },

  twitter: {
    apiKey: required('TWITTER_API_KEY'),
    apiSecret: required('TWITTER_API_SECRET'),
    accessToken: required('TWITTER_ACCESS_TOKEN'),
    accessSecret: required('TWITTER_ACCESS_SECRET'),
  },

  database: {
    path: optional('DATABASE_PATH', './data/fb2x.db'),
  },
} as const;
