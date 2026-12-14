// Calcule l'empreinte du mot de passe d'accès (secret APP_PASSWORD) pour le build. Le mot de passe n'est jamais écrit.
import { pbkdf2Sync, randomBytes } from 'node:crypto';
const mdp = process.env.APP_PASSWORD;
if (!mdp) {
  console.log('Pas de APP_PASSWORD : application sans mot de passe.');
  process.exit(0);
}
const sel = randomBytes(16);
const h = pbkdf2Sync(mdp, sel, 300_000, 32, 'sha256');
const val = `${sel.toString('hex')}:${h.toString('hex')}`;
(await import('node:fs')).writeFileSync('.env.production.local', `VITE_ACCES=${val}\n`);
console.log('Mot de passe d’accès activé.');
