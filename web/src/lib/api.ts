import type { CLIConfig, TreeResponse, ExportRequest } from '../../../src/shared/types.js';

export async function fetchConfig(): Promise<CLIConfig> {
  const res = await fetch('/api/config');
  if (!res.ok) throw new Error('Failed to fetch cover-maker config');
  return res.json();
}

export async function fetchTree(): Promise<TreeResponse> {
  const res = await fetch('/api/tree');
  if (!res.ok) throw new Error('Failed to fetch folder list');
  return res.json();
}

export async function sendHeartbeat(data: { editing: boolean; dirty: boolean }): Promise<void> {
  await fetch('/api/heartbeat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function exportDesign(data: ExportRequest): Promise<{ ok: boolean; outputs: string[] }> {
  const res = await fetch('/api/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || 'Failed to export design');
  }
  return res.json();
}
