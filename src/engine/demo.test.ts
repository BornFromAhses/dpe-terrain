import { expect, test } from 'vitest';
import { dossierDemo } from '../sample';
import { calculer } from './calcul';

// Rapport DPE 8986 V2 : 283 kWh/m²/an (E), 36 kg CO2/m²/an (D). L'objectif n'est pas de recoller au rapport
// mais de vérifier que la maison démo reste calculable et dans le même ordre de grandeur.
test('maison de démonstration : mêmes classes que le rapport', () => {
  const r = calculer(dossierDemo());
  if (!r.ok) throw new Error(r.message);
  expect(r.classeEnergie).toBe('E');
  expect(r.classeGes).toBe('D');
  expect(r.ef.ecs).toBeCloseTo(2158, -1);
});

test('maison corrigée par le propriétaire : calculable et meilleure que la saisie du rapport', async () => {
  const { dossierDemoCorrige } = await import('../sample');
  const r = calculer(dossierDemoCorrige());
  const base = calculer(dossierDemo());
  if (!r.ok || !base.ok) throw new Error('calcul impossible');
  expect(r.ep).toBeLessThan(base.ep);
});
