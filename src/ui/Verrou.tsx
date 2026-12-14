import { useState, type ReactNode } from 'react';

// Accès protégé par mot de passe (empreinte PBKDF2 injectée au build). Mémorisé sur l'appareil, utilisable hors ligne.
const ACCES = import.meta.env.VITE_ACCES as string | undefined;
const CLE = 'dpe-acces';

async function verifier(mdp: string) {
  const [selHex, attendu] = ACCES!.split(':');
  const sel = new Uint8Array(selHex.match(/../g)!.map((x) => parseInt(x, 16)));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: sel, iterations: 300_000, hash: 'SHA-256' }, base, 256);
  return [...new Uint8Array(bits)].map((b) => b.toString(16).padStart(2, '0')).join('') === attendu;
}

export function Verrou({ children }: { children: ReactNode }) {
  const [ok, setOk] = useState(!ACCES || localStorage.getItem(CLE) === ACCES);
  const [mdp, setMdp] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (ok) return <>{children}</>;
  return (
    <main className="verrou">
      <form
        className="bloc"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          if (await verifier(mdp)) {
            localStorage.setItem(CLE, ACCES!);
            setOk(true);
          } else setErr('Mot de passe incorrect.');
          setBusy(false);
        }}
      >
        <h1>DPE terrain</h1>
        <p className="intro">Saisissez le mot de passe du cabinet. Il ne sera plus demandé sur cet appareil.</p>
        <input className="input" type="password" autoFocus autoComplete="current-password" value={mdp} onChange={(e) => (setMdp(e.target.value), setErr(''))} aria-label="Mot de passe" />
        {err && <p className="err">{err}</p>}
        <button className="btn primary grand" disabled={!mdp || busy}>
          {busy ? 'Vérification…' : 'Ouvrir l’app'}
        </button>
      </form>
    </main>
  );
}
