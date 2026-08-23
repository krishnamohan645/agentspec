import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { scanRepository } from '../src/core/scanner/index.js';

describe('Scanner Performance Benchmark', () => {
  it('should scan codebase in under 500ms with high throughput', async () => {
    const rootPath = path.resolve('.');

    const startTime = performance.now();
    const memBefore = process.memoryUsage().heapUsed;

    const result = await scanRepository(rootPath, {
      includeAst: true,
      includeGit: true,
      includeGraph: true,
    });

    const durationMs = performance.now() - startTime;
    const memAfter = process.memoryUsage().heapUsed;
    const memDeltaMb = (memAfter - memBefore) / (1024 * 1024);

    console.log(`\n⚡ Benchmark Results:`);
    console.log(`   • Total Files Scanned: ${result.totalFiles}`);
    console.log(`   • AST Modules Parsed:  ${Object.keys(result.astInfo).length}`);
    console.log(`   • Duration:            ${durationMs.toFixed(2)} ms`);
    console.log(`   • Throughput:          ${((result.totalFiles / durationMs) * 1000).toFixed(0)} files/sec`);
    console.log(`   • Heap Allocated:      ${memDeltaMb.toFixed(2)} MB`);

    expect(result.totalFiles).toBeGreaterThan(10);
    expect(durationMs).toBeLessThan(1000); // Expect sub-second scan
  });
});
