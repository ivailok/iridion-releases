/**
 * Signs definitions/<market>.json for Iridion (run by .github/workflows/sign-definitions.yml).
 *
 *   DEFINITIONS_SIGNING_KEY="<Ed25519 private key PEM>" node scripts/sign-definitions.mjs definitions/bg.json [previousVersion]
 *
 * Checks before signing (the full schema and per-shop fixture tests run in the Iridion repo with
 * `npm run definitions:verify` before a file is committed here):
 *  - valid JSON with schemaVersion 1, a market code and at least one reseller
 *  - version is an integer greater than the previously published version (if given)
 * Then writes <file>.sig (base64 Ed25519 signature of the exact bytes) and checks it against
 * definitions-public-key.pem, so a wrong secret never publishes a signature the app would reject.
 * No dependencies; Node 20+.
 */
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const [file, previous] = process.argv.slice(2);
const fail = (msg) => {
  console.error(`Not signing ${file}: ${msg}`);
  process.exit(1);
};
if (!file) fail('usage: node scripts/sign-definitions.mjs <bundle.json> [previousVersion]');
const keyText = process.env.DEFINITIONS_SIGNING_KEY;
if (!keyText) fail('DEFINITIONS_SIGNING_KEY is not set');

const raw = readFileSync(file);
let bundle;
try {
  bundle = JSON.parse(raw.toString('utf8'));
} catch (err) {
  fail(`invalid JSON: ${err.message}`);
}
if (bundle.schemaVersion !== 1) fail(`unsupported schemaVersion ${bundle.schemaVersion}`);
if (!Number.isInteger(bundle.version) || bundle.version < 1) fail('version must be a positive integer');
if (!bundle.market?.code) fail('market.code is missing');
if (!Array.isArray(bundle.resellers) || bundle.resellers.length === 0) fail('no resellers');
if (previous !== undefined && previous !== '' && !(bundle.version > Number(previous))) {
  fail(`version ${bundle.version} must be greater than the published version ${previous}`);
}

const pem = keyText.includes('\\n') ? keyText.replace(/\\n/g, '\n') : keyText;
let key;
try {
  key = createPrivateKey(pem);
} catch {
  fail('DEFINITIONS_SIGNING_KEY is not a readable private key (paste the whole .pem file)');
}
if (key.asymmetricKeyType !== 'ed25519') fail('the signing key is not an Ed25519 private key');
const signature = sign(null, raw, key);
const publicKey = createPublicKey(readFileSync('definitions-public-key.pem', 'utf8'));
if (!verify(null, raw, publicKey, signature)) {
  fail('the signing key does not match definitions-public-key.pem (the key Iridion trusts)');
}
writeFileSync(`${file}.sig`, `${signature.toString('base64')}\n`);
console.log(`Signed ${file} (market ${bundle.market.code}, version ${bundle.version})`);
