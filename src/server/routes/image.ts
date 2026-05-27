import { FastifyInstance } from 'fastify';
import fs from 'fs';
import path from 'path';
import { checkPathSafety } from '../middleware/path-safety.js';

const mimeMap: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
};

export async function imageRoutes(fastify: FastifyInstance) {
  fastify.get('/api/image/*', async (request, reply) => {
    const params = request.params as { '*': string };
    const relativePath = params['*'];

    if (!relativePath) {
      reply.status(400).send({ error: 'Missing path parameter' });
      return;
    }

    try {
      const resolvedPath = checkPathSafety(fastify.cliConfig.inputDir, relativePath);

      if (!fs.existsSync(resolvedPath)) {
        reply.status(404).send({ error: 'Image not found' });
        return;
      }

      const ext = path.extname(resolvedPath).toLowerCase();
      const contentType = mimeMap[ext] || 'application/octet-stream';

      reply.header('Content-Type', contentType);
      // Fastify handles readable streams natively by piping them
      return fs.createReadStream(resolvedPath);
    } catch (err: any) {
      const statusCode = err.statusCode || 500;
      reply.status(statusCode).send({ error: err.message });
    }
  });
}
