import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { scanRepository } from '../src/core/scanner/index.js';
import { parseFileSymbols } from '../src/core/ast/symbol-extractor.js';
import { detectFrameworks } from '../src/core/detector/framework-detector.js';
import { generateMarkdownBundle } from '../src/core/bundler/markdown-bundler.js';

describe('CommonJS Export Detection', () => {
  it('should detect module.exports = { login, register, logout } with resolved signatures', () => {
    const filePath = path.resolve('tests/fixtures/sample-monorepo/server/src/controllers/authController.js');
    const ast = parseFileSymbols(filePath);

    expect(ast).not.toBeNull();
    if (!ast) return;

    const exportNames = ast.exports.map(e => e.name);
    expect(exportNames).toContain('login');
    expect(exportNames).toContain('register');
    expect(exportNames).toContain('logout');

    const loginExp = ast.exports.find(e => e.name === 'login');
    expect(loginExp?.kind).toBe('function');
    expect(loginExp?.signature).toContain('function login(req, res)');
    expect(loginExp?.documentation).toBe('Handle user authentication');

    const logoutExp = ast.exports.find(e => e.name === 'logout');
    expect(logoutExp?.kind).toBe('function');
    expect(logoutExp?.signature).toContain('function logout(req, res)');
  });

  it('should detect module.exports = SomeClass as a default-equivalent class export', () => {
    const filePath = path.resolve('tests/fixtures/sample-monorepo/server/src/services/userService.js');
    const ast = parseFileSymbols(filePath);

    expect(ast).not.toBeNull();
    if (!ast) return;

    const classExport = ast.exports.find(e => e.name === 'UserService' || e.name === 'default');
    expect(classExport).toBeDefined();
    expect(classExport?.kind).toBe('class');
    expect(classExport?.signature).toBe('class UserService');
    expect(classExport?.isDefault).toBe(true);
  });

  it('should detect exports.requireAuth and exports.ADMIN_ROLE', () => {
    const filePath = path.resolve('tests/fixtures/sample-monorepo/server/src/middleware/auth.js');
    const ast = parseFileSymbols(filePath);

    expect(ast).not.toBeNull();
    if (!ast) return;

    const exportNames = ast.exports.map(e => e.name);
    expect(exportNames).toContain('requireAuth');
    expect(exportNames).toContain('ADMIN_ROLE');

    const authExp = ast.exports.find(e => e.name === 'requireAuth');
    expect(authExp?.kind).toBe('function');
    expect(authExp?.signature).toContain('function requireAuth(req, res, next)');
    expect(authExp?.documentation).toBe('Require valid JWT header');
  });

  it('should extract CommonJS require() dependencies', () => {
    const filePath = path.resolve('tests/fixtures/sample-monorepo/server/src/index.js');
    const ast = parseFileSymbols(filePath);

    expect(ast).not.toBeNull();
    if (!ast) return;

    const moduleSpecs = ast.imports.map(i => i.moduleSpecifier);
    expect(moduleSpecs).toContain('express');
    expect(moduleSpecs).toContain('./controllers/authController.js');
    expect(moduleSpecs).toContain('./middleware/auth.js');
  });
});

describe('Monorepo Framework Detection & Security Exclusions', () => {
  it('should detect both React (client/) and Express (server/) in a monorepo', () => {
    const monorepoRoot = path.resolve('tests/fixtures/sample-monorepo');
    const frameworkInfo = detectFrameworks(monorepoRoot);

    expect(frameworkInfo.isMonorepo).toBe(true);
    expect(frameworkInfo.frameworks).toContain('React');
    expect(frameworkInfo.frameworks).toContain('Express');
    expect(frameworkInfo.packages).toBeDefined();
    expect(frameworkInfo.packages?.length).toBe(2);

    const clientPkg = frameworkInfo.packages?.find(p => p.location.startsWith('client'));
    expect(clientPkg?.frameworks).toContain('React');

    const serverPkg = frameworkInfo.packages?.find(p => p.location.startsWith('server'));
    expect(serverPkg?.frameworks).toContain('Express');
  });

  it('should exclude .env, serviceAccountKey.json, and uploads/ from scan results', async () => {
    const monorepoRoot = path.resolve('tests/fixtures/sample-monorepo');
    const scanResult = await scanRepository(monorepoRoot);

    const scannedPaths = scanResult.files.map(f => f.path);

    // Should NOT contain sensitive or runtime files
    expect(scannedPaths.some(p => p.includes('.env'))).toBe(false);
    expect(scannedPaths.some(p => p.includes('serviceAccountKey.json'))).toBe(false);
    expect(scannedPaths.some(p => p.includes('uploads'))).toBe(false);

    // Should track excluded sensitive count
    expect(scanResult.sensitiveFilesExcludedCount).toBeGreaterThanOrEqual(2);

    // Should contain client & server source files
    expect(scannedPaths).toContain('client/src/App.tsx');
    expect(scannedPaths).toContain('server/src/controllers/authController.js');

    // Markdown bundle verification
    const bundle = generateMarkdownBundle(scanResult);
    expect(bundle).toContain('**Monorepo**: Yes');
    expect(bundle).toContain('client/');
    expect(bundle).toContain('server/');
    expect(bundle).toContain('**Sensitive Files Blocked**:');
    expect(bundle).not.toContain('super_secret_jwt_key');
  });
});
