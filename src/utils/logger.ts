import pc from 'picocolors';

export const logger = {
  info: (msg: string) => console.log(pc.blue('ℹ ') + msg),
  success: (msg: string) => console.log(pc.green('✔ ') + msg),
  warn: (msg: string) => console.log(pc.yellow('⚠ ') + msg),
  error: (msg: string) => console.error(pc.red('✖ ') + msg),
  dim: (msg: string) => console.log(pc.dim(msg)),
  bold: (msg: string) => pc.bold(msg),
  cyan: (msg: string) => pc.cyan(msg),
  green: (msg: string) => pc.green(msg),
  yellow: (msg: string) => pc.yellow(msg),
  magenta: (msg: string) => pc.magenta(msg),
};
