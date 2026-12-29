// Unlock a downloaded off-site backup copy without the Tiger Striped host.
//
//   OFFSITE_BACKUP_PASSPHRASE='the same passphrase as the server' \
//     node scripts/decrypt-offsite-backup.mjs d-20261229.enc --out office-backup.json
//
// The encrypted file is the .enc object from the off-site store. The output is
// the same JSON backup the Backups screen restores; keep it private.
import fs from 'node:fs';
import { decryptBackup } from '../shared/offsite.js';

const args = process.argv.slice(2);
let input = '';
let out = '';
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === '--out' || args[i] === '-o') {
    out = args[i + 1] || '';
    i += 1;
  } else if (!input) {
    input = args[i];
  }
}
const passphrase = process.env.OFFSITE_BACKUP_PASSPHRASE || '';
if (!input || !passphrase) {
  console.error('Usage: OFFSITE_BACKUP_PASSPHRASE=... node scripts/decrypt-offsite-backup.mjs <copy.enc> [--out <office-backup.json>]');
  process.exit(2);
}
const envelope = fs.readFileSync(input, 'utf8');
const plain = await decryptBackup(envelope, passphrase);
let doc;
try {
  doc = JSON.parse(plain);
} catch {
  throw new Error('The unlocked file is not an office backup.');
}
if (!doc || !doc.workspace || typeof doc.workspace !== 'object') throw new Error('The unlocked file is not an office backup.');
if (out) {
  fs.writeFileSync(out, plain);
  console.error(`Unlocked ${input} to ${out}. Keep this file private.`);
} else {
  process.stdout.write(plain);
}
