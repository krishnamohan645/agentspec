import fs from 'node:fs';
import path from 'node:path';
import ignore from 'ignore';
import { FileNode, ScanOptions } from '../../types/index.js';
import { normalizePath, isBinaryFile } from '../../utils/path-utils.js';

export const SENSITIVE_PATTERNS = [
  '*serviceAccount*.json',
  '*.pem',
  '*.key',
  '*credentials*',
  '*.env*',
  '.env',
  '.env.*',
  'firebase-adminsdk*',
  '*secret*',
  'id_rsa*',
  'id_ed25519*',
];

export const RUNTIME_AND_BUILD_IGNORES = [
  'node_modules',
  'node_modules/**',
  'uploads',
  'uploads/**',
  'dist',
  'dist/**',
  'build',
  'build/**',
  'out',
  'out/**',
  'temp',
  'temp/**',
  'tmp',
  'tmp/**',
  'coverage',
  'coverage/**',
  '.nyc_output',
  '.next',
  '.next/**',
  '.nuxt',
  '.nuxt/**',
  '.svelte-kit',
  '.svelte-kit/**',
  '.output',
  '.output/**',
  '.turbo',
  '.cache',
  '*.log',
  '*.tsbuildinfo',
  '.git',
  '.idea',
  '.vscode',
  '.DS_Store',
  'Thumbs.db',
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lockb',
  'bun.lock',
  '*.min.js',
  '*.min.css',
  '*.bundle.js',
  '*.map',
  '*.d.ts.map',
  // AgentSpec generated bundles and artifacts
  'agentspec-context.md',
  'agentspec-context.json',
  '*-context.md',
  '*-context.json',
  '*.context.md',
  '*.context.json',
  '.agentspec',
  '.agentspec/**',
];

export interface WalkResult {
  files: FileNode[];
  sensitiveFilesExcludedCount: number;
}

export async function walkFilesystemDetailed(
  rootDir: string,
  options: ScanOptions = {}
): Promise<WalkResult> {
  const ig = ignore();
  ig.add(RUNTIME_AND_BUILD_IGNORES);

  // Sensitive filter
  const sensitiveIg = ignore();
  sensitiveIg.add(SENSITIVE_PATTERNS);

  // Add custom ignore patterns from options
  if (options.ignorePatterns && options.ignorePatterns.length > 0) {
    ig.add(options.ignorePatterns);
  }

  // Check for .gitignore in root
  const gitignorePath = path.join(rootDir, '.gitignore');
  if (fs.existsSync(gitignorePath)) {
    try {
      const gitignoreContent = fs.readFileSync(gitignorePath, 'utf8');
      ig.add(gitignoreContent);
    } catch {
      // ignore read error
    }
  }

  // Check for .agentspecignore
  const agentspecIgnorePath = path.join(rootDir, '.agentspecignore');
  if (fs.existsSync(agentspecIgnorePath)) {
    try {
      const customIgnore = fs.readFileSync(agentspecIgnorePath, 'utf8');
      ig.add(customIgnore);
    } catch {
      // ignore read error
    }
  }

  const results: FileNode[] = [];
  let sensitiveFilesExcludedCount = 0;
  const maxDepth = options.maxDepth ?? 15;
  const maxFiles = options.maxFiles ?? 2000;

  function traverse(currentDir: string, currentDepth: number) {
    if (currentDepth > maxDepth || results.length >= maxFiles) {
      return;
    }

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(currentDir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (results.length >= maxFiles) break;

      const fullPath = path.join(currentDir, entry.name);
      const relativePath = normalizePath(path.relative(rootDir, fullPath));

      if (!relativePath || relativePath === '.') continue;

      const fileName = entry.name;
      const testPath = entry.isDirectory() ? `${relativePath}/` : relativePath;

      // 1. Check if matches sensitive blocklist
      if (sensitiveIg.ignores(fileName) || sensitiveIg.ignores(testPath)) {
        sensitiveFilesExcludedCount++;
        continue;
      }

      // 2. Check if matches standard runtime/build ignores & .gitignore
      if (ig.ignores(testPath) || ig.ignores(fileName)) {
        continue;
      }

      if (entry.isDirectory()) {
        traverse(fullPath, currentDepth + 1);
      } else if (entry.isFile()) {
        // Exclude binary media/archives from the file tree listing itself
        if (isBinaryFile(fullPath)) {
          continue;
        }

        try {
          const stats = fs.statSync(fullPath);
          const ext = path.extname(entry.name).toLowerCase();
          results.push({
            path: relativePath,
            absolutePath: fullPath,
            sizeBytes: stats.size,
            extension: ext,
            isBinary: false,
          });
        } catch {
          // ignore unreadable files
        }
      }
    }
  }

  traverse(rootDir, 0);
  return {
    files: results.sort((a, b) => a.path.localeCompare(b.path)),
    sensitiveFilesExcludedCount,
  };
}

export async function walkFilesystem(
  rootDir: string,
  options: ScanOptions = {}
): Promise<FileNode[]> {
  const result = await walkFilesystemDetailed(rootDir, options);
  return result.files;
}
