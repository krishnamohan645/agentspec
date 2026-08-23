export type LanguageType = 'typescript' | 'javascript' | 'unknown';

export type FrameworkType =
  | 'Next.js'
  | 'React'
  | 'Vue'
  | 'Svelte'
  | 'Express'
  | 'NestJS'
  | 'Fastify'
  | 'Koa'
  | 'Node.js'
  | 'Vite'
  | 'Unknown';

export interface PackageManagerInfo {
  name: 'npm' | 'pnpm' | 'yarn' | 'bun' | 'unknown';
  lockfile?: string;
}

export interface PackageStackInfo {
  location: string; // e.g. "root" or "client/" or "server/"
  name?: string;
  frameworks: FrameworkType[];
  language: LanguageType;
}

export interface FrameworkInfo {
  frameworks: FrameworkType[];
  language: LanguageType;
  packageManager: PackageManagerInfo;
  isMonorepo: boolean;
  packages?: PackageStackInfo[];
  packageJson?: {
    name?: string;
    version?: string;
    description?: string;
    main?: string;
    scripts?: Record<string, string>;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  configsFound: string[];
}

export interface GitInfo {
  isGitRepo: boolean;
  branch?: string;
  headCommit?: {
    hash: string;
    message: string;
    author: string;
    date: string;
  };
  recentCommits: Array<{
    hash: string;
    message: string;
    date: string;
  }>;
  status: {
    modified: string[];
    created: string[];
    deleted: string[];
    staged: string[];
    isClean: boolean;
  };
}

export type SymbolKind =
  | 'function'
  | 'class'
  | 'interface'
  | 'type'
  | 'enum'
  | 'variable'
  | 'constant';

export interface ParameterInfo {
  name: string;
  type: string;
  isOptional: boolean;
  defaultValue?: string;
}

export interface ExportedSymbol {
  name: string;
  kind: SymbolKind;
  signature?: string;
  isDefault: boolean;
  parameters?: ParameterInfo[];
  returnType?: string;
  documentation?: string;
  line: number;
}

export interface FileAstInfo {
  filePath: string;
  exports: ExportedSymbol[];
  imports: Array<{
    moduleSpecifier: string;
    namedImports: string[];
    defaultImport?: string;
    namespaceImport?: string;
    isTypeOnly: boolean;
  }>;
  loc: number;
}

export interface FileNode {
  path: string; // relative to root
  absolutePath: string;
  sizeBytes: number;
  extension: string;
  isBinary: boolean;
}

export interface ImportGraphEdge {
  from: string; // relative path
  to: string;   // relative path or external module
  isExternal: boolean;
}

export interface ImportGraph {
  nodes: string[]; // relative file paths
  edges: ImportGraphEdge[];
  dependencies: Record<string, string[]>; // file -> files it imports
  dependents: Record<string, string[]>;   // file -> files that import it
  centralHubs: Array<{ path: string; incomingCount: number; outgoingCount: number }>;
}

export interface ScanOptions {
  cwd?: string;
  maxDepth?: number;
  includeAst?: boolean;
  includeGit?: boolean;
  includeGraph?: boolean;
  ignorePatterns?: string[];
  maxFiles?: number;
}

export interface ScanResult {
  rootPath: string;
  scannedAt: string;
  totalFiles: number;
  totalSizeBytes: number;
  sensitiveFilesExcludedCount?: number;
  files: FileNode[];
  frameworkInfo: FrameworkInfo;
  gitInfo?: GitInfo;
  astInfo: Record<string, FileAstInfo>; // relative path -> AST info
  importGraph?: ImportGraph;
}
