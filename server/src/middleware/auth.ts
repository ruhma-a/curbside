import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthUser {
  userId: string;
  email: string;
}

export interface AuthRequest<P = Record<string, string>> extends Request<P> {
  user?: AuthUser;
}

/**
 * Stateless JWT check: every protected request must carry
 * `Authorization: Bearer <token>`. No server-side session is kept.
 */
export const authenticateToken = (req: AuthRequest<any>, res: Response, next: NextFunction): void => {
  const authHeader = req.headers['authorization'];
  const [scheme, token] = (authHeader ?? '').split(' ');

  if (scheme !== 'Bearer' || !token) {
    res.status(401).json({ error: 'Access token required' });
    return;
  }

  try {
    const secret = process.env.JWT_SECRET as string;
    const decoded = jwt.verify(token, secret) as AuthUser;
    req.user = { userId: decoded.userId, email: decoded.email };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
};
