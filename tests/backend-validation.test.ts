import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adminLoginSchema } from '../lib/admin-validation.ts';

test('backend login validation trims usernames and accepts valid credentials', async () => {
  const value = await adminLoginSchema.validate({ username: '  artist.admin  ', password: 'secure-pass-123' });
  assert.equal(value.username, 'artist.admin');
  assert.equal(value.password, 'secure-pass-123');
});

test('backend login validation rejects malformed usernames', async () => {
  await assert.rejects(adminLoginSchema.validate({ username: 'bad name', password: 'secure-pass-123' }));
  await assert.rejects(adminLoginSchema.validate({ username: 'ab', password: 'secure-pass-123' }));
  await assert.rejects(adminLoginSchema.validate({ username: 'a'.repeat(65), password: 'secure-pass-123' }));
});

test('backend login validation rejects missing and out-of-range passwords', async () => {
  await assert.rejects(adminLoginSchema.validate({ username: 'admin', password: 'short' }));
  await assert.rejects(adminLoginSchema.validate({ username: 'admin', password: 'p'.repeat(129) }));
  await assert.rejects(adminLoginSchema.validate({ username: 'admin' }));
});
