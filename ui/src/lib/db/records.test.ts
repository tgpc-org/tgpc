import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isCategory, toPublicRecord, toPublicRecords } from './records.ts';

const row = {
	registration_number: 'TG083632',
	name: 'MOHAMMED ZARAFATH MUJTABA',
	father_name: 'MOHAMMED ZARAFATH',
	category: 'BPharm',
	gender: 'Male',
	validity_date: '31 Dec 2027',
	status: 'Active',
	photo_url: 'https://example.invalid/photo.jpg',
	serial_number: 412,
	education: [{ Category: 'B.Pharm', 'Board/University': 'OU' }, { From: 2020 }, null],
	work_experience: { Address: 'Hyderabad', State: 'Telangana', 'Pin code': 500001 }
};

test('maps a complete row and keeps every known field', () => {
	const record = toPublicRecord(row);
	assert.ok(record);
	assert.equal(record.registration_number, 'TG083632');
	assert.equal(record.name, 'MOHAMMED ZARAFATH MUJTABA');
	assert.equal(record.father_name, 'MOHAMMED ZARAFATH');
	assert.equal(record.category, 'BPharm');
	assert.equal(record.gender, 'Male');
	assert.equal(record.validity_date, '31 Dec 2027');
	assert.equal(record.status, 'Active');
	assert.equal(record.photo_url, 'https://example.invalid/photo.jpg');
	assert.equal(record.serial_number, 412);
	// Non-string education values are dropped, empty entries collapse.
	assert.deepEqual(record.education, [{ Category: 'B.Pharm', 'Board/University': 'OU' }]);
	// Numeric work values are stringified by the DB contract; here they are
	// numbers, so only the string keys survive.
	assert.deepEqual(record.work_experience, { Address: 'Hyderabad', State: 'Telangana' });
});

test('rejects a row without a usable registration number or name', () => {
	assert.equal(toPublicRecord({ ...row, registration_number: '   ' }), null);
	assert.equal(toPublicRecord({ ...row, registration_number: 42 }), null);
	assert.equal(toPublicRecord({ ...row, name: '' }), null);
	assert.equal(toPublicRecord({ ...row, name: null }), null);
});

test('rejects a category outside the known set', () => {
	assert.equal(toPublicRecord({ ...row, category: 'B.Pharm' }), null);
	assert.equal(toPublicRecord({ ...row, category: null }), null);
});

test('rejects bodies that are not objects', () => {
	assert.equal(toPublicRecord(null), null);
	assert.equal(toPublicRecord('row'), null);
	assert.equal(toPublicRecord([row]), null);
});

test('isCategory accepts exactly the six pipeline categories', () => {
	for (const c of ['BPharm', 'DPharm', 'MPharm', 'PharmD', 'QC', 'QP']) {
		assert.equal(isCategory(c), true, c);
	}
	assert.equal(isCategory('bpharm'), false);
	assert.equal(isCategory(''), false);
});

test('drops empty optional collections rather than emitting empty arrays', () => {
	const record = toPublicRecord({ ...row, education: [], work_experience: {} });
	assert.ok(record);
	assert.equal('education' in record, false);
	assert.equal('work_experience' in record, false);
});

test('toPublicRecords nulls a non-array body instead of inventing zero results', () => {
	assert.equal(toPublicRecords({ message: 'upstream error' }), null);
	assert.equal(toPublicRecords(null), null);
	assert.equal(toPublicRecords('[]'), null);
});

test('toPublicRecords keeps valid rows and counts the contract failures', () => {
	const parsed = toPublicRecords([row, { ...row, category: 'Unknown' }, { ...row, name: '' }]);
	assert.ok(parsed);
	assert.equal(parsed.records.length, 1);
	assert.equal(parsed.dropped, 2);
});

test('extra columns and unknown fields never reach the record', () => {
	const record = toPublicRecord({ ...row, dob: '01 Jan 1990', mobile_no: '9999999999' });
	assert.ok(record);
	assert.equal('dob' in record, false);
	assert.equal('mobile_no' in record, false);
});
