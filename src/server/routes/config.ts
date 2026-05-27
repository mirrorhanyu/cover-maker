import { FastifyInstance } from 'fastify';

export async function configRoutes(fastify: FastifyInstance) {
  fastify.get('/api/config', async (request, reply) => {
    return fastify.cliConfig;
  });
}
