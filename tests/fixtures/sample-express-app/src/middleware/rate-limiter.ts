import { Request, Response, NextFunction } from 'express';

export interface RateLimitOptions {
  windowMs?: number;
  maxRequests: number;
}

export function rateLimiter(options: RateLimitOptions) {
  const windowMs = options.windowMs ?? 60000;
  const requests = new Map<string, number>();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || 'unknown';
    const current = requests.get(ip) || 0;
    if (current >= options.maxRequests) {
      res.status(429).json({ error: 'Too many requests' });
      return;
    }
    requests.set(ip, current + 1);
    next();
  };
}
