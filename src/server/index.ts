import fastify, { FastifyInstance } from 'fastify';
import fastifyStatic from '@fastify/static';
import { fileURLToPath } from 'url';
import path from 'path';
import { existsSync } from 'fs';
import { CLIConfig } from '../shared/types.js';
import { configRoutes } from './routes/config.js';
import { treeRoutes } from './routes/tree.js';
import { imageRoutes } from './routes/image.js';
import { thumbnailRoutes } from './routes/thumbnail.js';
import { heartbeatRoutes } from './routes/heartbeat.js';
import { exportRoutes } from './routes/export.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../../dist');

declare module 'fastify' {
  interface FastifyInstance {
    cliConfig: CLIConfig;
  }
}

export async function startServer(config: CLIConfig): Promise<FastifyInstance> {
  const app = fastify({
    logger: false, // Turn off Fastify default logger to keep our NDJSON clean
    // Set larger body limit for high-res base64 images (50MB)
    bodyLimit: 50 * 1024 * 1024,
  });

  // 1. Decorate fastify with config
  app.decorate('cliConfig', config);

  // 2. Register static file serving if dist exists
  if (existsSync(distDir)) {
    app.register(fastifyStatic, {
      root: distDir,
      prefix: '/',
      wildcard: false, // We will manually handle SPA fallback using a not found handler
    });
  }

  // 3. Register REST API routes
  await app.register(configRoutes);
  await app.register(treeRoutes);
  await app.register(imageRoutes);
  await app.register(thumbnailRoutes);
  await app.register(heartbeatRoutes);
  await app.register(exportRoutes);

  // 4. Set fallback handler for React Router SPA (fallback to index.html)
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      reply.status(404).send({ error: 'API route not found' });
      return;
    }
    if (existsSync(distDir)) {
      return reply.sendFile('index.html');
    }
    reply.status(404).send({ error: 'Not found (development server is running, build the frontend web assets to enable web rendering)' });
  });

  // 5. Listen
  await app.listen({
    port: config.port,
    host: 'localhost',
  });

  return app;
}
export { checkPathSafety } from './middleware/path-safety.js';
export { config } from 'process';
export default startServer;
