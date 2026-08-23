import { Command } from 'commander';
import { registerScanCommand } from './commands/scan.js';

const program = new Command();

program
  .name('agentspec')
  .description('A CLI compiler that turns developer intent into scoped, verified AI-agent instructions')
  .version('0.1.0');

// Register subcommands
registerScanCommand(program);

program.parse(process.argv);
