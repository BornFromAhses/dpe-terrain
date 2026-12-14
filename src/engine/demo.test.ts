import { expect, test } from 'vitest';
import { dossierDemo } from '../sample';
import { calculer } from './calcul';

// Rapport DPE 8986 V2 : 283 kWh/m²/an (E), 36 kg CO2/m²/an (D). L'app ne saisit pas encore les masques
// solaires ni les longueurs de ponts thermiques relevées, d'où un écart de quelques pour cent.
test('maison de démonstration : mêmes classes que le rapport', () => {
  const r = calculer(dossierDemo());
  if (!r.ok) throw new Error(r.message);
  expect(r.classeEnergie).toBe('E');
  expect(r.classeGes).toBe('D');
  expect(Math.abs(r.ep - 283) / 283).toBeLessThan(0.1);
  expect(r.ef.ecs).toBeCloseTo(2158, -1);
});
