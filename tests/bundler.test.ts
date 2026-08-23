import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { scanRepository } from '../src/core/scanner/index.js';
import { generateMarkdownBundle } from '../src/core/bundler/markdown-bundler.js';

describe('Markdown Context Bundler', () => {
  it('should generate a comprehensive, structured markdown context bundle', async () => {
    const root = path.resolve('.');
    const scanResult = await scanRepository(root);
    const bundle = generateMarkdownBundle(scanResult);

    expect(bundle).toContain('# AgentSpec Repo Context: `agentspec`');
    expect(bundle).toContain('## 1. Environment & Stack');
    expect(bundle).toContain('## 3. File Structure');
    expect(bundle).toContain('## 4. Module Exports & Signatures');
    expect(bundle).toContain('Estimated Context Size:');
  });
});
