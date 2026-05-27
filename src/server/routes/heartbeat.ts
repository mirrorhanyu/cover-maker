import { FastifyInstance } from 'fastify';
import { lifecycle } from '../../cli/lifecycle.js';
import { HeartbeatRequest } from '../../shared/types.js';

export async function heartbeatRoutes(fastify: FastifyInstance) {
  fastify.post('/api/heartbeat', async (request, reply) => {
    lifecycle.recordHeartbeat();
    const body = request.body as HeartbeatRequest | null;
    
    // If the frontend reports it has started editing or is dirty, let's also trigger recordEditingStarted
    if (body?.editing || body?.dirty) {
      lifecycle.recordEditingStarted();
    }
    
    return { ok: true };
  });

  fastify.post('/api/editing-started', async (request, reply) => {
    lifecycle.recordEditingStarted();
    return { ok: true };
  });
}
