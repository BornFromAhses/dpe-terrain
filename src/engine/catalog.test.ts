import { expect, test } from 'vitest';
import { calculer } from './calcul';
import { dossierDemo } from '../sample';
import { FAMILLES_CH, FAMILLES_ECS, emetteurs, energieEcs, energiePour, modelesCh, modelesEcs, zonePourDepartement } from './catalog';

// Chaque choix proposé à l'écran doit produire un calcul complet.
test('tous les générateurs de chauffage proposés se calculent', () => {
  const ko: string[] = [];
  for (const f of FAMILLES_CH)
    for (const m of modelesCh(f))
      for (const em of emetteurs(f).slice(0, 2)) {
        const d = dossierDemo();
        d.chauffages[0] = { ...d.chauffages[0], generateur: m.value, energie: energiePour(f, m.value), emetteur: em.value };
        d.ecs[0] = { ...d.ecs[0], mixteAvec: undefined, generateur: '71', energie: '1', volume: 200 };
        const r = calculer(d);
        if (!r.ok || !r.ef.ch) ko.push(`${f.label} / ${m.label} / ${em.label}`);
      }
  expect(ko).toEqual([]);
});

test('tous les générateurs ECS proposés se calculent', () => {
  const ko: string[] = [];
  for (const f of FAMILLES_ECS)
    for (const m of modelesEcs(f)) {
      const d = dossierDemo();
      d.ecs[0] = { ...d.ecs[0], mixteAvec: undefined, generateur: m.value, energie: energieEcs(f, m.value), volume: f.stockage === 'non' ? 0 : 150 };
      const r = calculer(d);
      if (!r.ok || !r.ef.ecs) ko.push(`${f.label} / ${m.label}`);
    }
  expect(ko).toEqual([]);
});

test('les systèmes double service (chauffage + ECS) se calculent', () => {
  const ko: string[] = [];
  for (const f of FAMILLES_CH.filter((x) => x.central))
    for (const m of modelesCh(f)) {
      const d = dossierDemo();
      d.chauffages[0] = { ...d.chauffages[0], generateur: m.value, energie: energiePour(f, m.value) };
      const r = calculer(d);
      if (!r.ok || !r.ef.ecs || !r.ef.ch) ko.push(`${f.label} / ${m.label}`);
    }
  expect(ko).toEqual([]);
});

test('zones climatiques', () => {
  expect(zonePourDepartement('69')).toBe('3');
  expect(zonePourDepartement('75')).toBe('1');
  expect(zonePourDepartement('13')).toBe('8');
});
