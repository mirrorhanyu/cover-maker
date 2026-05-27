import { describe, it, expect } from 'vitest';
import { checkPathSafety } from '../src/server/middleware/path-safety.js';
import path from 'path';

describe('Path Safety Middleware', () => {
  const baseDir = '/User/workspace/input';

  it('should resolve and allow safe relative files inside directory', () => {
    const result = checkPathSafety(baseDir, '2024/photo.jpg');
    expect(result).toBe(path.resolve('/User/workspace/input/2024/photo.jpg'));
  });

  it('should resolve and allow files directly under base folder', () => {
    const result = checkPathSafety(baseDir, 'photo.png');
    expect(result).toBe(path.resolve('/User/workspace/input/photo.png'));
  });

  it('should block directory traversal attacks outside the folder limit', () => {
    expect(() => {
      checkPathSafety(baseDir, '../../etc/passwd');
    }).toThrow('Access Denied: Path traversal detected.');

    try {
      checkPathSafety(baseDir, '../../etc/passwd');
    } catch (err: any) {
      expect(err.statusCode).toBe(403);
    }
  });

  it('should block absolute paths outside inputDir', () => {
    expect(() => {
      checkPathSafety(baseDir, '/etc/passwd');
    }).toThrow('Access Denied: Path traversal detected.');
  });
});
