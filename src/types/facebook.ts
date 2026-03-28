export interface WebhookEntry {
  id: string;
  time: number;
  changes: WebhookChange[];
}

export interface WebhookChange {
  field: string;
  value: WebhookChangeValue;
}

export interface WebhookChangeValue {
  item: string;
  post_id?: string;
  verb: 'add' | 'edited' | 'remove';
  published: number;
  created_time: number;
  message?: string;
  photos?: string[];
  link?: string;
  from: {
    id: string;
    name: string;
  };
}

export interface WebhookPayload {
  object: string;
  entry: WebhookEntry[];
}

export interface FacebookPost {
  id: string;
  message?: string;
  full_picture?: string;
  permalink_url?: string;
  created_time: string;
  attachments?: {
    data: FacebookAttachment[];
  };
}

export interface FacebookAttachment {
  type: string;
  url?: string;
  media?: {
    image?: {
      src: string;
      width: number;
      height: number;
    };
  };
  subattachments?: {
    data: FacebookAttachment[];
  };
}
