import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mintPhotoToken, verifyPhotoToken } from './photoToken.ts';

const SECRET = 'test-photo-secret';
const REG = 'TG083814';

describe('photo tokens', () => {
	it('mints a deterministic token that verifies', () => {
		const token = mintPhotoToken(REG, SECRET);
		assert.ok(token.length > 0);
		assert.equal(mintPhotoToken(REG, SECRET), token);
		assert.equal(verifyPhotoToken(REG, token, SECRET), true);
	});

	it('normalises the registration number to upper case', () => {
		const token = mintPhotoToken(REG.toLowerCase(), SECRET);
		assert.equal(token, mintPhotoToken(REG, SECRET));
		assert.equal(verifyPhotoToken(REG.toLowerCase(), token, SECRET), true);
	});

	it('mints different tokens for different registrations and secrets', () => {
		assert.notEqual(mintPhotoToken('TG000001', SECRET), mintPhotoToken('TG000002', SECRET));
		assert.notEqual(mintPhotoToken(REG, SECRET), mintPhotoToken(REG, 'another-secret'));
	});

	it('rejects a missing, wrong or tampered token', () => {
		const token = mintPhotoToken(REG, SECRET);
		assert.equal(verifyPhotoToken(REG, '', SECRET), false);
		assert.equal(verifyPhotoToken(REG, mintPhotoToken(REG, 'another-secret'), SECRET), false);
		const tampered = (token.startsWith('0') ? '1' : '0') + token.slice(1);
		assert.equal(verifyPhotoToken(REG, tampered, SECRET), false);
	});

	it('fails closed without a signing secret', () => {
		assert.equal(mintPhotoToken(REG, undefined), '');
		assert.equal(mintPhotoToken(REG, ''), '');
		assert.equal(verifyPhotoToken(REG, mintPhotoToken(REG, SECRET), undefined), false);
		assert.equal(verifyPhotoToken(REG, mintPhotoToken(REG, SECRET), ''), false);
	});
});
