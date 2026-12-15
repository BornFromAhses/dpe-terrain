import { expect, test } from 'vitest';
import { dossierDemo, dossierDemoCorrige } from '../sample';
import { calculer, type Resultat } from './calcul';
import { paroisDeperditives } from './detail';

// Le détail affiché en annexe doit retomber sur les totaux du moteur, famille par famille.
test.each([dossierDemo, dossierDemoCorrige])('détail des déperditions = totaux du moteur', (f) => {
  const r = calculer(f()) as Resultat;
  const dep = (r.dpe as any).logement.sortie.deperdition;
  const l = paroisDeperditives(r.dpe);
  const somme = (fam: string) => l.filter((x) => x.famille === fam).reduce((a, x) => a + x.h, 0);
  expect(somme('Murs')).toBeCloseTo(dep.deperdition_mur, 1);
  expect(somme('Plancher bas')).toBeCloseTo(dep.deperdition_plancher_bas, 1);
  expect(somme('Plafond / toiture')).toBeCloseTo(dep.deperdition_plancher_haut, 1);
  expect(somme('Baies')).toBeCloseTo(dep.deperdition_baie_vitree, 1);
  expect(somme('Portes')).toBeCloseTo(dep.deperdition_porte, 1);
  expect(somme('Ponts thermiques')).toBeCloseTo(dep.deperdition_pont_thermique, 1);
});
