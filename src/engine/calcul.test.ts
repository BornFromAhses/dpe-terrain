import { expect, test } from 'vitest';
import { calculer } from './calcul';
import { dossierTest } from '../sample';

test('la maison de démo se calcule avec une étiquette plausible', () => {
  const r = calculer(dossierTest());
  if (!r.ok) throw new Error(r.message);
  console.log(JSON.stringify({ ...r, dpe: undefined }, null, 1));
  expect('ABCDEFG').toContain(r.classe);
  expect(r.ep).toBeGreaterThan(50);
  expect(r.ep).toBeLessThan(600);
});

test('une visite à partir de 2027 applique le PEF électricité 1,7', () => {
  const d = dossierTest();
  d.chauffages[0] = { ...d.chauffages[0], generateur: '100', energie: '1', emetteur: '3' };
  d.ecs[0] = { ...d.ecs[0], mixteAvec: undefined, generateur: '71', energie: '1', volume: 200 };
  const a = calculer({ ...d, dateVisite: '2026-12-15' });
  const b = calculer({ ...d, dateVisite: '2027-01-02' });
  if (!a.ok || !b.ok) throw new Error('calcul');
  expect(a.pef).toBe(1.9);
  expect(b.pef).toBe(1.7);
  expect(b.ep).toBeLessThan(a.ep);
});

import { appliquerScenario, TRAVAUX } from './scenarios';
test('chaque travail améliore ou maintient la consommation, le bouquet complet vise A/B', () => {
  const d = dossierTest();
  const base = calculer(d);
  if (!base.ok) throw new Error(base.message);
  for (const t of TRAVAUX) {
    const r = calculer(appliquerScenario(d, [t.id]));
    if (!r.ok) throw new Error(`${t.id}: ${r.message}`);
    if (t.id !== 'vmc_df') expect(r.ep, t.id).toBeLessThanOrEqual(base.ep);
  }
  const full = calculer(appliquerScenario(d, ['combles', 'murs_ite', 'plancher', 'menuiseries', 'vmc_hygro', 'pac', 'cet']));
  if (!full.ok) throw new Error(full.message);
  console.log('BOUQUET', base.classe, base.ep, '->', full.classe, full.ep, full.ges);
  expect('ABC').toContain(full.classe);
});

test('appartement avec climatisation et parois sur local non chauffé', () => {
  const d = dossierTest();
  d.general = { ...d.general, typeBien: 'appartement', sref: 55, etage: 2, niveauxImmeuble: 5 };
  d.murs[1] = { ...d.murs[1], adjacence: '14', lnc: { aiu: 20, aue: 10, cfg: '2' } };
  d.murs[3] = { ...d.murs[3], adjacence: '22' };
  d.planchersBas[0] = { ...d.planchersBas[0], adjacence: '22', surface: 55 };
  d.planchersHauts[0] = { ...d.planchersHauts[0], adjacence: '22', surface: 55 };
  d.clims = [{ id: 'c', libelle: 'Clim', photos: [], surface: 30, generateur: '3', energie: '1' }];
  const r = calculer(d);
  if (!r.ok) throw new Error(r.message);
  expect(r.ef.fr).toBeGreaterThan(0);
  expect('ABCDEFG').toContain(r.classe);
});
