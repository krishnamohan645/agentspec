import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { scanRepository } from '../src/core/scanner/index.js';
import { generateMarkdownBundle } from '../src/core/bundler/markdown-bundler.js';

describe('Real Repository Fixture Scans', () => {
  it('should accurately scan and model the Express service fixture', async () => {
    const fixturePath = path.resolve('tests/fixtures/sample-express-app');
    const result = await scanRepository(fixturePath);

    // Framework detection
    expect(result.frameworkInfo.frameworks).toContain('Express');
    expect(result.frameworkInfo.packageJson?.name).toBe('sample-express-service');

    // AST Exports
    const authRouteAst = result.astInfo['src/routes/auth.ts'];
    expect(authRouteAst).toBeDefined();
    const exportNames = authRouteAst.exports.map(e => e.name);
    expect(exportNames).toContain('authRouter');
    expect(exportNames).toContain('loginHandler');
    expect(exportNames).toContain('LoginPayload');
    expect(exportNames).toContain('AuthResponse');

    // Import graph
    expect(result.importGraph).toBeDefined();
    expect(result.importGraph?.dependencies['src/index.ts']).toContain('src/routes/auth.ts');
    expect(result.importGraph?.dependencies['src/index.ts']).toContain('src/middleware/rate-limiter.ts');

    // Markdown bundle output
    const bundle = generateMarkdownBundle(result);
    expect(bundle).toContain('# AgentSpec Repo Context: `sample-express-service`');
    expect(bundle).toContain('Express');
    expect(bundle).toContain('function loginHandler');
  });

  it('should accurately scan and model the React dashboard fixture', async () => {
    const fixturePath = path.resolve('tests/fixtures/sample-react-app');
    const result = await scanRepository(fixturePath);

    // Framework detection
    expect(result.frameworkInfo.frameworks).toContain('React');
    expect(result.frameworkInfo.packageJson?.name).toBe('sample-react-dashboard');

    // AST exports
    const buttonAst = result.astInfo['src/components/Button.tsx'];
    expect(buttonAst).toBeDefined();
    expect(buttonAst.exports.map(e => e.name)).toContain('Button');
    expect(buttonAst.exports.map(e => e.name)).toContain('ButtonProps');

    const appAst = result.astInfo['src/App.tsx'];
    expect(appAst).toBeDefined();
    expect(appAst.exports.map(e => e.name)).toContain('App');
  });

  it('should gracefully handle broken syntax files without crashing', async () => {
    const fixturePath = path.resolve('tests/fixtures/sample-broken-files');
    const result = await scanRepository(fixturePath);

    expect(result.totalFiles).toBeGreaterThan(0);
    expect(result.astInfo['broken.ts']).toBeDefined();
  });
});
