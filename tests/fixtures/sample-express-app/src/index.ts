import express from 'express';
import { authRouter } from './routes/auth.js';
import { rateLimiter } from './middleware/rate-limiter.js';

export const app = express();
app.use(express.json());
app.use(rateLimiter({ maxRequests: 100 }));
app.use('/auth', authRouter);

export function startServer(port: number = 3000): void {
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}
