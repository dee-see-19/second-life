import Fastify, { type FastifyInstance } from 'fastify';
import { SHARED_VERSION, type HealthResponse } from '@app/shared';

export function buildApp(options: { logger?: boolean } = {}): FastifyInstance {
  const app = Fastify({ logger: options.logger ?? false });

  app.get('/api/health', async (): Promise<HealthResponse> => ({
    status: 'ok',
    service: 'second-life-server',
    sharedVersion: SHARED_VERSION,
    time: Date.now(),
  }));

  return app;
}
