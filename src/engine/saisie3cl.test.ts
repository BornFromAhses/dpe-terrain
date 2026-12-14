import { describe, expect, test } from 'vitest';
import type { Baie } from '../model';
import { dossierDemo, dossierTest } from '../sample';
import { masqueLointainId, masqueNonHomogeneId, masqueProcheId, transparenceEts } from './builder';
import { calculer } from './calcul';

const baie = (p: Partial<Baie>) => ({ orientation: '1', ...p }) as Baie;
const ep = (d: ReturnType<typeof dossierTest>) => {
  const r = calculer(d);
  if (!r.ok) throw new Error(r.message);
  return r;
};

describe('lignes des tables 3CL', () => {
  test('masques proches', () => {
    expect(masqueProcheId(baie({}))).toBe(19);
    expect(masqueProcheId(baie({ orientation: '2', masqueProche: { type: 'balcon', avancee: 0.5 } }))).toBe(1);
    expect(masqueProcheId(baie({ orientation: '1', masqueProche: { type: 'balcon', avancee: 2.5 } }))).toBe(7);
    expect(masqueProcheId(baie({ orientation: '4', masqueProche: { type: 'balcon', avancee: 3 } }))).toBe(12);
    expect(masqueProcheId(baie({ masqueProche: { type: 'auvent', avancee: 1 } }))).toBe(14);
    expect(masqueProcheId(baie({ masqueProche: { type: 'lateral_sud' } }))).toBe(18);
  });
  test('masques lointains', () => {
    expect(masqueLointainId(baie({}))).toBeUndefined();
    expect(masqueLointainId(baie({ orientation: '2', masqueLointain: 10 }))).toBe(1);
    expect(masqueLointainId(baie({ orientation: '1', masqueLointain: 60 }))).toBe(8);
    expect(masqueLointainId(baie({ orientation: '3', masqueLointain: 20 }))).toBe(10);
    expect(masqueNonHomogeneId('1', 1, 45)).toBe(7);
    expect(masqueNonHomogeneId('4', 2, 70)).toBe(20);
  });
  test('transparence de la véranda', () => {
    expect(transparenceEts({ menuiserie: '2', vitrage: '1', vir: false })).toBe(1);
    expect(transparenceEts({ menuiserie: '3', vitrage: '1', vir: false })).toBe(2);
    expect(transparenceEts({ menuiserie: '5', vitrage: '2', vir: false })).toBe(8);
    expect(transparenceEts({ menuiserie: '6', vitrage: '3', vir: true })).toBe(16);
    expect(transparenceEts({ menuiserie: '7', vitrage: '2', vir: true })).toBe(19);
  });
});

describe('effet des saisies sur le calcul', () => {
  test('un masque lointain réduit les apports et augmente la consommation', () => {
    const d = dossierTest();
    const base = ep(d).ep;
    d.baies.forEach((b) => (b.masqueLointain = 70));
    expect(ep(d).ep).toBeGreaterThan(base);
  });
  test('des ponts thermiques relevés remplacent ceux estimés', () => {
    const d = dossierTest();
    const base = ep(d).deperditions.ponts;
    d.ponts = [{ id: 'p', libelle: 'PB', photos: [], liaison: '1', murId: d.murs[0].id, autreId: d.planchersBas[0].id, longueur: 1 }];
    expect(ep(d).deperditions.ponts).toBeLessThan(base);
  });
  test('une véranda apporte des gains solaires', () => {
    const d = dossierTest();
    d.murs[0].adjacence = '10';
    d.murs[0].lnc = { aiu: 26, aue: 26, cfg: '10' };
    const sans = ep(d).ep;
    d.veranda = { cfg: '10', menuiserie: '5', vitrage: '2', vir: false, baies: [{ id: 'v', orientation: '1', inclinaison: '3', surface: 12, nombre: 1 }] };
    expect(ep(d).ep).toBeLessThan(sans);
  });
  test('un Q4Pa mesuré faible réduit les déperditions par l’air', () => {
    const d = dossierTest();
    const base = ep(d).deperditions.air;
    d.ventilation.q4pa = 0.6;
    expect(ep(d).deperditions.air).toBeLessThan(base);
  });
  test('la maison de démonstration se calcule avec ses 20 ponts thermiques relevés', () => {
    const r = ep(dossierDemo());
    expect(r.classeEnergie).toBe('E');
    expect(r.deperditions.ponts).toBeCloseTo(40.1, 0);
  });
});
