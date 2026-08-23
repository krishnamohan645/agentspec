import path from 'node:path';

export function normalizePath(p: string): string {
  return p.replace(/\\/g, '/');
}

export function isBinaryFile(filePath: string): boolean {
  const binaryExtensions = new Set([
    '.png', '.jpg', '.jpeg', '.gif', '.ico', '.svg', '.webp', '.avif',
    '.pdf', '.zip', '.tar', '.gz', '.7z', '.rar',
    '.woff', '.woff2', '.eot', '.ttf', '.otf',
    '.mp4', '.webm', '.mov', '.mp3', '.wav',
    '.exe', '.dll', '.so', '.dylib', '.bin',
    '.sqlite', '.db', '.lockb'
  ]);
  const ext = path.extname(filePath).toLowerCase();
  return binaryExtensions.has(ext);
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}
