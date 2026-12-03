import assert from 'node:assert/strict';
import { createHash, createHmac, pbkdf2Sync, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../apps-script/WebApp.gs', import.meta.url), 'utf8');

function authContext() {
  const values = new Map(), mail = [];
  const props = {
    getProperty: key => values.get(key) || '',
    setProperty: (key, value) => values.set(key, value),
    deleteProperty: key => values.delete(key),
    getProperties: () => Object.fromEntries(values),
  };
  const Utilities = {
    getUuid: randomUUID,
    newBlob: value => ({ getBytes: () => [...Buffer.from(value)] }),
    computeHmacSha256Signature: (value, key) => [...createHmac('sha256', Buffer.from(key)).update(Buffer.from(value)).digest()],
    computeDigest: (_algorithm, value) => [...createHash('sha256').update(value).digest()],
    base64Encode: value => Buffer.from(value).toString('base64'),
    DigestAlgorithm: { SHA_256: 'SHA_256' },
    Charset: { UTF_8: 'UTF_8' },
  };
  const app = vm.createContext({
    CFG: { accounts: { 'member@example.com': 'Fe Anne' }, members: [{ tab: 'Fe Anne', name: 'Fe Anne' }] },
    Utilities, PropertiesService: { getScriptProperties: () => props },
    MailApp: { sendEmail: message => mail.push(message) },
  });
  vm.runInContext(source, app);
  return { app, values, mail };
}

test('password hash matches PBKDF2-HMAC-SHA256 and upgrades a legacy password', () => {
  const { app, values } = authContext();
  const expected = pbkdf2Sync('correct horse', 'test-salt', 3, 32, 'sha256').toString('base64');
  assert.equal(app.pbkdf2Pw_('correct horse', 'test-salt', 3), expected);
  const salt = randomUUID();
  values.set('PW_member@example.com', salt + '|' + app.legacyHashPw_('correct horse', salt));
  const session = app.authLogin('member@example.com', 'correct horse');
  assert.ok(session.token);
  assert.match(values.get('PW_member@example.com'), /^pbkdf2\$12000\$/);
  assert.equal(app.verifyPw_('wrong password', values.get('PW_member@example.com')), false);
});

test('email codes use UUID randomness and sessions expire after 30 days', () => {
  const { app, values, mail } = authContext();
  assert.equal(app.authForgot('member@example.com').codeSent, true);
  assert.match(mail[0].subject, /\b\d{6}\b/);
  const session = app.issueToken_('member@example.com', 'Fe Anne');
  assert.equal(app.tokenAccount_(session.token).tab, 'Fe Anne');
  const key = 'TOK_' + app.sha_(session.token);
  values.set(key, ['member@example.com', 'Fe Anne', Date.now() - 31 * 86400000].join('|'));
  assert.equal(app.tokenAccount_(session.token), null);
  assert.equal(values.has(key), false);
});
