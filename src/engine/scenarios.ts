// Catalogue des travaux proposés dans les scénarios de rénovation et leur effet sur le logement.
import type { Dossier } from '../model';

export interface Travail {
  id: string;
  label: string;
  detail: string;
  lot: 'Enveloppe' | 'Systèmes';
  applicable: (d: Dossier) => boolean;
  appliquer: (d: Dossier) => void;
  /** Fourchette de coût indicative (€ TTC, ratios moyens marché) */
  cout: (d: Dossier) => [number, number];
}

const isoR = (r: number, type: string) => ({ methode: 'r' as const, source: 'justificatif' as const, r, typeIsolation: type });
const surf = <T extends { surface: number }>(l: T[]) => l.reduce((s, x) => s + x.surface, 0);
const COMBLES = ['11', '12', '13'];
const murExt = (d: Dossier) => d.murs.filter((m) => m.adjacence !== '22');
const pac2027 = (d: Dossier) => d.dateVisite >= '2027-01-01';

export const TRAVAUX: Travail[] = [
  {
    id: 'combles',
    label: 'Isoler les combles / la toiture',
    detail: 'Isolant R ≥ 7 m².K/W en combles perdus, R ≥ 6 en rampants ou toiture-terrasse',
    lot: 'Enveloppe',
    applicable: (d) => d.planchersHauts.some((p) => p.adjacence !== '22'),
    appliquer: (d) =>
      d.planchersHauts.forEach((p) => {
        if (p.adjacence === '22') return;
        p.isolation = isoR(COMBLES.includes(p.adjacence) ? 7 : 6, '4');
      }),
    cout: (d) => {
      const s = surf(d.planchersHauts.filter((p) => p.adjacence !== '22'));
      return [s * 30, s * 90];
    }
  },
  {
    id: 'murs_ite',
    label: 'Isoler les murs par l’extérieur',
    detail: 'Isolation thermique par l’extérieur, R ≥ 3,7 m².K/W',
    lot: 'Enveloppe',
    applicable: (d) => murExt(d).length > 0,
    appliquer: (d) => murExt(d).forEach((m) => (m.isolation = isoR(3.7, '4'))),
    cout: (d) => {
      const s = surf(murExt(d));
      return [s * 150, s * 250];
    }
  },
  {
    id: 'murs_iti',
    label: 'Isoler les murs par l’intérieur',
    detail: 'Doublage isolant, R ≥ 3,7 m².K/W',
    lot: 'Enveloppe',
    applicable: (d) => murExt(d).length > 0,
    appliquer: (d) => murExt(d).forEach((m) => (m.isolation = isoR(3.7, '3'))),
    cout: (d) => {
      const s = surf(murExt(d));
      return [s * 70, s * 120];
    }
  },
  {
    id: 'plancher',
    label: 'Isoler le plancher bas',
    detail: 'Isolation en sous-face, R ≥ 3 m².K/W',
    lot: 'Enveloppe',
    applicable: (d) => d.planchersBas.some((p) => !['5', '22'].includes(p.adjacence)),
    appliquer: (d) =>
      d.planchersBas.forEach((p) => {
        if (!['5', '22'].includes(p.adjacence)) p.isolation = isoR(3, '4');
      }),
    cout: (d) => {
      const s = surf(d.planchersBas.filter((p) => !['5', '22'].includes(p.adjacence)));
      return [s * 40, s * 80];
    }
  },
  {
    id: 'menuiseries',
    label: 'Remplacer les fenêtres',
    detail: 'Menuiseries PVC double vitrage peu émissif argon, Uw ≤ 1,3 W/m².K',
    lot: 'Enveloppe',
    applicable: (d) => d.baies.length > 0,
    appliquer: (d) =>
      d.baies.forEach((b) => Object.assign(b, { vitrage: '2', gaz: '2', epaisseurLame: 16, vir: true, menuiserie: '5', uw: 1.3, sourceUw: 'justificatif' })),
    cout: (d) => {
      const s = d.baies.reduce((t, b) => t + b.surface * b.nombre, 0);
      return [s * 500, s * 900];
    }
  },
  {
    id: 'porte',
    label: 'Remplacer la porte d’entrée',
    detail: 'Porte isolée',
    lot: 'Enveloppe',
    applicable: (d) => d.portes.length > 0,
    appliquer: (d) => d.portes.forEach((p) => (p.type = '13')),
    cout: (d) => [d.portes.length * 1500, d.portes.length * 3000]
  },
  {
    id: 'vmc_hygro',
    label: 'Installer une VMC hygroréglable',
    detail: 'VMC simple flux hygroréglable type B',
    lot: 'Systèmes',
    applicable: (d) => d.ventilation.type !== '15',
    appliquer: (d) => (d.ventilation.type = '15'),
    cout: () => [1500, 3500]
  },
  {
    id: 'vmc_df',
    label: 'Installer une VMC double flux',
    detail: 'Double flux avec échangeur haut rendement',
    lot: 'Systèmes',
    applicable: () => true,
    appliquer: (d) => (d.ventilation.type = '20'),
    cout: () => [5000, 9000]
  },
  {
    id: 'pac',
    label: 'Installer une pompe à chaleur air/eau',
    detail: 'PAC air/eau sur émetteurs à eau, remplace le chauffage existant',
    lot: 'Systèmes',
    applicable: (d) => d.chauffages.length > 0,
    appliquer: (d) => {
      d.chauffages = [
        {
          ...d.chauffages[0],
          libelle: 'Pompe à chaleur air/eau',
          generateur: pac2027(d) ? '173' : '7',
          energie: '1',
          emetteur: '39',
          part: 1,
          reseauIsole: true,
          regulationPiece: true,
          intermittence: '4',
          puissance: undefined,
          source: 'justificatif'
        }
      ];
    },
    cout: () => [12000, 18000]
  },
  {
    id: 'chaudiere',
    label: 'Installer une chaudière gaz à condensation',
    detail: 'Remplace la chaudière existante',
    lot: 'Systèmes',
    applicable: (d) => d.chauffages.some((c) => c.energie === '2' || c.energie === '3'),
    appliquer: (d) => {
      d.chauffages = [
        {
          ...d.chauffages[0],
          libelle: 'Chaudière gaz à condensation',
          generateur: '97',
          energie: '2',
          emetteur: ['38', '39'].includes(d.chauffages[0].emetteur) ? d.chauffages[0].emetteur : '38',
          part: 1,
          puissance: undefined,
          source: 'justificatif'
        }
      ];
    },
    cout: () => [4000, 7000]
  },
  {
    id: 'cet',
    label: 'Installer un chauffe-eau thermodynamique',
    detail: 'Ballon thermodynamique sur air extérieur, 200 L',
    lot: 'Systèmes',
    applicable: (d) => d.ecs.length > 0,
    appliquer: (d) => {
      d.ecs = [{ ...d.ecs[0], libelle: 'Chauffe-eau thermodynamique', mixteAvec: undefined, generateur: pac2027(d) ? '136' : '6', energie: '1', volume: 200, source: 'justificatif' }];
    },
    cout: () => [2500, 4500]
  },
  {
    id: 'regulation',
    label: 'Programmation pièce par pièce',
    detail: 'Thermostats programmables avec régulation par pièce',
    lot: 'Systèmes',
    applicable: (d) => d.chauffages.length > 0,
    appliquer: (d) => d.chauffages.forEach((c) => Object.assign(c, { intermittence: '4', regulationPiece: true })),
    cout: () => [300, 1500]
  }
];

/** Logement projeté après travaux. */
export function appliquerScenario(d: Dossier, travaux: string[]): Dossier {
  const p: Dossier = structuredClone(d);
  // Les ITE et ITI s'excluent ; la double flux prime sur l'hygro.
  for (const t of TRAVAUX) if (travaux.includes(t.id) && t.applicable(p)) t.appliquer(p);
  return p;
}

export function coutScenario(d: Dossier, travaux: string[]): [number, number] {
  return TRAVAUX.filter((t) => travaux.includes(t.id)).reduce<[number, number]>(
    (acc, t) => {
      const [a, b] = t.cout(d);
      return [acc[0] + a, acc[1] + b];
    },
    [0, 0]
  );
}

/** Objectif réglementaire du scénario 2 (rénovation performante). */
export function cibleScenario2(classeInitiale: string) {
  return { cible: ['A', 'B'], derogation: ['F', 'G'].includes(classeInitiale) ? ['C', 'D'] : [] };
}
