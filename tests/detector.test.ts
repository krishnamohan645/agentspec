import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { detectFrameworks } from '../src/core/detector/framework-detector.js';

describe('Framework & Stack Detector', () => {
  it('should accurately detect TypeScript and configuration files in the repo', () => {
    const root = path.resolve('.');
    const info = detectFrameworks(root);

    expect(info.language).toBe('typescript');
    expect(info.packageManager.name).toBe('npm');
    expect(info.configsFound).toContain('tsconfig.json');
    expect(info.packageJson?.name).toBe('agentspec');
  });
});
