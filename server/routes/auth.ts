import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { requireAuth } from '../middleware/auth.ts';
import { authRateLimiter } from '../middleware/rateLimit.ts';
import { dataStore } from '../services/dataStore.ts';
import { verifyFirebaseIdToken } from '../services/firebaseVerify.ts';
import { clearSessionCookie, setSessionCookie, signSessionToken } from '../utils/jwt.ts';
import {
  adminBootstrapSchema,
  googleAuthSchema,
  HttpError,
  loginSchema,
  registerSchema,
} from '../utils/validation.ts';

export const authRouter = Router();

authRouter.get('/admin-status', async (_req, res, next) => {
  try {
    const adminCount = await dataStore.countAdmins();
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD?.trim());
    res.json({
      hasAdmin: adminCount > 0,
      bootstrapAvailable: !envConfigured && adminCount === 0,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/admin-bootstrap', authRateLimiter, async (req, res, next) => {
  try {
    const parsed = adminBootstrapSchema.parse(req.body);
    const adminUser = await dataStore.bootstrapFirstAdmin(parsed);
    const token = signSessionToken({
      sub: adminUser.id,
      email: adminUser.email,
      role: adminUser.role,
    });
    setSessionCookie(req, res, token);
    res.status(201).json({ user: adminUser, token });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/register', authRateLimiter, async (req, res, next) => {
  try {
    // Public registration strictly parses role as 'worker' | 'buyer' (never 'admin')
    const parsed = registerSchema.parse(req.body);
    const user = await dataStore.registerUser({
      name: parsed.name,
      email: parsed.email,
      password: parsed.password,
      photoURL: parsed.photoURL || '',
      role: parsed.role,
    });
    const token = signSessionToken({ sub: user.id, email: user.email, role: user.role });
    setSessionCookie(req, res, token);
    res.status(201).json({
      user,
      token,
      message: `Account created with ${user.coins} starting coins.`,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', authRateLimiter, async (req, res, next) => {
  try {
    const parsed = loginSchema.parse(req.body);
    const existing = await dataStore.findUserByEmailWithPassword(parsed.email);
    if (!existing) {
      throw new HttpError(401, 'Invalid email or password.');
    }
    if (existing.authProvider === 'google' && !existing.password) {
      throw new HttpError(401, 'This account uses Google Sign-In. Please continue with Google.');
    }
    const valid = await bcrypt.compare(parsed.password, existing.password);
    if (!valid) {
      throw new HttpError(401, 'Invalid email or password.');
    }
    const { password: _password, ...publicUser } = existing;
    const token = signSessionToken({
      sub: publicUser.id,
      email: publicUser.email,
      role: publicUser.role,
    });
    setSessionCookie(req, res, token);
    res.json({ user: publicUser, token });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/google', authRateLimiter, async (req, res, next) => {
  try {
    const parsed = googleAuthSchema.parse(req.body);
    let verified;
    try {
      verified = await verifyFirebaseIdToken(parsed.idToken);
    } catch (verifyErr) {
      throw new HttpError(
        401,
        verifyErr instanceof Error ? verifyErr.message : 'Unable to verify Google sign-in token.'
      );
    }

    const { user, isNew } = await dataStore.findOrCreateGoogleUser({
      name: verified.name,
      email: verified.email,
      photoURL: verified.picture,
      role: parsed.role,
    });

    const token = signSessionToken({ sub: user.id, email: user.email, role: user.role });
    setSessionCookie(req, res, token);
    res.json({
      user,
      token,
      isNew,
      message: isNew
        ? `Google account registered with ${user.coins} starting coins.`
        : 'Signed in with Google.',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res) => {
  const user = req.user!;
  // Issue fresh short-lived SPA token in memory when restored from HttpOnly cookie
  const token = signSessionToken({ sub: user.id, email: user.email, role: user.role });
  res.json({ user, token });
});

authRouter.post('/logout', (req, res) => {
  clearSessionCookie(req, res);
  res.json({ message: 'Signed out successfully.' });
});
