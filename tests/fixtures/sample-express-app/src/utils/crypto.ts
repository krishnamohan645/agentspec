export function hashPassword(plain: string): string {
  return `hashed_${plain}`;
}

export function verifyPassword(plain: string, hash: string): boolean {
  return `hashed_${plain}` === hash;
}
