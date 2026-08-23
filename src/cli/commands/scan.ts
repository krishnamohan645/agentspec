import fs from 'node:fs';
import path from 'node:path';
import { Command } from 'commander';
import ora from 'ora';
import pc from 'picocolors';
import { scanRepository } from '../../core/scanner/index.js';
import { generateMarkdownBundle } from '../../core/bundler/markdown-bundler.js';
import { formatBytes } from '../../utils/path-utils.js';

interface ScanCommandOptions {
  output?: string;
  json?: boolean;
  detail?: 'low' | 'medium' | 'high';
  git?: boolean;
  ast?: boolean;
  graph?: boolean;
  depth?: string;
  stdout?: boolean;
}

export function registerScanCommand(program: Command) {
  program
    .command('scan [targetDir]')
    .description('Scan a repository and generate a high-signal AI Context Bundle')
    .option('-o, --output <file>', 'Save the generated context bundle to a file')
    .option('--json', 'Output raw scan metadata as JSON instead of Markdown')
    .option('--detail <level>', 'Level of detail in AST exports: low, medium, high', 'high')
    .option('--no-git', 'Disable Git history and diff extraction')
    .option('--no-ast', 'Disable TypeScript/JavaScript AST symbol extraction')
    .option('--no-graph', 'Disable import dependency graph generation')
    .option('-d, --depth <number>', 'Maximum directory traversal depth', '15')
    .option('--stdout', 'Print markdown bundle directly to stdout')
    .action(async (targetDir = '.', opts: ScanCommandOptions) => {
      const resolvedDir = path.resolve(process.cwd(), targetDir);
      const isRawOutput = Boolean(opts.stdout || opts.json);
      const isJson = Boolean(opts.json);

      if (!fs.existsSync(resolvedDir)) {
        console.error(pc.red(`✖ Error: Target directory does not exist: `) + pc.bold(resolvedDir));
        process.exit(1);
      }

      if (!fs.statSync(resolvedDir).isDirectory()) {
        console.error(pc.red(`✖ Error: Target path is not a directory: `) + pc.bold(resolvedDir));
        process.exit(1);
      }

      if (!isRawOutput) {
        console.log(pc.bold(pc.cyan('\n🔍 AgentSpec Repo Intelligence Scanner (v0.1)')));
        console.log(pc.dim(`Target directory: ${resolvedDir}\n`));
      }

      const spinner = isRawOutput ? null : ora('Analyzing repository structure and symbols...').start();

      try {
        const scanResult = await scanRepository(resolvedDir, {
          includeGit: opts.git,
          includeAst: opts.ast,
          includeGraph: opts.graph,
          maxDepth: opts.depth ? parseInt(opts.depth, 10) : 15,
        });

        if (spinner) {
          spinner.succeed(
            `Scanned ${pc.bold(pc.green(scanResult.totalFiles))} files (${formatBytes(scanResult.totalSizeBytes)})`
          );
        }

        let outputContent = '';
        if (isJson) {
          outputContent = JSON.stringify(scanResult, null, 2);
        } else {
          outputContent = generateMarkdownBundle(scanResult, {
            detailLevel: opts.detail,
            includeGit: opts.git,
            includeAst: opts.ast,
            includeGraph: opts.graph,
          });
        }

        // Handle output writing
        if (opts.output) {
          const outputPath = path.resolve(process.cwd(), opts.output);
          fs.writeFileSync(outputPath, outputContent, 'utf8');
          if (!isRawOutput) {
            console.log(pc.green(`✔ Saved to: `) + pc.bold(outputPath));
          }
        } else if (isRawOutput) {
          // If --json or --stdout was specified without -o, stream directly to stdout
          process.stdout.write(outputContent + '\n');
        } else {
          // Default human mode: Save to agentspec-context.md in current dir and show summary
          const defaultOutput = path.resolve(process.cwd(), 'agentspec-context.md');
          fs.writeFileSync(defaultOutput, outputContent, 'utf8');

          console.log('');
          console.log(pc.bold('📊 Summary:'));
          console.log(`  • Frameworks: ${pc.cyan(scanResult.frameworkInfo.frameworks.join(', ') || 'Node.js')}`);
          if (scanResult.frameworkInfo.packages && scanResult.frameworkInfo.packages.length > 0) {
            for (const p of scanResult.frameworkInfo.packages) {
              console.log(`    - ${pc.dim(p.location)} ${pc.cyan(p.frameworks.join(', '))} (${pc.dim(p.language)})`);
            }
          }
          console.log(`  • Language:   ${pc.cyan(scanResult.frameworkInfo.language)}`);
          console.log(`  • Package Mgr:${pc.cyan(scanResult.frameworkInfo.packageManager.name)}`);
          if (scanResult.gitInfo?.isGitRepo) {
            console.log(`  • Git Branch: ${pc.cyan(scanResult.gitInfo.branch || 'unknown')}`);
            console.log(`  • Git Status: ${scanResult.gitInfo.status.isClean ? pc.green('Clean') : pc.yellow('Uncommitted changes')}`);
          }
          console.log(`  • AST Modules:${pc.cyan(Object.keys(scanResult.astInfo).length)} parsed`);
          if (scanResult.sensitiveFilesExcludedCount && scanResult.sensitiveFilesExcludedCount > 0) {
            console.log(`  • Security:   ${pc.yellow(`${scanResult.sensitiveFilesExcludedCount} sensitive files excluded by default policy`)}`);
          }
          console.log('');
          console.log(pc.green('✔ Context bundle generated: ') + pc.bold(defaultOutput));
          console.log(pc.dim('  (You can paste this Markdown bundle directly into Claude Code, Cursor, or ChatGPT)'));
        }
      } catch (err: any) {
        if (spinner) {
          spinner.fail('Scan failed');
        }
        console.error(pc.red(`\nError: ${err.message || err}`));
        process.exit(1);
      }
    });
}
