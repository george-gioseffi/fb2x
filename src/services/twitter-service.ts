import { TwitterApi, ApiResponseError } from 'twitter-api-v2';
import axios from 'axios';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const IMAGE_DOWNLOAD_TIMEOUT = 30_000;
const IMAGE_MAX_SIZE = 5 * 1024 * 1024; // 5MB

export class TwitterService {
  private client: TwitterApi;

  constructor() {
    this.client = new TwitterApi({
      appKey: env.twitter.apiKey,
      appSecret: env.twitter.apiSecret,
      accessToken: env.twitter.accessToken,
      accessSecret: env.twitter.accessSecret,
    });
  }

  async tweet(text: string, imageUrl?: string | null): Promise<string> {
    let mediaId: string | undefined;

    if (imageUrl) {
      mediaId = await this.uploadMedia(imageUrl);
    }

    const params: Record<string, any> = {};
    if (mediaId) {
      params.media = { media_ids: [mediaId] };
    }

    try {
      const result = await this.client.v2.tweet(text, params);

      const tweetId = result.data.id;
      logger.info({ tweetId, textLength: text.length, hasMedia: !!mediaId }, 'Tweet published successfully');
      return tweetId;
    } catch (error: any) {
      const message = this.extractErrorMessage(error);
      const isRateLimit = error instanceof ApiResponseError && error.rateLimitError;

      if (isRateLimit) {
        logger.error({ resetAt: error.rateLimit?.reset }, 'Twitter rate limit hit');
      }

      logger.error({ error: message }, 'Failed to publish tweet');
      throw new Error(`Twitter API error: ${message}`);
    }
  }

  private async uploadMedia(imageUrl: string): Promise<string | undefined> {
    try {
      logger.info('Downloading image for Twitter upload');

      const response = await axios.get(imageUrl, {
        responseType: 'arraybuffer',
        timeout: IMAGE_DOWNLOAD_TIMEOUT,
        maxContentLength: IMAGE_MAX_SIZE,
      });

      const buffer = Buffer.from(response.data);
      const contentType = response.headers['content-type'] || 'image/jpeg';

      const mediaId = await this.client.v1.uploadMedia(buffer, {
        mimeType: contentType,
      });

      logger.info({ mediaId }, 'Media uploaded to Twitter');
      return mediaId;
    } catch (error: any) {
      logger.error(
        { error: error.message },
        'Failed to upload media to Twitter — posting without image'
      );
      return undefined;
    }
  }

  private extractErrorMessage(error: any): string {
    if (error instanceof ApiResponseError) {
      const firstError = error.errors?.[0] as Record<string, unknown> | undefined;
      return (firstError?.message as string) || error.data?.detail || error.message;
    }
    return error.data?.detail || error.message || 'Unknown Twitter API error';
  }
}
