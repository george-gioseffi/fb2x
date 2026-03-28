import axios, { AxiosError } from 'axios';
import { logger } from '../config/logger.js';
import { env } from '../config/env.js';
import { FacebookPost } from '../types/facebook.js';

const GRAPH_API_BASE = 'https://graph.facebook.com/v21.0';
const REQUEST_TIMEOUT = 15_000;
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 2_000;

function isTransient(error: AxiosError): boolean {
  if (!error.response) return true; // network error / timeout
  const status = error.response.status;
  return status === 429 || status >= 500;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class FacebookService {
  private accessToken: string;

  constructor() {
    this.accessToken = env.meta.pageAccessToken;
  }

  async getPost(postId: string): Promise<FacebookPost | null> {
    let lastError: any;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const response = await axios.get<FacebookPost>(
          `${GRAPH_API_BASE}/${postId}`,
          {
            params: {
              fields: 'id,message,full_picture,permalink_url,created_time,attachments{type,url,media,subattachments}',
              access_token: this.accessToken,
            },
            timeout: REQUEST_TIMEOUT,
          }
        );

        logger.info({ postId }, 'Fetched Facebook post successfully');
        return response.data;
      } catch (error: any) {
        lastError = error;
        const status = error.response?.status;
        const message = error.response?.data?.error?.message || error.message;

        if (error instanceof AxiosError && isTransient(error) && attempt < MAX_RETRIES) {
          const delay = RETRY_DELAY_MS * (attempt + 1);
          logger.warn(
            { postId, status, attempt: attempt + 1, retryIn: delay },
            'Transient Facebook API error — retrying'
          );
          await sleep(delay);
          continue;
        }

        logger.error(
          { postId, status, error: message },
          'Failed to fetch Facebook post'
        );
        return null;
      }
    }

    logger.error(
      { postId, error: lastError?.message },
      'Exhausted retries fetching Facebook post'
    );
    return null;
  }
}
