import { logger } from '../config/logger.js';
import { PostRepository } from '../repositories/post-repository.js';
import { FacebookService } from './facebook-service.js';
import { ContentAdapter } from './content-adapter.js';
import { TwitterService } from './twitter-service.js';
import { ProcessedPost } from '../types/post.js';

let instance: PostProcessor | null = null;

export function getPostProcessor(): PostProcessor {
  if (!instance) {
    instance = new PostProcessor();
  }
  return instance;
}

export class PostProcessor {
  private postRepo: PostRepository;
  private facebookService: FacebookService;
  private contentAdapter: ContentAdapter;
  private twitterService: TwitterService;

  constructor() {
    this.postRepo = new PostRepository();
    this.facebookService = new FacebookService();
    this.contentAdapter = new ContentAdapter();
    this.twitterService = new TwitterService();
  }

  async process(facebookPostId: string): Promise<void> {
    logger.info({ facebookPostId }, 'Processing Facebook post');

    // Check if already processed (published or skipped)
    if (this.postRepo.hasBeenProcessed(facebookPostId)) {
      logger.info({ facebookPostId }, 'Post already processed — skipping');
      return;
    }

    // Fetch full post from Facebook
    const fbPost = await this.facebookService.getPost(facebookPostId);
    if (!fbPost) {
      logger.error({ facebookPostId }, 'Could not fetch post from Facebook — aborting');
      return;
    }

    // Insert or get existing record (handles race condition via UNIQUE constraint)
    const record = this.postRepo.upsertPending(
      facebookPostId,
      fbPost.message || null,
      fbPost.full_picture || null
    );

    // If another process already published it between our check and now, bail
    if (record.status === 'published' || record.status === 'skipped') {
      logger.info({ facebookPostId, status: record.status }, 'Post was processed concurrently — skipping');
      return;
    }

    // Adapt content
    const adapted = this.contentAdapter.adapt(fbPost);

    if (!adapted.text && !adapted.imageUrl) {
      this.postRepo.markSkipped(record.id, 'No text or image to post');
      logger.info({ facebookPostId }, 'Post skipped — no content to publish');
      return;
    }

    // Publish to Twitter
    try {
      const tweetId = await this.twitterService.tweet(adapted.text, adapted.imageUrl);
      this.postRepo.markPublished(record.id, tweetId, adapted.text);
      logger.info(
        { facebookPostId, tweetId },
        'Successfully cross-posted to Twitter'
      );
    } catch (error: any) {
      this.postRepo.markFailed(record.id, error.message);
      logger.error(
        { facebookPostId, error: error.message },
        'Failed to publish to Twitter'
      );
    }
  }

  async retryFailed(): Promise<void> {
    const failed = this.postRepo.getPendingRetries(3);
    if (failed.length === 0) {
      logger.info('No failed posts to retry');
      return;
    }

    logger.info({ count: failed.length }, 'Retrying failed posts');

    for (const post of failed) {
      await this.retryOne(post);
    }
  }

  private async retryOne(post: ProcessedPost): Promise<void> {
    const facebookPostId = post.facebook_post_id;
    logger.info({ facebookPostId, retryCount: post.retry_count }, 'Retrying failed post');

    // Re-fetch from Facebook in case original data was incomplete
    const fbPost = await this.facebookService.getPost(facebookPostId);
    if (!fbPost) {
      this.postRepo.markFailed(post.id, 'Could not fetch post from Facebook on retry');
      return;
    }

    const adapted = this.contentAdapter.adapt(fbPost);

    if (!adapted.text && !adapted.imageUrl) {
      this.postRepo.markSkipped(post.id, 'No text or image to post');
      return;
    }

    try {
      const tweetId = await this.twitterService.tweet(adapted.text, adapted.imageUrl);
      this.postRepo.markPublished(post.id, tweetId, adapted.text);
      logger.info({ facebookPostId, tweetId }, 'Retry succeeded — cross-posted to Twitter');
    } catch (error: any) {
      this.postRepo.markFailed(post.id, error.message);
      logger.error({ facebookPostId, error: error.message }, 'Retry failed');
    }
  }
}
