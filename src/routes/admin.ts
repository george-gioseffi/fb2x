import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { getPostProcessor } from '../services/post-processor.js';
import { PostRepository } from '../repositories/post-repository.js';

const postRepo = new PostRepository();

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

export async function adminRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.addHook('onRequest', async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.url.startsWith('/admin')) return;

    const adminKey = env.adminApiKey;

    if (!adminKey) {
      if (env.nodeEnv === 'production') {
        logger.error('ADMIN_API_KEY is not set in production — blocking admin access');
        return reply.code(503).send({ error: 'Admin endpoints disabled — ADMIN_API_KEY not configured' });
      }
      return; // Allow in dev without key
    }

    const provided =
      (request.headers['x-admin-key'] as string) ||
      (request.headers['authorization'] as string)?.replace('Bearer ', '') ||
      '';

    if (!provided || !constantTimeEqual(provided, adminKey)) {
      logger.warn({ url: request.url, ip: request.ip }, 'Unauthorized admin request');
      return reply.code(401).send({ error: 'Unauthorized' });
    }
  });

  // Manual trigger — process a specific Facebook post ID
  fastify.post(
    '/admin/process',
    async (
      request: FastifyRequest<{ Body: { postId: string } }>,
      reply: FastifyReply
    ) => {
      const { postId } = request.body || {};
      if (!postId) {
        return reply.code(400).send({ error: 'postId is required' });
      }

      logger.info({ postId }, 'Manual processing triggered');
      await getPostProcessor().process(postId);

      const record = postRepo.findByFacebookPostId(postId);
      return reply.code(200).send({ status: record?.status || 'processed', record });
    }
  );

  // Retry all failed posts
  fastify.post('/admin/retry', async (_request, reply) => {
    logger.info('Manual retry of failed posts triggered');
    await getPostProcessor().retryFailed();
    return reply.code(200).send({ status: 'retry_completed' });
  });
}
