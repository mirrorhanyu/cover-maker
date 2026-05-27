import { Command } from 'commander';
import fs from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import getPort, { portNumbers } from 'get-port';
import open from 'open';
import { logger } from './logger.js';
import { lifecycle } from './lifecycle.js';
import { startServer } from '../server/index.js';
import { CLIConfig } from '../shared/types.js';

const program = new Command();

program
  .name('cover-maker')
  .description('🎨 Cover Maker Editor — A Node.js CLI Cover Designer')
  .argument('[input_dir]', 'Directory containing input photos/images')
  .argument('[output_dir]', 'Directory where the output files will be written')
  .option('-i, --input <dir>', 'Directory containing input photos/images')
  .option('-o, --output <dir>', 'Directory where the output files will be written')
  .option('--json', 'Output NDJSON logs for agent integration', false)
  .option('--port <port>', 'Specify web server port')
  .option('--no-open', 'Do not automatically open the browser')
  .option('--timeout <minutes>', 'User inactivity timeout in minutes', '30')
  .option('--preset <preset>', 'Launch with preset layout name')
  .action(async (inputDir, outputDir, options) => {
    // 1. Setup JSON logger mode early
    logger.setJsonMode(options.json);

    // 2. Resolve input and output directories (positional or option flags)
    const finalInputDir = options.input || inputDir;
    const finalOutputDir = options.output || outputDir;

    if (!finalInputDir) {
      logger.logEvent({
        event: 'error',
        code: 'MISSING_INPUT_DIR',
        message: 'Input directory is required. Specify it as the first argument or via -i, --input <dir>.',
      });
      process.exit(2);
    }

    if (!finalOutputDir) {
      logger.logEvent({
        event: 'error',
        code: 'MISSING_OUTPUT_DIR',
        message: 'Output directory is required. Specify it as the second argument or via -o, --output <dir>.',
      });
      process.exit(2);
    }

    const absInputDir = path.resolve(finalInputDir);
    const absOutputDir = path.resolve(finalOutputDir);

    if (!existsSync(absInputDir)) {
      logger.logEvent({
        event: 'error',
        code: 'INPUT_DIR_NOT_FOUND',
        message: `Input directory does not exist: ${finalInputDir}`,
      });
      process.exit(3);
    }

    try {
      const stat = await fs.stat(absInputDir);
      if (!stat.isDirectory()) {
        logger.logEvent({
          event: 'error',
          code: 'INPUT_NOT_A_DIR',
          message: `Input path is not a directory: ${finalInputDir}`,
        });
        process.exit(3);
      }
    } catch (err: any) {
      logger.logEvent({
        event: 'error',
        code: 'INPUT_READ_FAILED',
        message: err.message,
      });
      process.exit(3);
    }

    // Scan for supported images recursively
    const supportedExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp']);
    async function countImages(dir: string): Promise<number> {
      let count = 0;
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const resPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            count += await countImages(resPath);
          } else if (entry.isFile()) {
            const ext = path.extname(entry.name).toLowerCase();
            if (supportedExtensions.has(ext)) {
              count++;
            }
          }
        }
      } catch (e) {
        // ignore
      }
      return count;
    }

    const imageCount = await countImages(absInputDir);
    if (imageCount === 0) {
      logger.logEvent({
        event: 'error',
        code: 'NO_IMAGES_FOUND',
        message: `No supported images found in input directory: ${inputDir}`,
      });
      process.exit(3);
    }

    // Prepare output directory
    if (!existsSync(absOutputDir)) {
      try {
        await fs.mkdir(absOutputDir, { recursive: true });
      } catch (err: any) {
        logger.logEvent({
          event: 'error',
          code: 'OUTPUT_DIR_CREATE_FAILED',
          message: `Failed to create output directory: ${outputDir}. ${err.message}`,
        });
        process.exit(4);
      }
    } else {
      // Check writable
      try {
        const testFile = path.join(absOutputDir, `.write-test-${Date.now()}`);
        await fs.writeFile(testFile, 'test');
        await fs.unlink(testFile);
      } catch (err: any) {
        logger.logEvent({
          event: 'error',
          code: 'OUTPUT_DIR_NOT_WRITABLE',
          message: `Output directory is not writable: ${outputDir}. ${err.message}`,
        });
        process.exit(4);
      }
    }

    // 3. Port allocation
    let port = 5173;
    if (options.port) {
      const parsedPort = parseInt(options.port, 10);
      if (isNaN(parsedPort)) {
        logger.logEvent({
          event: 'error',
          code: 'INVALID_PORT',
          message: `Specified port must be a valid integer: ${options.port}`,
        });
        process.exit(2);
      }
      // Check if specified port is free
      const freePort = await getPort({ port: parsedPort });
      if (freePort !== parsedPort) {
        logger.logEvent({
          event: 'error',
          code: 'PORT_OCCUPIED',
          message: `Specified port ${parsedPort} is already in use.`,
        });
        process.exit(1);
      }
      port = parsedPort;
    } else {
      // Automatically find free port in range
      port = await getPort({ port: portNumbers(5173, 5273) });
    }

    const timeoutMinutes = parseFloat(options.timeout);
    if (isNaN(timeoutMinutes) || timeoutMinutes <= 0) {
      logger.logEvent({
        event: 'error',
        code: 'INVALID_TIMEOUT',
        message: `Specified timeout must be a positive number of minutes: ${options.timeout}`,
      });
      process.exit(2);
    }

    // 4. Start Server
    const config: CLIConfig = {
      inputDir: absInputDir,
      outputDir: absOutputDir,
      port,
      json: options.json,
      open: options.open !== false,
      timeout: timeoutMinutes,
      preset: options.preset || null,
      imageCount,
    };

    try {
      const server = await startServer(config);

      // Initialize lifecycle manager
      lifecycle.init(server, timeoutMinutes);

      const url = `http://localhost:${port}`;
      logger.logEvent({
        event: 'ready',
        url,
        port,
        input_dir: absInputDir,
        output_dir: absOutputDir,
        image_count: imageCount,
      });

      // 5. Open browser if allowed
      if (config.open) {
        try {
          await open(url);
        } catch (e: any) {
          logger.info(`Failed to open browser: ${e.message}`);
        }
      }
    } catch (err: any) {
      logger.logEvent({
        event: 'error',
        code: 'SERVER_START_FAILED',
        message: err.message || 'Unknown server error',
      });
      process.exit(1);
    }
  });

program.parse(process.argv);
export { program };
