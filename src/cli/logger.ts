import pc from 'picocolors';
import { CLIEvent } from '../shared/types.js';

class Logger {
  private isJsonMode = false;

  public setJsonMode(json: boolean) {
    this.isJsonMode = json;
  }

  /**
   * Log a structured event (always printed to stdout, regardless of mode)
   */
  public logEvent(event: CLIEvent) {
    if (this.isJsonMode) {
      console.log(JSON.stringify(event));
    } else {
      switch (event.event) {
        case 'ready':
          console.log(
            `\n🎨 ${pc.green(pc.bold('Cover Maker Editor'))}\n` +
              `   ${pc.cyan('Server:')}      ${event.url}\n` +
              `   ${pc.cyan('Input:')}       ${event.input_dir} (${event.image_count} images)\n` +
              `   ${pc.cyan('Output:')}      ${event.output_dir}\n\n` +
              `   ${pc.yellow('Waiting for you to design and export...')}\n` +
              `   Press ${pc.red('Ctrl+C')} to cancel.\n`
          );
          break;
        case 'heartbeat':
          // Don't clutter terminal for humans
          break;
        case 'editing_started':
          console.log(`✨ ${pc.blue('User started editing...')} at ${new Date(event.ts).toLocaleTimeString()}`);
          break;
        case 'completed':
          console.log(
            `\n✅ ${pc.green(pc.bold('Completed successfully!'))}\n` +
              `   ${pc.cyan('Outputs:')}\n` +
              event.outputs.map((o) => `     - ${o}`).join('\n') +
              `\n   ${pc.cyan('Duration:')}    ${event.duration_seconds}s\n`
          );
          break;
        case 'cancelled':
          console.log(`\n❌ ${pc.red(pc.bold('Cancelled:'))} ${event.reason}\n`);
          break;
        case 'timeout':
          console.log(`\n⏰ ${pc.red(pc.bold('Timeout:'))} User inactive for too long.\n`);
          break;
        case 'error':
          console.error(`\n🚨 ${pc.red(pc.bold(`Error (${event.code}):`))} ${event.message}\n`);
          break;
      }
    }
  }

  /**
   * Info logs (only for human mode to stderr so stdout stays clean in JSON mode)
   */
  public info(message: string) {
    if (!this.isJsonMode) {
      console.log(`${pc.blue('info')} ${message}`);
    }
  }

  /**
   * Error logs (only for human mode to stderr)
   */
  public error(message: string) {
    if (!this.isJsonMode) {
      console.error(`${pc.red('error')} ${message}`);
    }
  }
}

export const logger = new Logger();
