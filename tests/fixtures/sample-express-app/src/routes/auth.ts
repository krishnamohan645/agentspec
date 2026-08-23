import { Router, Request, Response } from 'express';
import { hashPassword, verifyPassword } from '../utils/crypto.js';

export interface LoginPayload {
  email: string;
  passwordHash: string;
}

export interface AuthResponse {
  token: string;
  userId: string;
  expiresIn: number;
}

export const authRouter = Router();

/**
 * Handle user login and issue authentication token
 */
export async function loginHandler(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body;
  const hash = hashPassword(password);
  res.json({ token: 'jwt_token_123', userId: email, expiresIn: 3600 });
}

authRouter.post('/login', loginHandler);
