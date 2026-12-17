import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type {
  Department,
  UserAccountRole,
  WorkspaceTrack,
} from '../../src/types/campuspilot.ts';

export interface AuthenticatedSessionClaims {
  sessionId: string;
  email: string;
  name: string;
  accountRole: UserAccountRole;
  workspaceTrack: WorkspaceTrack;
  department: Department;
  permittedDepartments: Department[];
  issuedAt: number;
  expiresAt: number;
}

const DEFAULT_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

// Ephemeral CSPRNG secret fallback ensures tokens are uniquely signed per server instance
// without ever embedding static secrets in source control or configuration templates.
const RUNTIME_SIGNING_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : randomBytes(32).toString('hex');

const revokedSessionIds = new Set<string>();

function signPayload(encodedPayload: string): string {
  return createHmac('sha256', RUNTIME_SIGNING_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

export function issueSessionToken(
  claimsInput: Omit<AuthenticatedSessionClaims, 'sessionId' | 'issuedAt' | 'expiresAt'>,
  ttlMs = DEFAULT_SESSION_TTL_MS
): { token: string; claims: AuthenticatedSessionClaims } {
  const now = Date.now();
  const claims: AuthenticatedSessionClaims = {
    ...claimsInput,
    sessionId: randomBytes(16).toString('hex'),
    issuedAt: now,
    expiresAt: now + Math.max(1000, ttlMs),
  };

  const encodedPayload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const signature = signPayload(encodedPayload);
  return {
    token: `${encodedPayload}.${signature}`,
    claims,
  };
}

export function verifySessionToken(
  token: string | undefined | null
): AuthenticatedSessionClaims | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSignature] = parts;
  if (!encodedPayload || !providedSignature) return null;

  const expectedSignature = signPayload(encodedPayload);
  const providedBuf = Buffer.from(providedSignature, 'utf8');
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as AuthenticatedSessionClaims;

    if (
      !parsed ||
      typeof parsed.sessionId !== 'string' ||
      typeof parsed.expiresAt !== 'number' ||
      !Array.isArray(parsed.permittedDepartments)
    ) {
      return null;
    }

    if (Date.now() > parsed.expiresAt) return null;
    if (revokedSessionIds.has(parsed.sessionId)) return null;

    return parsed;
  } catch {
    return null;
  }
}

export function revokeSessionToken(token: string | undefined | null): boolean {
  const claims = verifySessionToken(token);
  if (!claims) return false;
  revokedSessionIds.add(claims.sessionId);
  return true;
}

export function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader || typeof authorizationHeader !== 'string') return null;
  const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}
