import { expect, test } from 'vitest';
import { nouveauDossier } from '../sample';
import type { Piece } from './model';
import { alertesPlomb, classePlomb, evaluationListeB, finValidite, mesurer, numeroFacture, obligations, presenceAmiante, rTerreMax, scoreListeA } from './regles';

const piece = (p: Partial<Piece>): Piece => ({ id: p.libelle ?? 'x', libelle: 'Pièce', photos: [], niveau: 'RDC', categorie: 'piece', eau: false, gaz: false, formes: [], ...p });
const statut = (o: ReturnType<typeof obligations>, m: string) => o.find((x) => x.module === m)?.statut;

test('ordre de mission : vente d’un appartement de 1930 en copropriété avec gaz ancien', () => {
  const d = nouveauDossier(1);
  d.dateVisite = '2026-12-15';
  Object.assign(d.general, { typeBien: 'appartement', annee: 1930 });
  Object.assign(d.ddt, { transaction: 'VENTE', copropriete: true, presenceGaz: true, anneeGaz: 1990, anneeElec: 2015 });
  const o = obligations(d, 'F');
  expect(statut(o, 'mesurage')).toBe('obligatoire');
  expect(statut(o, 'amiante')).toBe('obligatoire');
  expect(statut(o, 'plomb')).toBe('obligatoire');
  expect(statut(o, 'gaz')).toBe('obligatoire');
  expect(statut(o, 'elec')).toBe('non'); // 11 ans
  expect(statut(o, 'audit')).toBe('non'); // copropriété
});

test('ordre de mission : maison F à la vente en 2026 → audit ; 1997 ambigu sans date de permis', () => {
  const d = nouveauDossier(1);
  d.dateVisite = '2026-03-01';
  d.general.annee = 1997;
  const o = obligations(d, 'F');
  expect(statut(o, 'audit')).toBe('obligatoire');
  expect(statut(o, 'amiante')).toBe('a_verifier');
  expect(statut(o, 'mesurage')).toBe('non');
  d.ddt.datePermis = '1997-03-10';
  expect(statut(obligations(d, 'F'), 'amiante')).toBe('obligatoire');
  expect(statut(obligations(d, 'E'), 'audit')).toBe('non');
});

test('mesurage : formes, déductions sous 1,80 m, dépendances et lots de moins de 8 m²', () => {
  const sejour = piece({ libelle: 'Séjour', lot: '14', formes: [{ id: '1', type: 'rect', a: 5, b: 4, signe: 1 }, { id: '2', type: 'tri', a: 2, b: 1, signe: -1 }], sousHauteur: 1.5, deductions: 0.5 });
  const cellier = piece({ libelle: 'Cellier', lot: '14', categorie: 'dependance', formes: [{ id: '3', type: 'trap', a: 2, b: 3, c: 2, signe: 1 }] });
  const balcon = piece({ libelle: 'Balcon', lot: '14', categorie: 'exclue', formes: [{ id: '4', type: 'rect', a: 3, b: 1, signe: 1 }] });
  const chambreBonne = piece({ libelle: 'Chambre de service', lot: '22', formes: [{ id: '5', type: 'rect', a: 2.5, b: 3, signe: 1 }] });
  const m = mesurer([sejour, cellier, balcon, chambreBonne]);
  // séjour : 20 − 1 − 1,5 − 0,5 = 17 ; cellier : 5 ; balcon : 0 ; lot 22 de 7,5 m² exclu
  expect(m.carrez).toBe(22);
  expect(m.boutin).toBe(24.5); // séjour + chambre de service (le seuil de 8 m² ne vaut qu'en Carrez)
  expect(m.lotsExclus).toEqual(['22']);
});

test('plomb : classement et alerte saturnisme', () => {
  expect(classePlomb({ mesure: 0.4, etat: 'degrade' })).toBe(0);
  expect(classePlomb({ mesure: 1, etat: 'non_degrade' })).toBe(1);
  expect(classePlomb({ mesure: 2.3, etat: 'usage' })).toBe(2);
  expect(classePlomb({ mesure: 5, etat: 'degrade' })).toBe(3);
  const ud = (piece: string, mesure: number, etat: 'degrade' | 'non_degrade') => ({ id: piece + mesure, libelle: 'UD', piece, photos: [], substrat: 'Bois', revetement: 'Peinture', mesure, etat });
  expect(alertesPlomb({ uds: [ud('Cuisine', 3, 'degrade'), ud('Cuisine', 0.2, 'non_degrade'), ud('Séjour', 0.1, 'non_degrade'), ud('Séjour', 0.1, 'non_degrade'), ud('Séjour', 0.1, 'non_degrade'), ud('Séjour', 0.1, 'non_degrade')], facteurs: [] })).toEqual(['Cuisine : au moins 50 % d’unités en classe 3']);
});

test('amiante : grilles A et B, résultat de laboratoire', () => {
  expect(scoreListeA({ protection: 'etanche' })).toBe(1);
  expect(scoreListeA({ protection: 'non', degradation: 'generalisee' })).toBe(3);
  expect(evaluationListeB({ protection: 'non', degradation: 'ponctuelle' })).toBe('AC1');
  expect(evaluationListeB({ protection: 'non', degradation: 'non', risque: 'faible' })).toBe('EP');
  const a = { materiaux: [], prelevements: [{ id: 'p', ref: 'ECH-01', description: '', photos: [] }] as { id: string; ref: string; description: string; photos: string[]; resultat?: 'positif' }[] };
  const m = { id: 'm', libelle: 'Dalles', photos: [], liste: 'B' as const, composant: 'B-sol', critere: 'prelevement' as const, prelevementId: 'p' };
  expect(presenceAmiante(m, a)).toBe('attente');
  a.prelevements[0].resultat = 'positif';
  expect(presenceAmiante(m, a)).toBe('oui');
});

test('validités, prise de terre et numéro de facture', () => {
  const d = nouveauDossier(1);
  d.dateVisite = '2026-12-15';
  d.dateEtablissement = '2026-12-15';
  expect(finValidite(d, 'erp')).toBe('2027-06-14');
  expect(finValidite(d, 'elec')).toBe('2029-12-14');
  d.ddt.transaction = 'LOCATION';
  expect(finValidite(d, 'gaz')).toBe('2032-12-14');
  expect(finValidite(d, 'mesurage')).toBeUndefined();
  expect(rTerreMax(500)).toBe(100);
  expect(numeroFacture(2026, 7)).toBe('FAC-2026-0007');
});
