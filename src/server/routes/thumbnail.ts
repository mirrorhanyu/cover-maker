import { FastifyInstance } from 'fastify';
import fs from 'fs';
import { checkPathSafety } from '../middleware/path-safety.js';
import sharp from 'sharp';

// Custom lightweight Map-based LRU Cache
class SimpleLRU<K, V> {
  private cache = new Map<K, V>();
  constructor(private max = 150) {} // cache up to 150 thumbnails
  public get(key: K): V | undefined {
    if (!this.cache.has(key)) return undefined;
    const val = this.cache.get(key)!;
    this.cache.delete(key);
    this.cache.set(key, val);
    return val;
  }
  public set(key: K, value: V) {
    if (this.cache.has(key)) this.cache.delete(key);
    this.cache.set(key, value);
    if (this.cache.size > this.max) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) this.cache.delete(firstKey);
    }
  }
}

const thumbnailCache = new SimpleLRU<string, Buffer>(150);

export async function thumbnailRoutes(fastify: FastifyInstance) {
  fastify.get('/api/thumbnail/*', async (request, reply) => {
    const params = request.params as { '*': string };
    const relativePath = params['*'];

    if (!relativePath) {
      reply.status(400).send({ error: 'Missing path parameter' });
      return;
    }

    // Parse width query parameter
    const query = request.query as { w?: string };
    let width = 200;
    if (query.w) {
      const parsedWidth = parseInt(query.w, 10);
      if (!isNaN(parsedWidth) && parsedWidth > 0) {
        // Clamp width between 50 and 1000
        width = Math.min(Math.max(parsedWidth, 50), 1000);
      }
    }

    try {
      const resolvedPath = checkPathSafety(fastify.cliConfig.inputDir, relativePath);

      if (!fs.existsSync(resolvedPath)) {
        reply.status(404).send({ error: 'Image not found' });
        return;
      }

      // Check Cache
      const cacheKey = `${relativePath}:${width}`;
      const cachedBuffer = thumbnailCache.get(cacheKey);
      if (cachedBuffer) {
        reply.header('Content-Type', 'image/webp');
        return cachedBuffer;
      }

      // Generate thumbnail using sharp
      const resizedBuffer = await sharp(resolvedPath)
        .resize({
          width,
          withoutEnlargement: true,
        })
        .webp({ quality: 80 })
        .toBuffer();

      // Save to cache
      thumbnailCache.set(cacheKey, resizedBuffer);

      reply.header('Content-Type', 'image/webp');
      return resizedBuffer;
    } catch (err: any) {
      const statusCode = err.statusCode || 500;
      reply.status(statusCode).send({ error: err.message });
    }
  });
}
