import path from 'path';

export function checkPathSafety(inputDir: string, relativePath: string): string {
  const resolvedInputDir = path.resolve(inputDir);
  // Decode path to handle URL encodings cleanly
  const decodedPath = decodeURIComponent(relativePath);

  // Forbid absolute paths explicitly to prevent escaping or jailing confusion
  if (path.isAbsolute(decodedPath)) {
    const err = new Error('Access Denied: Path traversal detected.');
    (err as any).statusCode = 403;
    throw err;
  }

  const resolvedTarget = path.resolve(path.join(resolvedInputDir, decodedPath));

  if (!resolvedTarget.startsWith(resolvedInputDir)) {
    const err = new Error('Access Denied: Path traversal detected.');
    (err as any).statusCode = 403;
    throw err;
  }

  return resolvedTarget;
}
