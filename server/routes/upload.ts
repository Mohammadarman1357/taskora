import { Router } from 'express';
import { z } from 'zod';
import { uploadRateLimiter } from '../middleware/rateLimit.ts';
import { HttpError } from '../utils/validation.ts';

export const uploadRouter = Router();

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const uploadSchema = z.object({
  imageBase64: z.string().min(10, 'Image payload is required').max(8_000_000, 'Image is too large (max 5MB)'),
  mimeType: z.string().trim(),
  fileName: z.string().trim().max(120).optional().default('taskora-upload'),
});

/**
 * Server-side ImgBB upload proxy so IMGBB_API_KEY never needs to be exposed in client bundles.
 * Hardcodes the upstream host to https://api.imgbb.com/1/upload (no SSRF vector).
 */
uploadRouter.post('/image', uploadRateLimiter, async (req, res, next) => {
  try {
    const apiKey = process.env.IMGBB_API_KEY?.trim();
    if (!apiKey) {
      throw new HttpError(
        503,
        'ImgBB upload is not configured yet. Please paste a direct image URL or set IMGBB_API_KEY in server secrets.'
      );
    }

    const parsed = uploadSchema.parse(req.body);
    if (!ALLOWED_MIME.has(parsed.mimeType.toLowerCase())) {
      throw new HttpError(400, 'Unsupported image type. Allowed: JPEG, PNG, WebP, GIF.');
    }

    const cleanedBase64 = parsed.imageBase64.replace(/^data:image\/[a-zA-Z+]+;base64,/, '').trim();
    const byteLength = Buffer.byteLength(cleanedBase64, 'base64');
    if (byteLength > MAX_BYTES) {
      throw new HttpError(400, 'Image exceeds the 5 MB upload limit.');
    }

    const form = new URLSearchParams();
    form.set('image', cleanedBase64);
    form.set('name', parsed.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 60));

    const upstream = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });

    const data = (await upstream.json()) as {
      success?: boolean;
      data?: { url?: string; display_url?: string };
      error?: { message?: string };
    };

    if (!upstream.ok || !data?.success || (!data.data?.display_url && !data.data?.url)) {
      throw new HttpError(
        502,
        data?.error?.message || 'ImgBB upload failed. Please try again or paste a direct image URL.'
      );
    }

    res.json({
      url: data.data.display_url || data.data.url,
    });
  } catch (err) {
    next(err);
  }
});
