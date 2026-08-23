import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { walkFilesystem } from '../src/core/scanner/file-walker.js';

describe('File Walker & Scanner', () => {
  it('should scan files and respect default ignores (node_modules, dist, etc.)', async () => {
    const root = path.resolve('.');
    const files = await walkFilesystem(root);

    expect(files.length).toBeGreaterThan(0);

    const filePaths = files.map(f => f.path);
    // Should contain source files
    expect(filePaths).toContain('package.json');
    expect(filePaths).toContain('src/index.ts');
    expect(filePaths).toContain('src/cli/index.ts');

    // Should NOT contain ignored directories
    expect(filePaths.some(p => p.startsWith('node_modules'))).toBe(false);
    expect(filePaths.some(p => p.startsWith('dist'))).toBe(false);
  });
});
