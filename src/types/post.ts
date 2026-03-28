export interface ProcessedPost {
  id: number;
  facebook_post_id: string;
  twitter_tweet_id: string | null;
  status: 'pending' | 'published' | 'failed' | 'skipped';
  original_text: string | null;
  adapted_text: string | null;
  image_url: string | null;
  error_message: string | null;
  retry_count: number;
  created_at: string;
  updated_at: string;
}

export interface AdaptedContent {
  text: string;
  imageUrl: string | null;
  hasLink: boolean;
  originalLink: string | null;
  truncated: boolean;
}
