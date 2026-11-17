import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import bcrypt from 'bcryptjs';
import {hashPassword,isBcryptHash,isPbkdf2Hash,verifyPassword} from '../lib/passwordHash.js';

const read=path=>readFile(new URL(`../${path}`,import.meta.url),'utf8');

test('PBKDF2 hashes use the requested format, unique 16-byte salts and constant verification result',async()=>{
  const first=await hashPassword('correct horse battery staple',{iterations:10_000});
  const second=await hashPassword('correct horse battery staple',{iterations:10_000});
  assert.match(first,/^pbkdf2\$10000\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/);
  assert.equal(isPbkdf2Hash(first),true);
  assert.notEqual(first,second);
  assert.equal((await verifyPassword('correct horse battery staple',first)).ok,true);
  assert.equal((await verifyPassword('wrong password',first)).ok,false);
});

test('legacy bcrypt hashes verify and request a lazy PBKDF2 migration',async()=>{
  const legacy=await bcrypt.hash('legacy-password',4);
  assert.equal(isBcryptHash(legacy),true);
  assert.deepEqual(await verifyPassword('legacy-password',legacy),{ok:true,format:'bcrypt',needsRehash:true});
  assert.equal((await verifyPassword('wrong-password',legacy)).ok,false);
});

test('auth routes write PBKDF2, migrate bcrypt and rate-limit IP plus email',async()=>{
  const [login,register,reset,admin]=await Promise.all(['app/api/auth/login/route.js','app/api/auth/register/route.js','app/api/auth/reset-password/route.js','components/AdminLoginForm.js'].map(read));
  assert.match(login,/verifyPassword/);
  assert.match(login,/verification\.needsRehash/);
  assert.match(login,/login-email:/);
  assert.match(register,/hashPassword/);
  assert.match(register,/register-email:/);
  assert.match(reset,/hashPassword/);
  assert.match(reset,/reset-email:/);
  assert.match(admin,/name="intent" value="admin"/);
});

test('bcrypt remains isolated to the legacy verifier and migration counter',async()=>{
  const sources=await Promise.all(['app/api/auth/login/route.js','app/api/auth/register/route.js','app/api/auth/reset-password/route.js'].map(read));
  for(const source of sources)assert.doesNotMatch(source,/from ['"]bcryptjs['"]/);
  const helper=await read('lib/passwordHash.js');
  assert.match(helper,/import\('bcryptjs'\)/);
});
