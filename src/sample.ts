import type { Baie, Dossier } from './model';
import { uid } from './model';
import { ddtVide } from './ddt/model';

const iso = (methode: Dossier['murs'][0]['isolation']['methode'], extra = {}) => ({
  methode,
  source: 'defaut' as const,
  ...extra
});

/** Nouveau dossier vierge, prêt à saisir, avec des valeurs courantes. */
export function nouveauDossier(n: number): Dossier {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  return {
    id: uid(),
    reference: `DDT-${today.slice(0, 4)}-${String(n).padStart(5, '0')}`,
    statut: 'BROUILLON',
    createdAt: now,
    updatedAt: now,
    dateVisite: today,
    dateEtablissement: today,
    commanditaire: { qualite: 'PROPRIETAIRE', nom: '', adresseFacturation: '' },
    adresse: { label: '', codePostal: '', commune: '' },
    general: {
      typeBien: 'maison',
      periode: '',
      sref: 0,
      hsp: 2.5,
      niveaux: 1,
      zone: '',
      altitude: '1',
      inertie: '3',
      materiauxAnciens: false
    },
    murs: [],
    planchersBas: [],
    planchersHauts: [],
    baies: [],
    portes: [],
    ventilation: { type: '', plusieursFacades: true, source: 'mesure', photos: [] },
    chauffages: [],
    ecs: [],
    clims: [],
    scenarios: [{ travaux: [] }, { travaux: [] }],
    audit: [],
    ddt: ddtVide()
  };
}

/** Maison de test (années 80, chaudière gaz), référence stable des tests du moteur. */
export function dossierTest(): Dossier {
  const d = nouveauDossier(0);
  d.reference = 'DÉMO';
  d.commanditaire.nom = 'M. et Mme Martin';
  d.adresse = { label: '24 avenue Henri Barbusse 69100 Villeurbanne', codePostal: '69100', commune: 'Villeurbanne', codeInsee: '69266' };
  d.general = { ...d.general, periode: '5', annee: 1985, sref: 92, zone: '1', niveaux: 1 };
  const mur = (libelle: string, orientation: string, surface: number) => ({
    id: uid(),
    libelle,
    photos: [],
    orientation,
    adjacence: '1',
    surface,
    materiau: '12',
    epaisseurStructure: 20,
    doublage: '5',
    isolation: iso('inconnue')
  });
  d.murs = [mur('Façade sud', '1', 26), mur('Façade nord', '2', 26), mur('Pignon est', '3', 22), mur('Pignon ouest', '4', 22)];
  d.planchersBas = [
    { id: uid(), libelle: 'Dalle sur vide sanitaire', photos: [], adjacence: '3', surface: 92, type: '9', perimetre: 40, isolation: iso('inconnue') }
  ];
  d.planchersHauts = [
    {
      id: uid(),
      libelle: 'Plafond sous combles perdus',
      photos: [],
      adjacence: '12',
      surface: 92,
      type: '14',
      isolation: iso('epaisseur', { source: 'mesure', epaisseur: 20, typeIsolation: '4' })
    }
  ];
  const baie = (libelle: string, murId: string, orientation: string, nombre: number, surface: number) => ({
    id: uid(),
    libelle,
    photos: [],
    murId,
    orientation,
    surface,
    nombre,
    typeBaie: '4',
    menuiserie: '5',
    vitrage: '2',
    gaz: '1',
    epaisseurLame: 16,
    vir: false,
    pose: '2',
    fermeture: '4',
    sourceUw: 'defaut' as const
  });
  d.baies = [
    baie('Fenêtres séjour', d.murs[0].id, '1', 3, 1.6),
    baie('Fenêtres chambres', d.murs[1].id, '2', 2, 1.2),
    baie('Fenêtre cuisine', d.murs[2].id, '3', 1, 1.0)
  ];
  d.portes = [{ id: uid(), libelle: "Porte d'entrée", photos: [], murId: d.murs[1].id, surface: 2.0, type: '5', pose: '2', adjacence: '1' }];
  d.ventilation = { type: '4', plusieursFacades: true, source: 'mesure', photos: [] };
  d.chauffages = [
    {
      id: uid(),
      libelle: 'Chaudière gaz',
      photos: [],
      generateur: '92',
      energie: '2',
      emetteur: '38',
      part: 1,
      reseauIsole: false,
      regulationPiece: true,
      intermittence: '2',
      source: 'mesure'
    }
  ];
  d.ecs = [
    {
      id: uid(),
      libelle: 'ECS par la chaudière',
      photos: [],
      generateur: '52',
      energie: '2',
      volume: 0,
      dansVolumeChauffe: true,
      mixteAvec: d.chauffages[0].id,
      source: 'mesure'
    }
  ];
  return d;
}

/**
 * Maison de démonstration : reprise du DPE 8986 V2 (visite du 30/10/2026, 283 kWh/m²/an E, 36 kg D).
 * Les valeurs saisies sont celles du rapport, y compris masques et ponts thermiques relevés ;
 * les remarques du propriétaire sont dans les notes de chaque élément.
 */
export function dossierDemo(): Dossier {
  const d = nouveauDossier(0);
  d.reference = 'DÉMO · 8986 V2';
  d.statut = 'TERRAIN_EN_COURS';
  d.dateVisite = '2026-10-30';
  d.dateEtablissement = '2026-11-02';
  d.commanditaire.nom = 'Propriétaire (démonstration)';
  d.adresse = { label: 'Impasse des Prés 69690 Courzieu', codePostal: '69690', commune: 'Courzieu', complement: 'Parcelle AD 62' };
  d.general = { ...d.general, periode: '2', annee: 1972, sref: 126.75, hsp: 2.58, niveaux: 1, zone: '3', altitude: '1' };

  const R = 'Remarque du propriétaire : ';
  const mur = (libelle: string, piece: string, orientation: string, adjacence: string, surface: number, isolation: Dossier['murs'][0]['isolation'], extra: Partial<Dossier['murs'][0]> = {}) => ({
    id: uid(),
    libelle,
    piece,
    photos: [],
    orientation,
    adjacence,
    surface,
    materiau: '9',
    epaisseurStructure: 30,
    doublage: '1',
    isolation,
    ...extra
  });
  const iti4 = iso('epaisseur', { source: 'mesure', epaisseur: 4, typeIsolation: '3' });
  const non = iso('non_isole', { source: 'mesure' });
  d.murs = [
    mur('Mur 1 Sud', 'Salon + SAM', '1', '10', 9.9, non, {
      lnc: { aiu: 9.9, aue: 9.9, cfg: '10' },
      note: `Donne sur la véranda (espace tampon solarisé Sud, parois non isolées). ${R}un seul mur au sud, sans contact avec l’extérieur, véranda sur toute la longueur.`
    }),
    mur('Mur 2 Sud', 'Salon + SAM', '1', '1', 2, non, { doublage: '3', note: `${R}ce mur n’existe pas (un seul mur au sud).` }),
    mur('Mur 3 Nord', 'Ch. P + Ch. D', '2', '1', 15, iti4, { note: 'Isolant : BA13 + 40 mm de laine de roche.' }),
    mur('Mur 4 Ouest', 'Salon + SAM + Entrée', '4', '1', 31, non, {
      note: `${R}surface (4,4 + 3,5 + 1,9) × 2,5 = 24,5 m² ; enduit Granomural dense 3 mm, λ = 0,066 W/(m·K).`
    }),
    mur('Mur 5 Ouest', 'Ch. P + Ch. C', '4', '1', 9, iti4, { note: `Isolant : BA13 + 40 mm de laine de roche. ${R}surface (3,6 + 3,7) × 2,5 = 18,3 m².` }),
    mur('Mur 6 Est', 'Ch. D', '3', '8', 12, iti4, {
      lnc: { aiu: 12, aue: 50, cfg: '4' },
      note: 'Donne sur le garage (Aiu 12 m² et Aue 50 m², non isolés). Isolant : BA13 + 40 mm de laine de roche.'
    }),
    mur('Mur 7 Est', 'SAS', '3', '4', 8, non, { lnc: { aiu: 8, aue: 8, cfg: '2' }, note: `Donne sur un local à usage autre que d’habitation. ${R}espaces clos sans contact avec l’extérieur.` }),
    mur('Mur 8 Est', 'WC + SDB + Cuisine + SAM', '3', '1', 23.87, non, { doublage: '3', note: `${R}enduit Granomural dense, λ = 0,066 W/(m·K).` })
  ];
  const M = Object.fromEntries(d.murs.map((m, i) => [i + 1, m.id]));

  d.planchersBas = [
    {
      id: uid(),
      libelle: 'Plancher sur vide sanitaire',
      photos: [],
      adjacence: '3',
      surface: 130,
      type: '11',
      perimetre: 82,
      isolation: iso('periode', { periodeIsolation: '2', typeIsolation: '3' }),
      note: `Isolation sous chape flottante, année d’isolation par défaut (1948-1974). Surface déperditive 130 m². ${R}périmètre de la maison (17,80 + 7,40) × 2 = 50,4 m, dont 6 m contre le garage chauffé par la chaudière et 7,5 m protégés par la véranda, soit 36,4 m exposés.`
    }
  ];
  d.planchersHauts = [
    {
      id: uid(),
      libelle: 'Plafond sous comble faiblement ventilé',
      photos: [],
      adjacence: '12',
      surface: 130,
      type: '10',
      lnc: { aiu: 130, aue: 170, cfg: '4' },
      isolation: iso('epaisseur', { source: 'mesure', epaisseur: 40, typeIsolation: '4' }),
      note: 'Plafond sous solives bois, 40 cm d’isolant. Comble : Aiu 130 m², Aue 170 m² non isolée.'
    }
  ];

  const T62 = `${R}menuiseries Tryba T62, dormant de 62 mm (et non 5 cm).`;
  const baie = (libelle: string, piece: string, mur: number, orientation: string, surface: number, typeBaie: string, fermeture: string, masques: Partial<Baie>, note: string, gaz = '2'): Baie => ({
    id: uid(),
    libelle,
    piece,
    photos: [],
    murId: M[mur],
    orientation,
    surface,
    nombre: 1,
    typeBaie,
    menuiserie: '5',
    vitrage: '2',
    gaz,
    epaisseurLame: 16,
    vir: false,
    pose: '2',
    fermeture,
    uw: 1.3,
    sourceUw: 'justificatif' as const,
    largeurDormant: 5,
    ...masques,
    note
  });
  d.baies = [
    baie('Fenêtre 1 Est', '', 8, '3', 1.3, '5', '3', { masqueLointain: 60 }, `${R}cette fenêtre n’existe pas.`),
    baie('Fenêtre 2 Est', 'WC', 8, '3', 0.33, '4', '1', { masqueLointain: 60 }, `Oscillante. ${T62}`),
    baie('Fenêtre 3 Est', 'SDB', 8, '3', 0.5, '4', '1', { masqueLointain: 60 }, `Oscillante. ${T62}`),
    baie('Fenêtre 4 Sud', '', 1, '1', 0.5, '4', '1', { masqueLointain: 60 }, `${R}cette fenêtre n’existe pas.`),
    baie('Fenêtre 5 Nord', 'Ch. P', 3, '2', 2, '4', '3', { masqueLointain: 30 }, `${R}lame argon/krypton comme les autres fenêtres (saisie « air » au rapport). ${T62}`, '1'),
    baie('Fenêtre 6 Nord', 'Ch. D', 3, '2', 2, '4', '3', { masqueLointain: 30 }, `${T62}`),
    baie('Fenêtre 7 Ouest', 'Ch. P', 5, '4', 2, '4', '3', { inclinaison: '1', masqueLointain: 0 }, `Inclinaison saisie ≤ 25° au rapport (sans doute une erreur de saisie pour une fenêtre). ${T62}`),
    baie('Fenêtre 8 Ouest', 'Ch. C', 4, '4', 2, '4', '3', { masqueLointain: 0 }, `${T62}`),
    baie('Fenêtre 9 Ouest', 'Salon', 4, '4', 2, '4', '3', { masqueProche: { type: 'auvent', avancee: 1 }, masqueLointain: 0 }, `Auvent : avancée « < 2 m » au rapport, saisie 1 m (tranche 1 à 2 m). ${T62}`),
    baie('Fenêtre 10 Ouest', 'SAM', 4, '4', 2, '4', '3', { masqueProche: { type: 'auvent', avancee: 1 }, masqueLointain: 0 }, `Auvent : avancée « < 2 m » au rapport, saisie 1 m (tranche 1 à 2 m). ${T62}`),
    baie('Fenêtre 11 Est', 'Cuisine', 8, '3', 2, '4', '3', { masqueLointain: 30 }, `${T62}`),
    baie('Porte-fenêtre 1 Sud', 'Salon', 1, '1', 3.3, '8', '3', { masqueProche: { type: 'balcon', avancee: 1 }, masqueLointain: 60 }, `Fond et flanc de loggia : avancée « < 2 m » au rapport, saisie 1 m. ${R}surface 2,7 m² dont 1,6 m² de vitrage ; entièrement couverte par la véranda (vitrage 4/20/4), adjacence à intégrer. ${T62}`),
    baie('Porte-fenêtre 2 Sud', 'SAM', 1, '1', 3.3, '8', '3', { masqueProche: { type: 'balcon', avancee: 1 }, masqueLointain: 0 }, `Fond et flanc de loggia : avancée « < 2 m » au rapport, saisie 1 m. ${R}entièrement couverte par la véranda (vitrage 4/20/4), adjacence à intégrer. ${T62}`)
  ];
  d.portes = [
    { id: uid(), libelle: 'Porte 1 (entrée)', photos: [], murId: M[4], surface: 2, type: '13', pose: '2', adjacence: '1', largeurDormant: 5, note: `Joints d’étanchéité. ${R}porte Bel’M Haute Isolation, U = 0,907 (document fourni), 90 cm de large.` },
    { id: uid(), libelle: 'Porte 2 (SAS)', photos: [], murId: M[7], surface: 2, type: '2', pose: '2', adjacence: '4', largeurDormant: 5, note: `Joints d’étanchéité. ${R}sans contact avec l’extérieur, à considérer comme une porte intérieure ; 80 cm de large.` }
  ];
  // Ponts thermiques relevés au rapport (longueurs en m)
  const B = (i: number) => d.baies[i - 1].id;
  const pt = (libelle: string, liaison: string, mur: number, autreId: string, longueur: number, note?: string) => ({ id: uid(), libelle, photos: [], liaison, murId: M[mur], autreId, longueur, note });
  const PB = d.planchersBas[0].id;
  const nexistePas = `${R}la fenêtre n’existe pas, ce pont thermique non plus.`;
  d.ponts = [
    pt('PT 1 Mur 8 / Fenêtre 1', '5', 8, B(1), 5, nexistePas),
    pt('PT 2 Mur 8 / Fenêtre 2', '5', 8, B(2), 3, `${R}périmètre 1,6 m (1,80 au plus).`),
    pt('PT 3 Mur 8 / Fenêtre 3', '5', 8, B(3), 3, `${R}périmètre 2 m (2,20 au plus).`),
    pt('PT 4 Mur 1 / Fenêtre 4', '5', 1, B(4), 3, nexistePas),
    pt('PT 5 Mur 4 / Fenêtre 8', '5', 4, B(8), 5),
    pt('PT 6 Mur 4 / Fenêtre 9', '5', 4, B(9), 5),
    pt('PT 7 Mur 4 / Fenêtre 10', '5', 4, B(10), 5),
    pt('PT 8 Mur 8 / Fenêtre 11', '5', 8, B(11), 5),
    pt('PT 9 Mur 1 / Porte-fenêtre 1', '5', 1, B(12), 6),
    pt('PT 10 Mur 1 / Porte-fenêtre 2', '5', 1, B(13), 6),
    pt('PT 11 Mur 4 / Porte 1', '5', 4, d.portes[0].id, 5, `${R}porte de 90 cm de large.`),
    pt('PT 12 Mur 7 / Porte 2', '5', 7, d.portes[1].id, 5, `${R}porte de 80 cm de large, donnant sur le SAS sans contact extérieur.`),
    pt('PT 13 Mur 1 / Plancher', '1', 1, PB, 6.6, `${R}mur sans contact extérieur (véranda).`),
    pt('PT 14 Mur 2 / Plancher', '1', 2, PB, 0.8, `${R}n’existe pas (un seul mur au sud).`),
    pt('PT 15 Mur 3 / Plancher', '1', 3, PB, 7.4),
    pt('PT 16 Mur 4 / Plancher', '1', 4, PB, 15.1),
    pt('PT 17 Mur 5 / Plancher', '1', 5, PB, 4.3),
    pt('PT 18 Mur 6 / Plancher', '1', 6, PB, 4.6),
    pt('PT 19 Mur 7 / Plancher', '1', 7, PB, 3.9),
    pt('PT 20 Mur 8 / Plancher', '1', 8, PB, 10.8, `${R}les liaisons plancher totalisent 53,5 m pour un périmètre de 50,4 m, dont 6 m contre le garage chauffé et 7,5 m contre la véranda.`)
  ];
  d.ventilation = { type: '5', plusieursFacades: true, source: 'mesure', photos: [] };
  d.chauffages = [
    {
      id: uid(),
      libelle: 'Chaudière électrique + insert bois en appoint',
      photos: [],
      generateur: '106',
      appoint: '23',
      energie: '1',
      emetteur: '38',
      part: 63.75 / 126.75,
      reseauIsole: false,
      regulationPiece: true,
      intermittence: '1',
      tempDistribution: '4',
      source: 'mesure',
      note: `Chaudière électrique 1995 (estimée), insert bûches « avant 1990 » (1972 au rapport). Radiateurs bitube avec robinets thermostatiques, distribution > 65 °C. Surface chauffée 63,75 m². ${R}insert installé en mai 1999 (facture fournie).`
    },
    {
      id: uid(),
      libelle: 'Chaudière fioul (relève)',
      photos: [],
      generateur: '79',
      energie: '3',
      emetteur: '38',
      part: 63 / 126.75,
      reseauIsole: false,
      regulationPiece: true,
      intermittence: '2',
      tempDistribution: '4',
      ventouse: false,
      veilleuse: false,
      regulationCombustion: false,
      source: 'mesure',
      note: `Chaudière fioul standard 1995 (estimée), sans ventouse ni veilleuse, programmateur sans réduit. Surface chauffée 63 m². ${R}régulation différentielle avec sonde extérieure, eau régulée sous 60 °C ; émetteurs de la même année que le générateur.`
    }
  ];
  d.ecs = [
    {
      id: uid(),
      libelle: 'Ballon électrique 200 L',
      photos: [],
      generateur: '71',
      energie: '1',
      volume: 200,
      dansVolumeChauffe: false,
      source: 'mesure',
      note: `Ballon vertical catégorie C, production hors volume habitable. ${R}installé en 2008 (facture fournie), pas en 1972.`
    }
  ];
  d.scenarios = [
    { travaux: ['murs_ite', 'cet', 'pac'] },
    { travaux: ['murs_ite', 'cet', 'pac'], justification: 'Le rapport ajoute un chauffe-eau solaire (pack 2, 5 700 à 8 600 €), absent du catalogue de l’app.' }
  ];
  return d;
}

/**
 * La même maison avec les corrections du propriétaire appliquées (relevés et factures),
 * pour comparer l'étiquette de la méthode appliquée à la maison réelle à celle du rapport.
 */
export function dossierDemoCorrige(): Dossier {
  const d = dossierDemo();
  d.reference = 'DÉMO · 8986 corrigé';
  d.general.hsp = 2.5;
  const C = 'Corrigé selon le propriétaire : ';
  const mur = (n: string) => d.murs.find((m) => m.libelle === n)!;
  const baie = (n: string) => d.baies.find((b) => b.libelle === n)!;
  const sans = (ids: string[]) => ids.filter(Boolean);

  // Un seul mur au sud, entièrement derrière la véranda ; le SAS (mur 7) est un espace clos chauffé.
  const mur2 = mur('Mur 2 Sud').id;
  const f1 = baie('Fenêtre 1 Est').id;
  const f4 = baie('Fenêtre 4 Sud').id;
  const porte2 = d.portes[1].id;
  d.murs = d.murs.filter((m) => m.id !== mur2);
  mur('Mur 4 Ouest').surface = 24.5;
  mur('Mur 5 Ouest').surface = 18.3;
  Object.assign(mur('Mur 7 Est'), { adjacence: '22', lnc: undefined, note: `${C}espace clos sans contact avec l’extérieur (SAS), donc non déperditif.` });
  d.baies = d.baies.filter((b) => b.id !== f1 && b.id !== f4);
  d.portes = d.portes.filter((p) => p.id !== porte2);
  d.ponts = d.ponts!.filter((p) => !sans([mur2, f1, f4, porte2]).includes(p.autreId ?? '') && p.murId !== mur2 && p.murId !== mur('Mur 7 Est').id);
  d.ponts.find((p) => p.libelle.startsWith('PT 2 '))!.longueur = 1.6;
  d.ponts.find((p) => p.libelle.startsWith('PT 3 '))!.longueur = 2;

  // Menuiseries Tryba T62 (dormant 62 mm), lame argon partout, portes-fenêtres de 2,7 m².
  d.baies.forEach((b) => (b.largeurDormant = 6.2));
  baie('Fenêtre 5 Nord').gaz = '2';
  baie('Porte-fenêtre 1 Sud').surface = 2.7;
  baie('Porte-fenêtre 2 Sud').surface = 2.7;
  Object.assign(d.portes[0], { u: 0.907, largeurDormant: 6.2 });

  d.planchersBas[0].perimetre = 50.4;
  d.planchersBas[0].note = `${C}périmètre (17,80 + 7,40) × 2 = 50,4 m. Le propriétaire estime 36,4 m exposés (6 m contre le garage, 7,5 m contre la véranda).`;

  // Systèmes : VMC remplacée en 2025-2026, insert de 1999, émetteurs de l'époque des chaudières, eau régulée sous 60 °C.
  d.ventilation.type = '6';
  const [ch1, ch2] = d.chauffages;
  Object.assign(ch1, { appoint: '27', periodeEmetteur: '2' });
  Object.assign(ch2, { emetteur: '39', tempDistribution: '3', periodeEmetteur: '2' });
  return d;
}
