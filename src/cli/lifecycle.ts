import { logger } from './logger.js';
import type { FastifyInstance } from 'fastify';

class LifecycleManager {
  private server: FastifyInstance | null = null;
  private lastHeartbeat = Date.now();
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private timeoutTimer: NodeJS.Timeout | null = null;
  private startTime = Date.now();
  private hasReceivedHeartbeat = false;
  private isShuttingDown = false;
  private durationStart = Date.now();
  private editingStartedTime: number | null = null;

  public init(server: FastifyInstance, timeoutMinutes: number) {
    this.server = server;
    this.lastHeartbeat = Date.now();
    this.startTime = Date.now();
    this.durationStart = Date.now();

    // Start checking heartbeats every 5 seconds
    this.heartbeatInterval = setInterval(() => {
      this.checkHeartbeat();
    }, 5000);

    // Set the overall timeout
    const timeoutMs = timeoutMinutes * 60 * 1000;
    this.timeoutTimer = setTimeout(() => {
      this.handleTimeout();
    }, timeoutMs);

    // Handle Ctrl+C (SIGINT)
    process.on('SIGINT', () => {
      this.handleCancel('sigint', 130);
    });

    // Handle SIGTERM
    process.on('SIGTERM', () => {
      this.handleCancel('sigterm', 130);
    });
  }

  public recordHeartbeat() {
    this.lastHeartbeat = Date.now();
    if (!this.hasReceivedHeartbeat) {
      this.hasReceivedHeartbeat = true;
    }
  }

  public recordEditingStarted() {
    if (!this.editingStartedTime) {
      this.editingStartedTime = Date.now();
      logger.logEvent({ event: 'editing_started', ts: Date.now() });
    }
  }

  private checkHeartbeat() {
    if (this.isShuttingDown) return;

    const now = Date.now();
    const timeSinceStart = now - this.startTime;

    // Startup grace period: 45 seconds.
    // If no heartbeat is received after 45 seconds, trigger a browser closed cancel.
    if (!this.hasReceivedHeartbeat) {
      if (timeSinceStart > 45000) {
        this.handleCancel('browser_not_started', 125);
      }
    } else {
      if (now - this.lastHeartbeat > 30000) {
        this.handleCancel('browser_closed', 125);
      }
    }
  }

  private handleTimeout() {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;

    logger.logEvent({ event: 'timeout', ts: Date.now() });
    this.shutdown(124);
  }

  public handleCancel(reason: string, exitCode: number) {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;

    logger.logEvent({ event: 'cancelled', reason, ts: Date.now() });
    this.shutdown(exitCode);
  }

  public handleComplete(outputs: string[]) {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;

    const duration = Math.round((Date.now() - this.durationStart) / 1000);
    logger.logEvent({
      event: 'completed',
      outputs,
      duration_seconds: duration,
    });
    this.shutdown(0);
  }

  public async shutdown(exitCode: number) {
    // Clear intervals and timeouts
    if (this.heartbeatInterval) clearInterval(this.heartbeatInterval);
    if (this.timeoutTimer) clearTimeout(this.timeoutTimer);

    if (this.server) {
      try {
        // Give Fastify 500ms to close open connections, then exit
        setTimeout(async () => {
          try {
            await this.server?.close();
          } catch (e) {
            // Ignore error on close
          }
          process.exit(exitCode);
        }, 500);
      } catch (err) {
        process.exit(exitCode);
      }
    } else {
      process.exit(exitCode);
    }
  }
}

export const lifecycle = new LifecycleManager();
