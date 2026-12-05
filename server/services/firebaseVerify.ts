import jwt from 'jsonwebtoken';

interface CachedCerts {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CachedCerts | null = null;
const GOOGLE_CERT_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }

  const res = await fetch(GOOGLE_CERT_URL);
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase verification certificates');
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const match = cacheControl.match(/max-age=(\d+)/);
  const maxAgeMs = match ? Number(match[1]) * 1000 : 3600 * 1000;
  const certs = (await res.json()) as Record<string, string>;

  certCache = {
    certs,
    expiresAt: now + maxAgeMs,
  };
  return certs;
}

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  name: string;
  picture: string;
  emailVerified: boolean;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser> {
  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() || process.env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (!projectId) {
    throw new Error('Firebase project ID is not configured on the server');
  }

  const decodedComplete = jwt.decode(idToken, { complete: true });
  if (!decodedComplete || typeof decodedComplete === 'string' || !decodedComplete.header?.kid) {
    throw new Error('Invalid Firebase token header');
  }

  const certs = await getGooglePublicCerts();
  const cert = certs[decodedComplete.header.kid];
  if (!cert) {
    throw new Error('Unknown Firebase token signing key');
  }

  const payload = jwt.verify(idToken, cert, {
    algorithms: ['RS256'],
    audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
  }) as jwt.JwtPayload;

  if (!payload.sub || typeof payload.email !== 'string') {
    throw new Error('Firebase token missing verified subject or email');
  }

  return {
    uid: payload.sub,
    email: payload.email.toLowerCase().trim(),
    name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : payload.email.split('@')[0],
    picture: typeof payload.picture === 'string' ? payload.picture : '',
    emailVerified: Boolean(payload.email_verified),
  };
}
