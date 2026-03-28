import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { WebhookPayload } from '../types/facebook.js';
import { getPostProcessor } from '../services/post-processor.js';

export async function webhookRoutes(fastify: FastifyInstance): Promise<void> {
  // GET — Facebook webhook verification
  fastify.get(
    '/webhook',
    async (
      request: FastifyRequest<{
        Querystring: {
          'hub.mode'?: string;
          'hub.verify_token'?: string;
          'hub.challenge'?: string;
        };
      }>,
      reply: FastifyReply
    ) => {
      const mode = request.query['hub.mode'];
      const token = request.query['hub.verify_token'];
      const challenge = request.query['hub.challenge'];

      if (mode === 'subscribe' && token === env.meta.verifyToken) {
        logger.info('Webhook verification successful');
        return reply.code(200).send(challenge);
      }

      logger.warn({ mode, tokenMatch: token === env.meta.verifyToken }, 'Webhook verification failed');
      return reply.code(403).send('Forbidden');
    }
  );

  // POST — Receive Facebook webhook events
  fastify.post(
    '/webhook',
    {
      config: {
        rawBody: true,
      },
    },
    async (
      request: FastifyRequest<{ Body: WebhookPayload }>,
      reply: FastifyReply
    ) => {
      // Validate signature using raw body bytes
      const signature = request.headers['x-hub-signature-256'] as string | undefined;
      const rawBody = (request as any).rawBody as Buffer | undefined;

      if (!verifySignature(rawBody, signature)) {
        logger.warn('Invalid webhook signature — rejecting request');
        return reply.code(401).send('Invalid signature');
      }

      const payload = request.body;

      // Respond immediately — Facebook expects 200 within 20s
      // Use setImmediate to fully detach processing from the request lifecycle
      if (payload.object === 'page') {
        setImmediate(() => {
          processEntries(payload).catch((err) => {
            logger.error({ error: err.message }, 'Unhandled error in background processing');
          });
        });
      }

      return reply.code(200).send('EVENT_RECEIVED');
    }
  );
}

async function processEntries(payload: WebhookPayload): Promise<void> {
  for (const entry of payload.entry) {
    for (const change of entry.changes || []) {
      await handleChange(change);
    }
  }
}

async function handleChange(change: { field: string; value: any }): Promise<void> {
  if (change.field !== 'feed') {
    logger.debug({ field: change.field }, 'Ignoring non-feed webhook event');
    return;
  }

  const value = change.value;

  if (value.item !== 'post' && value.item !== 'status' && value.item !== 'photo' && value.item !== 'video') {
    logger.debug({ item: value.item }, 'Ignoring non-post feed event');
    return;
  }

  if (value.verb !== 'add') {
    logger.debug({ verb: value.verb }, 'Ignoring non-add event');
    return;
  }

  if (value.from?.id !== env.meta.pageId) {
    logger.debug({ fromId: value.from?.id }, 'Ignoring post not from our page');
    return;
  }

  const postId = value.post_id;
  if (!postId) {
    logger.warn({ value }, 'Webhook event has no post_id');
    return;
  }

  logger.info({ postId, item: value.item }, 'New post detected — starting processing');

  try {
    await getPostProcessor().process(postId);
  } catch (error: any) {
    logger.error({ postId, error: error.message }, 'Unhandled error processing post');
  }
}

function verifySignature(rawBody: Buffer | undefined, signature: string | undefined): boolean {
  if (!signature) {
    if (env.nodeEnv === 'development') {
      logger.debug('No signature provided — allowing in development mode');
      return true;
    }
    return false;
  }

  if (!rawBody) {
    logger.warn('No raw body available for signature verification');
    return false;
  }

  const expectedSignature =
    'sha256=' +
    crypto
      .createHmac('sha256', env.meta.appSecret)
      .update(rawBody)
      .digest('hex');

  const sigBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (sigBuffer.length !== expectedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(sigBuffer, expectedBuffer);
}
