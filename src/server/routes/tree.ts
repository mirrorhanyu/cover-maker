import { FastifyInstance } from 'fastify';
import fs from 'fs/promises';
import path from 'path';
import { ImageNode } from '../../shared/types.js';

export async function treeRoutes(fastify: FastifyInstance) {
  fastify.get('/api/tree', async (request, reply) => {
    const inputDir = fastify.cliConfig.inputDir;
    const supportedExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp']);

    async function buildTree(currentDir: string, relativePath: string): Promise<ImageNode[]> {
      const result: ImageNode[] = [];
      try {
        const entries = await fs.readdir(currentDir, { withFileTypes: true });
        
        // Sort entries: directories first, then files alphabetically
        entries.sort((a, b) => {
          if (a.isDirectory() && !b.isDirectory()) return -1;
          if (!a.isDirectory() && b.isDirectory()) return 1;
          return a.name.localeCompare(b.name);
        });

        for (const entry of entries) {
          const entryRelPath = relativePath ? path.join(relativePath, entry.name) : entry.name;
          const entryAbsPath = path.join(currentDir, entry.name);

          if (entry.isDirectory()) {
            const children = await buildTree(entryAbsPath, entryRelPath);
            // Only add directory if it contains at least one image or sub-directory with images
            if (children.length > 0) {
              result.push({
                type: 'dir',
                name: entry.name,
                path: entryRelPath,
                children,
              });
            }
          } else if (entry.isFile()) {
            const ext = path.extname(entry.name).toLowerCase();
            if (supportedExtensions.has(ext)) {
              let size = 0;
              try {
                const stat = await fs.stat(entryAbsPath);
                size = stat.size;
              } catch (e) {}
              result.push({
                type: 'file',
                name: entry.name,
                path: entryRelPath,
                size,
              });
            }
          }
        }
      } catch (e) {
        // ignore
      }
      return result;
    }

    const tree = await buildTree(inputDir, '');
    return {
      root: inputDir,
      tree,
    };
  });
}
