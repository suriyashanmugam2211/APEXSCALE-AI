import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import type { ProfileRecord, UserRole } from './types.ts';

const SESSION_COOKIE_NAME = 'apexscale_session';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

// In-memory fallback key when SESSION_SECRET is unset (never hardcoded literal secret)
const SIGNING_KEY = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

export interface AuthSessionPayload {
  userId: string;
  email: string;
  role: UserRole;
  businessId?: string;
  exp: number;
}

export interface AuthedRequest extends Request {
  auth?: AuthSessionPayload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function base64UrlDecode(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

export function signSessionToken(payload: Omit<AuthSessionPayload, 'exp'>): string {
  const full: AuthSessionPayload = { ...payload, exp: Date.now() + TOKEN_TTL_MS };
  const encoded = base64UrlEncode(JSON.stringify(full));
  const sig = crypto.createHmac('sha256', SIGNING_KEY).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): AuthSessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expected = crypto.createHmac('sha256', SIGNING_KEY).update(encoded).digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(base64UrlDecode(encoded)) as AuthSessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: TOKEN_TTL_MS,
    path: '/',
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }
  return null;
}

export function attachAuthIfPresent(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (token) {
    const verified = verifySessionToken(token);
    if (verified) req.auth = verified;
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.auth = verified;
  next();
}

export function requireBusiness(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (!req.auth?.businessId) {
      res.status(403).json({ error: 'No active business workspace associated with this account.' });
      return;
    }
    next();
  });
}

export function sanitizeProfile(profile: ProfileRecord) {
  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.fullName,
    phone: profile.phone,
    role: profile.role,
    avatarUrl: profile.avatarUrl,
    preferredLanguage: profile.preferredLanguage,
    createdAt: profile.createdAt,
    updatedAt: profile.updatedAt,
  };
}

// Simple CSRF guard for cookie-authenticated mutations
export function verifyMutationOrigin(req: Request, res: Response, next: NextFunction): void {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    next();
    return;
  }
  // Allow Bearer-authenticated requests directly
  if (req.headers.authorization?.startsWith('Bearer ')) {
    next();
    return;
  }
  // Allow custom header CSRF defense
  if (req.headers['x-requested-with']) {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (!origin) {
    next();
    return;
  }
  try {
    const parsedOrigin = new URL(origin);
    if (host && parsedOrigin.host === host.split(',')[0].trim()) {
      next();
      return;
    }
  } catch {
    // invalid origin
  }
  res.status(403).json({ error: 'Origin verification failed.' });
}
