import { FastifyInstance } from 'fastify';
import fs from 'fs';
import path from 'path';
import { lifecycle } from '../../cli/lifecycle.js';
import { ExportRequest } from '../../shared/types.js';

export async function exportRoutes(fastify: FastifyInstance) {
  fastify.post('/api/export', async (request, reply) => {
    const body = request.body as ExportRequest;

    if (!body || !body.image) {
      reply.status(400).send({ error: 'Missing image data' });
      return;
    }

    try {
      // 1. Decode base64 image
      let base64Data = body.image;
      if (base64Data.startsWith('data:')) {
        const match = base64Data.match(/^data:image\/\w+;base64,(.+)$/);
        if (match) {
          base64Data = match[1];
        } else {
          reply.status(400).send({ error: 'Invalid base64 image URI structure' });
          return;
        }
      }
      const buffer = Buffer.from(base64Data, 'base64');

      // 2. Resolve output names and prevent conflicts
      const outputDir = fastify.cliConfig.outputDir;
      // Sanitize the filename to avoid directory traversal or bad characters
      const baseName = body.filename 
        ? path.basename(body.filename).replace(/\.[^/.]+$/, "").trim() 
        : 'cover';
      
      let finalPath = path.join(outputDir, `${baseName}.png`);
      let metaPath = path.join(outputDir, `${baseName}.meta.json`);
      let counter = 1;

      while (fs.existsSync(finalPath) || fs.existsSync(metaPath)) {
        finalPath = path.join(outputDir, `${baseName}-${counter}.png`);
        metaPath = path.join(outputDir, `${baseName}-${counter}.meta.json`);
        counter++;
      }

      // 3. Write files
      await fs.promises.writeFile(finalPath, buffer);
      
      const metadata = body.metadata || {};
      await fs.promises.writeFile(metaPath, JSON.stringify(metadata, null, 2));

      // 4. Return success response
      reply.send({
        ok: true,
        outputs: [finalPath, metaPath],
      });

      // 5. Trigger process completed lifecycle on next tick (to allow network response to reach browser)
      setTimeout(() => {
        lifecycle.handleComplete([finalPath, metaPath]);
      }, 300);

    } catch (err: any) {
      reply.status(500).send({ error: err.message || 'Failed to export cover' });
    }
  });
}
