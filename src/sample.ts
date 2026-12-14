import type { Dossier } from './model';
import { uid } from './model';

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
    reference: `DPE-${today.slice(0, 4)}-${String(n).padStart(5, '0')}`,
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
    audit: []
  };
}

/** Maison de démonstration (années 80, chaudière gaz) pour découvrir l'app. */
export function dossierDemo(): Dossier {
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
