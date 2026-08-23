import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { walkFilesystem } from '../src/core/scanner/file-walker.js';
import { parseFileSymbols } from '../src/core/ast/symbol-extractor.js';
import { buildImportGraph } from '../src/core/graph/import-graph.js';
import { FileAstInfo } from '../src/types/index.js';

describe('Import & Dependency Graph', () => {
  it('should map dependencies between modules', async () => {
    const root = path.resolve('.');
    const files = await walkFilesystem(root);
    const astMap: Record<string, FileAstInfo> = {};

    for (const f of files) {
      if (f.path.endsWith('.ts')) {
        const parsed = parseFileSymbols(f.absolutePath);
        if (parsed) {
          astMap[f.path] = parsed;
        }
      }
    }

    const graph = buildImportGraph(root, files, astMap);
    expect(graph.nodes.length).toBeGreaterThan(0);
    expect(graph.edges.length).toBeGreaterThan(0);

    // src/index.ts should import src/types/index.ts (or re-export)
    expect(graph.dependencies['src/index.ts']).toBeDefined();
  });
});
