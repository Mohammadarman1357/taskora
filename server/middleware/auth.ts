import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../config/constants.ts';
import { dataStore, type PublicUser } from '../services/dataStore.ts';
import { parseCookies, SESSION_COOKIE_NAME, verifySessionToken } from '../utils/jwt.ts';

declare global {
  namespace Express {
    interface Request {
      user?: PublicUser;
      authSource?: 'bearer' | 'cookie';
    }
  }
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function verifyCsrfForCookieAuth(req: Request): boolean {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) return true;
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') return true;

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    let token = '';
    let source: 'bearer' | 'cookie' = 'bearer';

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
      source = 'bearer';
    } else {
      const cookies = parseCookies(req);
      if (cookies[SESSION_COOKIE_NAME]) {
        token = cookies[SESSION_COOKIE_NAME];
        source = 'cookie';
      }
    }

    if (!token) {
      res.status(401).json({ message: 'Authentication required. Please sign in.' });
      return;
    }

    if (source === 'cookie' && !verifyCsrfForCookieAuth(req)) {
      res.status(403).json({ message: 'Forbidden cross-origin request.' });
      return;
    }

    const payload = verifySessionToken(token);
    // Always fetch authoritative user & role from database — never trust client or stale claims alone
    const freshUser = await dataStore.findUserById(payload.sub);
    if (!freshUser) {
      res.status(401).json({ message: 'Account no longer exists or session is invalid.' });
      return;
    }

    req.user = freshUser;
    req.authSource = source;
    next();
  } catch {
    res.status(401).json({ message: 'Session expired or invalid. Please sign in again.' });
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ message: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ message: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}

export const requireWorker = requireRole('worker');
export const requireBuyer = requireRole('buyer');
export const requireAdmin = requireRole('admin');
