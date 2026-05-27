export interface CLIConfig {
  inputDir: string;
  outputDir: string;
  port: number;
  json: boolean;
  open: boolean;
  timeout: number; // in minutes
  preset: string | null;
  imageCount: number;
}

export interface ImageNode {
  type: 'file' | 'dir';
  name: string;
  path: string; // relative to inputDir
  size?: number;
  children?: ImageNode[];
}

export interface TreeResponse {
  root: string;
  tree: ImageNode[];
}

export interface HeartbeatRequest {
  editing: boolean;
  dirty: boolean;
}

export interface ExportRequest {
  image: string; // base64 PNG data
  filename: string;
  metadata: {
    width: number;
    height: number;
    layers: any[];
  };
}

export type CLIEvent =
  | { event: 'ready'; url: string; port: number; input_dir: string; output_dir: string; image_count: number }
  | { event: 'heartbeat'; ts: number }
  | { event: 'editing_started'; ts: number }
  | { event: 'completed'; outputs: string[]; duration_seconds: number }
  | { event: 'cancelled'; reason: string; ts: number }
  | { event: 'timeout'; ts: number }
  | { event: 'error'; code: string; message: string };
