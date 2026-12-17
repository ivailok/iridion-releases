/**
 * Checks that the DEFINITIONS_SIGNING_KEY secret can sign files Iridion will accept
 * (run by .github/workflows/check-signing-key.yml, the "Check signing key" button).
 *
 *   DEFINITIONS_SIGNING_KEY="<Ed25519 private key PEM>" node scripts/check-signing-key.mjs
 *
 * 1. the secret is set and is an Ed25519 private key in PEM form
 * 2. it matches definitions-public-key.pem, the key the app ships with
 * 3. every published definitions/*.json has a .sig that verifies against that public key
 * Prints only pass/fail lines; never the key or anything derived from it. No dependencies.
 */
import { createPrivateKey, createPublicKey, randomBytes, sign, verify } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

let failed = false;
const ok = (msg) => console.log(`ok    ${msg}`);
const bad = (msg) => {
  failed = true;
  console.log(`FAIL  ${msg}`);
};

const publicKey = createPublicKey(readFileSync('definitions-public-key.pem', 'utf8'));
const keyText = process.env.DEFINITIONS_SIGNING_KEY ?? '';

if (!keyText.trim()) {
  bad('DEFINITIONS_SIGNING_KEY is not set (Settings → Secrets and variables → Actions)');
} else {
  let key = null;
  try {
    const pem = keyText.includes('\\n') ? keyText.replace(/\\n/g, '\n') : keyText;
    key = createPrivateKey(pem);
  } catch {
    bad('the secret is not a readable private key: paste the whole .pem file, including the BEGIN/END lines');
  }
  if (key && key.asymmetricKeyType !== 'ed25519') {
    bad(`the secret is a ${key.asymmetricKeyType} key, not Ed25519`);
  } else if (key) {
    ok('the secret is an Ed25519 private key');
    const probe = randomBytes(32);
    if (verify(null, probe, publicKey, sign(null, probe, key))) {
      ok('it matches definitions-public-key.pem: files it signs will be accepted by Iridion');
    } else {
      bad('it does NOT match definitions-public-key.pem: Iridion would reject files signed with it');
    }
  }
}

for (const name of readdirSync('definitions').filter((n) => n.endsWith('.json'))) {
  const file = `definitions/${name}`;
  if (!existsSync(`${file}.sig`)) {
    bad(`${file} has no signature yet`);
    continue;
  }
  const signature = Buffer.from(readFileSync(`${file}.sig`, 'utf8').trim(), 'base64');
  if (verify(null, readFileSync(file), publicKey, signature)) ok(`${file}: published signature is valid`);
  else bad(`${file}: published signature does NOT verify`);
}

console.log(failed ? 'Signing key check FAILED' : 'Signing key check passed');
process.exitCode = failed ? 1 : 0;
