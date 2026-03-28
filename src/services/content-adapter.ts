import { AdaptedContent } from '../types/post.js';
import { FacebookPost } from '../types/facebook.js';
import { logger } from '../config/logger.js';

const TWITTER_CHAR_LIMIT = 280;
const TWITTER_LINK_LENGTH = 23; // t.co wraps all links to 23 chars
const ELLIPSIS = '…';

export class ContentAdapter {
  adapt(post: FacebookPost): AdaptedContent {
    const originalText = post.message || '';
    const imageUrl = post.full_picture || null;
    const originalLink = post.permalink_url || null;

    if (!originalText && !imageUrl) {
      logger.warn({ postId: post.id }, 'Post has no text and no image — skipping');
      return {
        text: '',
        imageUrl: null,
        hasLink: false,
        originalLink: null,
        truncated: false,
      };
    }

    let text = this.cleanText(originalText);
    let hasLink = false;
    let truncated = false;

    let availableChars = TWITTER_CHAR_LIMIT;

    // Reserve space for link if we'll add one
    const shouldAddLink = originalLink && !this.textContainsUrl(text);
    if (shouldAddLink) {
      availableChars -= TWITTER_LINK_LENGTH + 1;
      hasLink = true;
    }

    // Truncate based on weighted character count (Twitter counts emojis as 2)
    if (this.twitterCharCount(text) > availableChars) {
      text = this.smartTruncate(text, availableChars);
      truncated = true;
    }

    if (shouldAddLink && originalLink) {
      text = text ? `${text}\n${originalLink}` : originalLink;
    }

    logger.info(
      {
        postId: post.id,
        originalLength: originalText.length,
        twitterCharCount: this.twitterCharCount(text),
        truncated,
        hasImage: !!imageUrl,
      },
      'Content adapted for Twitter'
    );

    return { text, imageUrl, hasLink, originalLink, truncated };
  }

  /**
   * Twitter's weighted character counting:
   * - Most characters = 1
   * - Emojis and characters outside BMP (> U+FFFF) = 2
   * - URLs are always counted as 23 characters
   */
  private twitterCharCount(text: string): number {
    let count = 0;
    const urlPattern = /https?:\/\/\S+/gi;
    const withoutUrls = text.replace(urlPattern, (match) => {
      count += TWITTER_LINK_LENGTH;
      return '';
    });

    // Use string iterator which properly handles surrogate pairs
    for (const char of withoutUrls) {
      count += char.codePointAt(0)! > 0xFFFF ? 2 : 1;
    }

    return count;
  }

  private cleanText(text: string): string {
    return text
      .replace(/\n{3,}/g, '\n\n')
      .replace(/\s+$/gm, '')
      .trim();
  }

  private smartTruncate(text: string, maxWeightedLength: number): string {
    const chars = [...text]; // Properly split by code points
    let weightedLength = 0;
    let cutIndex = 0;

    for (let i = 0; i < chars.length; i++) {
      const charWeight = chars[i].codePointAt(0)! > 0xFFFF ? 2 : 1;
      if (weightedLength + charWeight + 1 > maxWeightedLength) { // +1 for ellipsis
        break;
      }
      weightedLength += charWeight;
      cutIndex = i + 1;
    }

    const truncated = chars.slice(0, cutIndex).join('');

    // Try to break at a sentence boundary
    const sentenceEnd = truncated.lastIndexOf('. ');
    if (sentenceEnd > truncated.length * 0.6) {
      return truncated.slice(0, sentenceEnd + 1);
    }

    // Try to break at a word boundary
    const wordBreak = truncated.lastIndexOf(' ');
    if (wordBreak > truncated.length * 0.5) {
      return truncated.slice(0, wordBreak) + ELLIPSIS;
    }

    return truncated + ELLIPSIS;
  }

  private textContainsUrl(text: string): boolean {
    return /https?:\/\/\S+/i.test(text);
  }
}
