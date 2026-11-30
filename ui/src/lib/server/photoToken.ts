import { createHmac } from 'node:crypto';

/**
 * Photo access tokens.
 *
 * The portal must never expose the underlying R2 key, and a scraper must not
 * be able to enumerate `/api/photo/<reg>` by registration number. Each search
 * result carries a token (`photo_sig`) that is an HMAC of the registration
 * number keyed by a server secret; the photo proxy only serves a photo when
 * the token verifies. Tokens are deterministic per registration number, so
 * they are stable across searches and cacheable, but cannot be guessed without
 * the secret.
 */

const DEV_FALLBACK_SECRET = 'tgpc-dev-photo-token';

function secret(key: string | undefined): string {
	return key && key.length > 0 ? key : DEV_FALLBACK_SECRET;
}

/** Mint a token for a registration number. Server-side only. */
export function mintPhotoToken(reg: string, secretKey: string | undefined): string {
	const s = secret(secretKey);
	return createHmac('sha256', s).update(reg.toUpperCase()).digest('hex').slice(0, 16);
}

/** Verify a token in constant time. */
export function verifyPhotoToken(reg: string, token: string, secretKey: string | undefined): boolean {
	if (!token || token.length === 0) return false;
	const expected = mintPhotoToken(reg, secretKey);
	if (token.length !== expected.length) return false;
	let diff = 0;
	for (let i = 0; i < token.length; i++) {
		diff |= token.charCodeAt(i) ^ expected.charCodeAt(i);
	}
	return diff === 0;
}
