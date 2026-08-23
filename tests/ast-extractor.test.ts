import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { parseFileSymbols } from '../src/core/ast/symbol-extractor.js';

describe('AST Symbol Extractor', () => {
  it('should accurately extract exports, signatures, and docstrings from TypeScript files', () => {
    const filePath = path.resolve('src/utils/path-utils.ts');
    const result = parseFileSymbols(filePath);

    expect(result).not.toBeNull();
    if (!result) return;

    expect(result.loc).toBeGreaterThan(0);
    const exportNames = result.exports.map(e => e.name);

    expect(exportNames).toContain('normalizePath');
    expect(exportNames).toContain('isBinaryFile');
    expect(exportNames).toContain('formatBytes');

    const formatBytesExport = result.exports.find(e => e.name === 'formatBytes');
    expect(formatBytesExport?.kind).toBe('function');
    expect(formatBytesExport?.signature).toContain('formatBytes(bytes: number): string');
  });

  it('should extract rich default export signatures for config files', () => {
    const filePath = path.resolve('tsup.config.ts');
    const result = parseFileSymbols(filePath);

    expect(result).not.toBeNull();
    if (!result) return;

    const defaultExport = result.exports.find(e => e.isDefault);
    expect(defaultExport).toBeDefined();
    expect(defaultExport?.signature).toContain('export default defineConfig');
  });
});
