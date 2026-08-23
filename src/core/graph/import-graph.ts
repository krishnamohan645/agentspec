import fs from 'node:fs';
import path from 'node:path';
import { FileAstInfo, FileNode, ImportGraph, ImportGraphEdge } from '../../types/index.js';
import { normalizePath } from '../../utils/path-utils.js';

export function buildImportGraph(
  rootDir: string,
  files: FileNode[],
  astMap: Record<string, FileAstInfo>
): ImportGraph {
  const fileSet = new Set(files.map(f => f.path));
  const nodes = Array.from(fileSet);
  const edges: ImportGraphEdge[] = [];
  const dependencies: Record<string, string[]> = {};
  const dependents: Record<string, string[]> = {};

  for (const node of nodes) {
    dependencies[node] = [];
    dependents[node] = [];
  }

  for (const [filePath, ast] of Object.entries(astMap)) {
    const fileDir = path.dirname(filePath);

    for (const imp of ast.imports) {
      const spec = imp.moduleSpecifier;

      if (spec.startsWith('.')) {
        // Relative import
        const resolved = resolveRelativeImport(rootDir, fileDir, spec, fileSet);
        if (resolved) {
          edges.push({ from: filePath, to: resolved, isExternal: false });
          if (!dependencies[filePath]) dependencies[filePath] = [];
          if (!dependencies[filePath].includes(resolved)) {
            dependencies[filePath].push(resolved);
          }

          if (!dependents[resolved]) dependents[resolved] = [];
          if (!dependents[resolved].includes(filePath)) {
            dependents[resolved].push(filePath);
          }
        }
      } else {
        // External import or path alias
        edges.push({ from: filePath, to: spec, isExternal: true });
      }
    }
  }

  // Calculate central hubs
  const centralHubs = nodes
    .map(n => ({
      path: n,
      incomingCount: dependents[n]?.length || 0,
      outgoingCount: dependencies[n]?.length || 0,
    }))
    .filter(h => h.incomingCount > 0 || h.outgoingCount > 0)
    .sort((a, b) => (b.incomingCount + b.outgoingCount) - (a.incomingCount + a.outgoingCount))
    .slice(0, 10);

  return {
    nodes,
    edges,
    dependencies,
    dependents,
    centralHubs,
  };
}

function resolveRelativeImport(
  rootDir: string,
  fromDir: string,
  specifier: string,
  fileSet: Set<string>
): string | null {
  const targetPath = normalizePath(path.normalize(path.join(fromDir, specifier)));

  // Try direct match
  if (fileSet.has(targetPath)) return targetPath;

  // Try extensions
  const extensions = ['.ts', '.tsx', '.js', '.jsx', '.d.ts', '.mjs', '.cjs'];
  for (const ext of extensions) {
    const candidate = `${targetPath}${ext}`;
    if (fileSet.has(candidate)) return candidate;
  }

  // If specifier has .js extension (ESM style), try swapping to .ts / .tsx
  if (targetPath.endsWith('.js')) {
    const base = targetPath.slice(0, -3);
    if (fileSet.has(`${base}.ts`)) return `${base}.ts`;
    if (fileSet.has(`${base}.tsx`)) return `${base}.tsx`;
  }

  // Try directory index
  for (const ext of extensions) {
    const candidate = normalizePath(path.join(targetPath, `index${ext}`));
    if (fileSet.has(candidate)) return candidate;
  }

  return null;
}
