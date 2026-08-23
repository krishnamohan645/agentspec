import fs from 'node:fs';
import path from 'node:path';
import { FrameworkInfo, FrameworkType, LanguageType, PackageManagerInfo, PackageStackInfo } from '../../types/index.js';
import { normalizePath } from '../../utils/path-utils.js';

interface ParsedPkg {
  name?: string;
  frameworks: FrameworkType[];
  language: LanguageType;
  rawJson?: any;
}

function parseDependenciesAndFrameworks(packageJsonPath: string, dirPath: string): ParsedPkg | null {
  if (!fs.existsSync(packageJsonPath)) return null;

  try {
    const raw = fs.readFileSync(packageJsonPath, 'utf8');
    const parsed = JSON.parse(raw);
    const frameworks: Set<FrameworkType> = new Set();
    let language: LanguageType = 'javascript';

    const allDeps = {
      ...(parsed.dependencies || {}),
      ...(parsed.devDependencies || {}),
    };

    if (allDeps['next']) frameworks.add('Next.js');
    if (allDeps['react'] || allDeps['react-dom']) frameworks.add('React');
    if (allDeps['vue']) frameworks.add('Vue');
    if (allDeps['svelte'] || allDeps['@sveltejs/kit']) frameworks.add('Svelte');
    if (allDeps['express']) frameworks.add('Express');
    if (allDeps['@nestjs/core']) frameworks.add('NestJS');
    if (allDeps['fastify']) frameworks.add('Fastify');
    if (allDeps['koa']) frameworks.add('Koa');
    if (allDeps['vite']) frameworks.add('Vite');

    if (
      allDeps['typescript'] ||
      fs.existsSync(path.join(dirPath, 'tsconfig.json'))
    ) {
      language = 'typescript';
    }

    if (frameworks.size === 0) {
      frameworks.add('Node.js');
    }

    return {
      name: parsed.name,
      frameworks: Array.from(frameworks),
      language,
      rawJson: parsed,
    };
  } catch {
    return null;
  }
}

export function detectFrameworks(rootDir: string): FrameworkInfo {
  const configsFound: string[] = [];
  const frameworksSet: Set<FrameworkType> = new Set();
  let language: LanguageType = 'javascript';
  let isMonorepo = false;
  const packages: PackageStackInfo[] = [];

  // Check configs in root
  const potentialConfigs = [
    'tsconfig.json',
    'jsconfig.json',
    'vite.config.ts',
    'vite.config.js',
    'next.config.js',
    'next.config.mjs',
    'next.config.ts',
    'svelte.config.js',
    'astro.config.mjs',
    'nest-cli.json',
    'tailwind.config.js',
    'tailwind.config.ts',
    'turbo.json',
    'lerna.json',
    'pnpm-workspace.yaml',
    'Dockerfile',
    'docker-compose.yml',
  ];

  for (const config of potentialConfigs) {
    if (fs.existsSync(path.join(rootDir, config))) {
      configsFound.push(config);
    }
  }

  if (configsFound.includes('tsconfig.json')) {
    language = 'typescript';
  }

  if (
    configsFound.includes('turbo.json') ||
    configsFound.includes('lerna.json') ||
    configsFound.includes('pnpm-workspace.yaml')
  ) {
    isMonorepo = true;
  }

  // Detect package manager
  const packageManager: PackageManagerInfo = {
    name: 'npm',
  };

  if (fs.existsSync(path.join(rootDir, 'pnpm-lock.yaml'))) {
    packageManager.name = 'pnpm';
    packageManager.lockfile = 'pnpm-lock.yaml';
  } else if (fs.existsSync(path.join(rootDir, 'yarn.lock'))) {
    packageManager.name = 'yarn';
    packageManager.lockfile = 'yarn.lock';
  } else if (
    fs.existsSync(path.join(rootDir, 'bun.lockb')) ||
    fs.existsSync(path.join(rootDir, 'bun.lock'))
  ) {
    packageManager.name = 'bun';
    packageManager.lockfile = 'bun.lockb';
  } else if (fs.existsSync(path.join(rootDir, 'package-lock.json'))) {
    packageManager.name = 'npm';
    packageManager.lockfile = 'package-lock.json';
  }

  // 1. Root package.json check
  const rootPackageJsonPath = path.join(rootDir, 'package.json');
  const rootPkg = parseDependenciesAndFrameworks(rootPackageJsonPath, rootDir);

  let rootPackageJsonData: FrameworkInfo['packageJson'] = undefined;
  if (rootPkg) {
    rootPackageJsonData = {
      name: rootPkg.rawJson.name,
      version: rootPkg.rawJson.version,
      description: rootPkg.rawJson.description,
      main: rootPkg.rawJson.main,
      scripts: rootPkg.rawJson.scripts,
      dependencies: rootPkg.rawJson.dependencies,
      devDependencies: rootPkg.rawJson.devDependencies,
    };

    if (rootPkg.language === 'typescript') {
      language = 'typescript';
    }

    for (const f of rootPkg.frameworks) {
      if (f !== 'Node.js' || Object.keys(rootPkg.rawJson.dependencies || {}).length > 0) {
        frameworksSet.add(f);
      }
    }
  }

  // 2. Scan immediate subdirectories & packages/*, apps/* for multi-package / monorepo layouts
  try {
    const entries = fs.readdirSync(rootDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'build' || entry.name === 'coverage' || entry.name === 'tests' || entry.name === 'test') {
        continue;
      }

      const subDirPath = path.join(rootDir, entry.name);
      const subPkgPath = path.join(subDirPath, 'package.json');

      if (fs.existsSync(subPkgPath)) {
        const subPkg = parseDependenciesAndFrameworks(subPkgPath, subDirPath);
        if (subPkg) {
          isMonorepo = true;
          packages.push({
            location: `${entry.name}/`,
            name: subPkg.name,
            frameworks: subPkg.frameworks,
            language: subPkg.language,
          });

          for (const f of subPkg.frameworks) {
            frameworksSet.add(f);
          }
          if (subPkg.language === 'typescript') {
            language = 'typescript';
          }
        }
      } else if (entry.name === 'packages' || entry.name === 'apps' || entry.name === 'services') {
        // Scan one more level inside packages/, apps/, services/
        try {
          const nestedEntries = fs.readdirSync(subDirPath, { withFileTypes: true });
          for (const nested of nestedEntries) {
            if (nested.isDirectory()) {
              const nestedDirPath = path.join(subDirPath, nested.name);
              const nestedPkgPath = path.join(nestedDirPath, 'package.json');
              const nestedPkg = parseDependenciesAndFrameworks(nestedPkgPath, nestedDirPath);
              if (nestedPkg) {
                isMonorepo = true;
                packages.push({
                  location: `${entry.name}/${nested.name}/`,
                  name: nestedPkg.name,
                  frameworks: nestedPkg.frameworks,
                  language: nestedPkg.language,
                });

                for (const f of nestedPkg.frameworks) {
                  frameworksSet.add(f);
                }
                if (nestedPkg.language === 'typescript') {
                  language = 'typescript';
                }
              }
            }
          }
        } catch {
          // ignore nested read error
        }
      }
    }
  } catch {
    // ignore read error
  }

  if (frameworksSet.size === 0) {
    if (rootPkg) {
      frameworksSet.add('Node.js');
    } else {
      frameworksSet.add('Unknown');
    }
  }

  return {
    frameworks: Array.from(frameworksSet),
    language,
    packageManager,
    isMonorepo,
    packages: packages.length > 0 ? packages : undefined,
    packageJson: rootPackageJsonData,
    configsFound,
  };
}
