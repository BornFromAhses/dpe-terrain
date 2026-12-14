import { expect, test } from 'vitest';
import { calculer } from './calcul';
import { dossierDemo, nouveauDossier } from '../sample';

// Aucune saisie partielle ne doit faire planter l'interface : soit un résultat, soit un message.
test('saisies partielles ou extrêmes', () => {
  const cas = [nouveauDossier(1), dossierDemo()];
  const d = dossierDemo();
  d.baies[0].surface = 0;
  cas.push(d);
  const e = dossierDemo();
  e.general.sref = 18;
  cas.push(e);
  const f = dossierDemo();
  f.murs.forEach((m) => (m.isolation = { methode: 'u', source: 'justificatif', u: 0.2 }));
  cas.push(f);
  const g = dossierDemo();
  g.chauffages.push({ ...g.chauffages[0], id: 'x', generateur: '100', energie: '1', emetteur: '3', part: 0.3 });
  g.chauffages[0].part = 0.7;
  cas.push(g);
  for (const x of cas) {
    const r = calculer(x);
    expect(typeof (r.ok ? r.classe : r.message)).toBe('string');
    if (r.ok) expect(Number.isFinite(r.ep)).toBe(true);
  }
});
