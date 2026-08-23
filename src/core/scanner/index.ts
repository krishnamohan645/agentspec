import path from 'node:path';
import { FileAstInfo, ScanOptions, ScanResult } from '../../types/index.js';
import { walkFilesystemDetailed } from './file-walker.js';
import { detectFrameworks } from '../detector/framework-detector.js';
import { extractGitInfo } from '../git/git-info.js';
import { isCodeFile, parseFileSymbols } from '../ast/symbol-extractor.js';
import { buildImportGraph } from '../graph/import-graph.js';

export async function scanRepository(
  targetDir: string,
  options: ScanOptions = {}
): Promise<ScanResult> {
  const rootPath = path.resolve(targetDir);

  // 1. Scan filesystem with sensitive exclusion tracking
  const { files, sensitiveFilesExcludedCount } = await walkFilesystemDetailed(rootPath, options);

  let totalSizeBytes = 0;
  for (const file of files) {
    totalSizeBytes += file.sizeBytes;
  }

  // 2. Detect frameworks & stack (including monorepos & subpackages)
  const frameworkInfo = detectFrameworks(rootPath);

  // 3. Extract Git metadata
  let gitInfo = undefined;
  if (options.includeGit !== false) {
    gitInfo = await extractGitInfo(rootPath);
  }

  // 4. Extract AST Symbols (ESM + CommonJS)
  const astInfo: Record<string, FileAstInfo> = {};
  if (options.includeAst !== false) {
    for (const file of files) {
      if (isCodeFile(file.absolutePath)) {
        const parsed = parseFileSymbols(file.absolutePath);
        if (parsed) {
          astInfo[file.path] = parsed;
        }
      }
    }
  }

  // 5. Build Import Graph
  let importGraph = undefined;
  if (options.includeGraph !== false) {
    importGraph = buildImportGraph(rootPath, files, astInfo);
  }

  return {
    rootPath,
    scannedAt: new Date().toISOString(),
    totalFiles: files.length,
    totalSizeBytes,
    sensitiveFilesExcludedCount,
    files,
    frameworkInfo,
    gitInfo,
    astInfo,
    importGraph,
  };
}
