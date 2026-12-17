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
 *
 * Fail closed: with no signing secret there is no token to mint and none to
 * verify. A hard-coded development fallback would make every photo URL
 * guessable whenever the secret is unset, so the proxy must refuse instead.
 */

function secret(key: string | undefined): string | null {
	return key && key.length > 0 ? key : null;
}

/** Mint a token for a registration number. Server-side only; empty when unconfigured. */
export function mintPhotoToken(reg: string, secretKey: string | undefined): string {
	const s = secret(secretKey);
	if (!s) return '';
	return createHmac('sha256', s).update(reg.toUpperCase()).digest('hex').slice(0, 16);
}

/** Verify a token in constant time. No secret means no valid token. */
export function verifyPhotoToken(reg: string, token: string, secretKey: string | undefined): boolean {
	if (secret(secretKey) === null || !token || token.length === 0) return false;
	const expected = mintPhotoToken(reg, secretKey);
	if (expected.length === 0 || token.length !== expected.length) return false;
	let diff = 0;
	for (let i = 0; i < token.length; i++) {
		diff |= token.charCodeAt(i) ^ expected.charCodeAt(i);
	}
	return diff === 0;
}
