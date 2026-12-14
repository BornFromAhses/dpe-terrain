import { useEffect, useRef, useState } from 'react';
import {
  ADJ_MUR,
  ADJ_PB,
  ADJ_PH,
  ADJ_PORTE,
  ALTITUDES,
  CLIMS,
  DOUBLAGES,
  FAMILLES_CH,
  FAMILLES_ECS,
  FERMETURES,
  GAZ,
  INCLINAISONS,
  LIAISONS,
  MASQUES_PROCHES,
  INERTIES,
  INTERMITTENCES,
  LNC_CFG,
  MATERIAUX_MUR,
  MENUISERIES,
  ORIENTATIONS,
  PERIODES,
  POSES,
  TYPES_BAIE,
  TYPES_PB,
  TYPES_PH,
  TYPES_PORTE,
  VENTILATIONS,
  VITRAGES,
  ZONES,
  classeAltitude,
  departement,
  emetteurs,
  energieEcs,
  energiePour,
  famillePourGenerateur,
  familleEcs,
  label,
  modelesCh,
  modelesEcs,
  periodePourAnnee,
  zonePourDepartement,
  type Option
} from '../engine/catalog';
import { SECTEURS_MASQUE, isLnc, pontsThermiques, surfaceNetteMur, surfaceOuvertures } from '../engine/builder';
import { estParDefaut } from '../lib/controle';
import { altitude, chercherAdresse, type AdresseBan } from '../lib/geo';
import type { Baie, Chauffage, Clim, Dossier, Ecs, Lnc, Mur, PlancherBas, PlancherHaut, PontThermique, Porte, Veranda as VerandaT } from '../model';
import { uid } from '../model';
import { Choix, Field, Num, Select, SOURCES, Text, Toggle } from '../ui/fields';
import { Liste } from '../ui/liste';
import { Photos } from '../ui/photos';
import { IsolationEditor } from './Isolation';

export interface SectionProps {
  d: Dossier;
  update: (fn: (x: Dossier) => void, champ?: string, valeur?: unknown) => void;
  locked: boolean;
  focusId?: string;
  enLigne: boolean;
}

const m2 = (v: number) => `${v.toFixed(1).replace('.', ',')} m²`;
const orient = (id: string) => ORIENTATIONS.find((o) => o.value === id)?.label ?? '';
const court = (s: string, n = 42) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/* ------------------------------------------------------------------ Généralités */

export function General({ d, update, locked, enLigne }: SectionProps) {
  const g = d.general;
  const setG = (p: Partial<Dossier['general']>) => update((x) => Object.assign(x.general, p), Object.keys(p)[0], Object.values(p)[0]);
  const setC = (p: Partial<Dossier['commanditaire']>) => update((x) => Object.assign(x.commanditaire, p), 'commanditaire', Object.values(p)[0]);
  const choisirAdresse = async (a: AdresseBan) => {
    const zone = zonePourDepartement(departement(a.codePostal, a.codeInsee));
    update((x) => {
      x.adresse = { ...x.adresse, ...a };
      if (zone) x.general.zone = zone;
    }, 'adresse', a.label);
    const z = await altitude(a.lat, a.lon).catch(() => null);
    if (z !== null) update((x) => (x.general.altitude = classeAltitude(z)), 'altitude', z);
  };
  return (
    <>
      <section className="bloc">
        <h2>Le bien</h2>
        <Field label="Adresse" wide hint={enLigne ? 'Commencez à taper, choisissez dans la liste : zone climatique et altitude sont déduites.' : 'Hors ligne : saisissez le code postal, la zone climatique est déduite du département.'}>
          <AdresseInput d={d} disabled={locked} enLigne={enLigne} onPick={choisirAdresse} onText={(label) => update((x) => (x.adresse.label = label), 'adresse', label)} />
        </Field>
        <div className="grid">
          <Field label="Code postal">
            <Text
              value={d.adresse.codePostal}
              disabled={locked}
              onChange={(cp) =>
                update((x) => {
                  x.adresse.codePostal = cp;
                  const z = cp.length === 5 ? zonePourDepartement(departement(cp, x.adresse.codeInsee)) : '';
                  if (z) x.general.zone = z;
                }, 'code postal', cp)
              }
            />
          </Field>
          <Field label="Commune">
            <Text value={d.adresse.commune} disabled={locked} onChange={(commune) => update((x) => (x.adresse.commune = commune), 'commune', commune)} />
          </Field>
          <Field label="Complément (bâtiment, étage, lot)" wide>
            <Text value={d.adresse.complement} disabled={locked} onChange={(complement) => update((x) => (x.adresse.complement = complement), 'complément adresse', complement)} />
          </Field>
        </div>
        <Field label="Type de bien" wide>
          <Choix
            value={g.typeBien}
            disabled={locked}
            onChange={(typeBien) => setG({ typeBien })}
            options={[
              { value: 'maison', label: 'Maison individuelle' },
              { value: 'appartement', label: 'Appartement' }
            ]}
          />
        </Field>
        <div className="grid">
          <Field label="Année de construction" hint={g.periode ? `Période : ${label('periode_construction', g.periode)}` : undefined}>
            <Num value={g.annee} disabled={locked} onChange={(annee) => setG(annee && annee > 1000 ? { annee, periode: periodePourAnnee(annee) } : { annee })} />
          </Field>
          <Field label="Période de construction">
            <Select value={g.periode} disabled={locked} options={PERIODES} onChange={(periode) => setG({ periode })} />
          </Field>
          <Field label="Surface de référence (Sref)" hint={g.sref && g.sref <= 40 ? 'Petite surface : seuils d’étiquette adaptés appliqués' : undefined}>
            <Num value={g.sref} disabled={locked} unit="m²" calc onChange={(sref) => setG({ sref: sref ?? 0 })} />
          </Field>
          <Field label="Hauteur sous plafond moyenne">
            <Num value={g.hsp} disabled={locked} unit="m" onChange={(hsp) => setG({ hsp: hsp ?? 2.5 })} />
          </Field>
          <Field label="Niveaux du logement">
            <Num value={g.niveaux} disabled={locked} min={1} onChange={(niveaux) => setG({ niveaux: Math.max(1, Math.round(niveaux ?? 1)) })} />
          </Field>
          {g.typeBien === 'appartement' && (
            <>
              <Field label="Étage">
                <Num value={g.etage} disabled={locked} onChange={(etage) => setG({ etage })} />
              </Field>
              <Field label="Niveaux de l’immeuble">
                <Num value={g.niveauxImmeuble} disabled={locked} min={1} onChange={(niveauxImmeuble) => setG({ niveauxImmeuble })} />
              </Field>
            </>
          )}
        </div>
      </section>
      <section className="bloc">
        <h2>Climat et inertie</h2>
        <div className="grid">
          <Field label="Zone climatique" hint={d.adresse.codePostal ? `Déduite du département ${departement(d.adresse.codePostal, d.adresse.codeInsee)}` : undefined}>
            <Select value={g.zone} disabled={locked} options={ZONES} onChange={(zone) => setG({ zone })} />
          </Field>
          <Field label="Altitude">
            <Select value={g.altitude} disabled={locked} options={ALTITUDES} onChange={(altitude) => setG({ altitude })} />
          </Field>
          <Field label="Inertie du logement">
            <Select value={g.inertie} disabled={locked} options={INERTIES} onChange={(inertie) => setG({ inertie })} />
          </Field>
        </div>
        <Toggle checked={g.materiauxAnciens} disabled={locked} onChange={(materiauxAnciens) => setG({ materiauxAnciens })} label="Bâtiment en matériaux anciens (pierre, terre, pan de bois)" />
      </section>
      <section className="bloc">
        <h2>Mission</h2>
        <div className="grid">
          <Field label="Date de visite" hint={d.dateVisite >= '2027-01-01' ? 'Électricité : coefficient 1,7' : 'Électricité : coefficient 1,9'}>
            <Text type="date" value={d.dateVisite} disabled={locked} onChange={(dateVisite) => update((x) => (x.dateVisite = dateVisite), 'date de visite', dateVisite)} />
          </Field>
          <Field label="Date d’établissement">
            <Text type="date" value={d.dateEtablissement} disabled={locked} onChange={(v) => update((x) => (x.dateEtablissement = v), 'date d’établissement', v)} />
          </Field>
          <Field label="Commanditaire">
            <Select
              value={d.commanditaire.qualite}
              disabled={locked}
              onChange={(qualite) => setC({ qualite })}
              options={[
                { value: 'PROPRIETAIRE', label: 'Propriétaire' },
                { value: 'MANDATAIRE', label: 'Mandataire (agence, notaire)' },
                { value: 'SYNDIC', label: 'Syndic' },
                { value: 'LOCATAIRE', label: 'Locataire' }
              ]}
            />
          </Field>
          <Field label="Nom ou raison sociale">
            <Text value={d.commanditaire.nom} disabled={locked} onChange={(nom) => setC({ nom })} />
          </Field>
          <Field label="Téléphone">
            <Text type="tel" value={d.commanditaire.telephone} disabled={locked} onChange={(telephone) => setC({ telephone })} />
          </Field>
          <Field label="E-mail">
            <Text type="email" value={d.commanditaire.email} disabled={locked} onChange={(email) => setC({ email })} />
          </Field>
          <Field label="Adresse de facturation" wide>
            <Text value={d.commanditaire.adresseFacturation} disabled={locked} onChange={(adresseFacturation) => setC({ adresseFacturation })} />
          </Field>
        </div>
      </section>
    </>
  );
}

function AdresseInput({ d, disabled, enLigne, onPick, onText }: { d: Dossier; disabled: boolean; enLigne: boolean; onPick: (a: AdresseBan) => void; onText: (s: string) => void }) {
  const [q, setQ] = useState(d.adresse.label);
  const [res, setRes] = useState<AdresseBan[]>([]);
  const ctrl = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!enLigne || q === d.adresse.label) return;
    const t = setTimeout(() => {
      ctrl.current?.abort();
      ctrl.current = new AbortController();
      chercherAdresse(q, ctrl.current.signal).then(setRes).catch(() => setRes([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q, enLigne, d.adresse.label]);
  return (
    <div className="autocomplete">
      <input
        className="input"
        value={q}
        disabled={disabled}
        placeholder="N°, rue, ville"
        autoComplete="off"
        onChange={(e) => {
          setQ(e.target.value);
          onText(e.target.value);
        }}
      />
      {res.length > 0 && (
        <ul className="suggestions" role="listbox">
          {res.map((a) => (
            <li key={a.banId}>
              <button
                type="button"
                onClick={() => {
                  setQ(a.label);
                  setRes([]);
                  onPick(a);
                }}
              >
                {a.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      {d.adresse.banId && <span className="ok-mark">Adresse vérifiée (BAN)</span>}
    </div>
  );
}

/* ------------------------------------------------------------------ Parois */

function LncEditor({ lnc, surface, onChange, disabled }: { lnc?: Lnc; surface: number; onChange: (l: Lnc) => void; disabled: boolean }) {
  const l = lnc ?? { aiu: surface, aue: surface, cfg: '2' };
  return (
    <div className="grid sous-bloc">
      <Field label="Isolation local chauffé / local non chauffé" wide>
        <Select value={l.cfg} disabled={disabled} options={LNC_CFG} onChange={(cfg) => onChange({ ...l, cfg })} />
      </Field>
      <Field label="Surface entre logement et local (Aiu)">
        <Num value={l.aiu} disabled={disabled} unit="m²" calc onChange={(aiu) => onChange({ ...l, aiu: aiu ?? 0 })} />
      </Field>
      <Field label="Surface entre local et extérieur (Aue)">
        <Num value={l.aue} disabled={disabled} unit="m²" calc onChange={(aue) => onChange({ ...l, aue: aue ?? 0 })} />
      </Field>
    </div>
  );
}

const isoInit = () => ({ methode: 'inconnue' as const, source: 'defaut' as const });
const defautBadge = (d: Dossier) => (x: { id: string }) => (estParDefaut(d, x.id) ? 'Valeur par défaut' : undefined);

export function Murs(props: SectionProps) {
  const { d } = props;
  return (
    <>
      <MursListe {...props} />
      {(d.veranda || d.murs.some((m) => m.adjacence === '10')) && <Veranda {...props} />}
    </>
  );
}

function Veranda({ d, update, locked }: SectionProps) {
  const v = d.veranda;
  const set = (p: Partial<VerandaT>) => update((x) => (x.veranda = { ...x.veranda!, ...p }), 'veranda');
  if (!v)
    return (
      <section className="bloc">
        <h2>Véranda (espace tampon solarisé)</h2>
        <p className="intro">Un mur donne sur une véranda : décrivez-la pour compter ses apports solaires (3CL §6.3).</p>
        {!locked && (
          <button type="button" className="btn" onClick={() => update((x) => (x.veranda = { cfg: '10', menuiserie: '5', vitrage: '2', vir: false, baies: [] }), 'veranda')}>
            Décrire la véranda
          </button>
        )}
      </section>
    );
  return (
    <section className="bloc">
      <h2>Véranda (espace tampon solarisé)</h2>
      <div className="grid">
        <Field label="Isolation et orientation" wide>
          <Select value={v.cfg} disabled={locked} options={LNC_CFG.filter((o) => +o.value >= 6)} onChange={(cfg) => set({ cfg })} />
        </Field>
        <Field label="Menuiseries de la véranda">
          <Select value={v.menuiserie} disabled={locked} options={MENUISERIES} onChange={(menuiserie) => set({ menuiserie })} />
        </Field>
        <Field label="Vitrage">
          <Select value={v.vitrage} disabled={locked} options={VITRAGES.slice(0, 3)} onChange={(vitrage) => set({ vitrage })} />
        </Field>
        <Field label="Vitrage peu émissif" wide>
          <Toggle checked={v.vir} disabled={locked} onChange={(vir) => set({ vir })} label="Couche à isolation renforcée (VIR)" />
        </Field>
      </div>
      <h3 className="sous-titre">Parois vitrées de la véranda vers l’extérieur</h3>
      {v.baies.map((b, k) => (
        <div className="ligne-masque" key={b.id}>
          <Field label="Orientation">
            <Select value={b.orientation} disabled={locked} options={ORIENTATIONS} onChange={(orientation) => set({ baies: v.baies.map((x, j) => (j === k ? { ...x, orientation } : x)) })} />
          </Field>
          <Field label="Inclinaison">
            <Select value={b.inclinaison} disabled={locked} options={INCLINAISONS} onChange={(inclinaison) => set({ baies: v.baies.map((x, j) => (j === k ? { ...x, inclinaison } : x)) })} />
          </Field>
          <Field label="Surface">
            <Num value={b.surface} disabled={locked} unit="m²" calc onChange={(surface) => set({ baies: v.baies.map((x, j) => (j === k ? { ...x, surface: surface ?? 0 } : x)) })} />
          </Field>
          {!locked && (
            <button type="button" className="btn ghost danger" onClick={() => set({ baies: v.baies.filter((_, j) => j !== k) })}>
              Retirer
            </button>
          )}
        </div>
      ))}
      {!locked && (
        <div className="carte-actions">
          <button type="button" className="btn ghost" onClick={() => set({ baies: [...v.baies, { id: uid(), orientation: '1', inclinaison: '3', surface: 0, nombre: 1 }] })}>
            + Paroi vitrée
          </button>
          <button type="button" className="btn ghost danger" onClick={() => update((x) => delete x.veranda, 'veranda')}>
            Supprimer la véranda
          </button>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ Ponts thermiques */

const AUTRES_PT: Record<string, (d: Dossier) => { id: string; libelle: string }[]> = {
  '1': (d) => d.planchersBas,
  '2': () => [],
  '3': (d) => d.planchersHauts,
  '4': () => [],
  '5': (d) => [...d.baies, ...d.portes]
};

/** Ponts thermiques forfaitaires de l'app, convertis en liste éditable. */
function pontsDepuisParois(d: Dossier): PontThermique[] {
  const parRef = (r: string) => {
    const m = /^(M|PB|PH|B|P)(\d+)$/.exec(r)!;
    const l = { M: d.murs, PB: d.planchersBas, PH: d.planchersHauts, B: d.baies, P: d.portes }[m[1] as 'M'];
    return l[+m[2]].id;
  };
  return pontsThermiques(d).map(({ donnee_entree: p }) => ({
    id: uid(),
    libelle: String(p.description),
    photos: [],
    liaison: String(p.enum_type_liaison_id),
    murId: parRef(String(p.reference_1)),
    autreId: p.reference_2 ? parRef(String(p.reference_2)) : undefined,
    longueur: Number(p.l)
  }));
}

export function Ponts({ d, update, locked, focusId }: SectionProps) {
  const murs: Option[] = d.murs.map((m) => ({ value: m.id, label: m.libelle }));
  if (!d.ponts)
    return (
      <section className="bloc">
        <h2>Ponts thermiques</h2>
        <p className="intro">
          Pour l’instant, l’app estime les liaisons à partir des parois (longueurs déduites des surfaces). Relevez-les pour saisir chaque liaison avec sa longueur mesurée (3CL §3.4).
        </p>
        {!locked && (
          <button type="button" className="btn" onClick={() => update((x) => (x.ponts = pontsDepuisParois(x)), 'ponts')}>
            Relever les ponts thermiques
          </button>
        )}
      </section>
    );
  return (
    <section className="bloc">
      <h2>Ponts thermiques</h2>
      <p className="intro">Une ligne par liaison. Le coefficient k vient des tables de la méthode selon l’isolation des parois, la pose et le dormant des menuiseries.</p>
      <Liste<PontThermique>
        items={d.ponts}
        focusId={focusId}
        disabled={locked}
        onChange={(ponts, champ) => update((x) => (x.ponts = ponts), champ)}
        ajouter="Ajouter un pont thermique"
        vide="Aucun pont thermique."
        nouveau={() => ({ id: uid(), libelle: `Pont thermique ${d.ponts!.length + 1}`, photos: [], liaison: '1', murId: d.murs[0]?.id ?? '', autreId: d.planchersBas[0]?.id, longueur: 0 })}
        resume={(p) => (
          <>
            {court(label('type_liaison', p.liaison), 30)} · {p.longueur.toFixed(2).replace('.', ',')} m
          </>
        )}
        alerte={(p) => (!p.murId || p.longueur <= 0 ? 'À compléter' : undefined)}
        editeur={(p, set) => {
          const autres = AUTRES_PT[p.liaison](d).map((x) => ({ value: x.id, label: x.libelle }));
          return (
            <div className="grid">
              <Field label="Liaison" wide>
                <Select value={p.liaison} disabled={locked} options={LIAISONS} onChange={(liaison) => set({ liaison, autreId: AUTRES_PT[liaison](d)[0]?.id })} />
              </Field>
              <Field label="Mur">
                <Select value={p.murId} disabled={locked} options={murs} onChange={(murId) => set({ murId })} />
              </Field>
              {autres.length > 0 && (
                <Field label={p.liaison === '5' ? 'Menuiserie' : 'Plancher'}>
                  <Select value={p.autreId} disabled={locked} options={autres} onChange={(autreId) => set({ autreId })} />
                </Field>
              )}
              <Field label="Longueur">
                <Num value={p.longueur} disabled={locked} unit="m" calc onChange={(longueur) => set({ longueur: longueur ?? 0 })} />
              </Field>
              <Field label="k justifié (facultatif)" hint="Laissez vide pour la valeur des tables">
                <Num value={p.k} disabled={locked} unit="W/m.K" onChange={(k) => set({ k: k || undefined })} />
              </Field>
            </div>
          );
        }}
      />
      {!locked && (
        <div className="carte-actions">
          <button type="button" className="btn ghost danger" onClick={() => update((x) => delete x.ponts, 'ponts')}>
            Revenir aux valeurs estimées par l’app
          </button>
        </div>
      )}
    </section>
  );
}

function MursListe({ d, update, locked, focusId }: SectionProps) {
  return (
    <section className="bloc">
      <h2>Murs</h2>
      <p className="intro">Un mur par façade et par composition. Les fenêtres et portes rattachées sont déduites automatiquement de la surface.</p>
      <Liste<Mur>
        items={d.murs}
        focusId={focusId}
        disabled={locked}
        onChange={(murs, champ) => update((x) => (x.murs = murs), champ)}
        ajouter="Ajouter un mur"
        vide="Aucun mur. Commencez par la façade d’entrée."
        alerte={defautBadge(d)}
        nouveau={() => {
          const prev = d.murs[d.murs.length - 1];
          return prev
            ? { ...structuredClone(prev), id: uid(), libelle: `Mur ${d.murs.length + 1}`, photos: [], piece: undefined }
            : { id: uid(), libelle: 'Mur 1', photos: [], orientation: '1', adjacence: '1', surface: 0, materiau: '1', doublage: '1', isolation: isoInit() };
        }}
        resume={(m) => {
          const o = surfaceOuvertures(d, m.id);
          return (
            <>
              {orient(m.orientation)} · {m2(m.surface)}
              {o > 0 && ` (net ${m2(surfaceNetteMur(d, m))})`} · {court(label('type_adjacence', m.adjacence), 24)}
            </>
          );
        }}
        editeur={(m, set) => {
          const o = surfaceOuvertures(d, m.id);
          return (
            <>
              <div className="grid">
                <Field label="Orientation" wide>
                  <Choix value={m.orientation} disabled={locked} options={ORIENTATIONS.slice(0, 4)} onChange={(orientation) => set({ orientation })} />
                </Field>
                <Field label="Surface brute (ouvertures comprises)" hint={o > 0 ? (o > m.surface ? <span className="err">Ouvertures ({m2(o)}) supérieures à la surface du mur</span> : `Ouvertures ${m2(o)} · surface déperditive ${m2(surfaceNetteMur(d, m))}`) : undefined}>
                  <Num value={m.surface} disabled={locked} unit="m²" calc onChange={(surface) => set({ surface: surface ?? 0 })} />
                </Field>
                <Field label="Donne sur">
                  <Select value={m.adjacence} disabled={locked} options={ADJ_MUR} onChange={(adjacence) => set({ adjacence })} />
                </Field>
              </div>
              {isLnc(m.adjacence) && <LncEditor lnc={m.lnc} surface={m.surface} disabled={locked} onChange={(lnc) => set({ lnc })} />}
              <div className="grid">
                <Field label="Matériau de structure" wide>
                  <Select value={m.materiau} disabled={locked} options={MATERIAUX_MUR} onChange={(materiau) => set({ materiau })} />
                </Field>
                <Field label="Épaisseur de la structure">
                  <Num value={m.epaisseurStructure} disabled={locked} unit="cm" onChange={(epaisseurStructure) => set({ epaisseurStructure })} />
                </Field>
                <Field label="Doublage">
                  <Select value={m.doublage} disabled={locked} options={DOUBLAGES} onChange={(doublage) => set({ doublage })} />
                </Field>
              </div>
              <IsolationEditor iso={m.isolation} disabled={locked} onChange={(isolation) => set({ isolation }, 'isolation')} />
              <Field label="Preuves" wide>
                <Photos dossierId={d.id} ids={m.photos} libelle={m.libelle} disabled={locked} onChange={(photos) => set({ photos }, 'photos')} />
              </Field>
            </>
          );
        }}
      />
    </section>
  );
}

export function Planchers({ d, update, locked, focusId }: SectionProps) {
  return (
    <section className="bloc">
      <h2>Planchers bas</h2>
      <Liste<PlancherBas>
        items={d.planchersBas}
        focusId={focusId}
        disabled={locked}
        onChange={(l, champ) => update((x) => (x.planchersBas = l), champ)}
        ajouter="Ajouter un plancher"
        vide="Aucun plancher bas."
        alerte={defautBadge(d)}
        nouveau={() => ({
          id: uid(),
          libelle: `Plancher ${d.planchersBas.length + 1}`,
          photos: [],
          adjacence: d.general.typeBien === 'appartement' ? '22' : '5',
          surface: d.general.typeBien === 'maison' ? +(d.general.sref / Math.max(1, d.general.niveaux)).toFixed(1) : d.general.sref,
          type: '9',
          isolation: isoInit()
        })}
        resume={(p) => (
          <>
            {m2(p.surface)} · {court(label('type_plancher_bas', p.type), 26)} · {court(label('type_adjacence', p.adjacence), 24)}
          </>
        )}
        editeur={(p, set) => (
          <>
            <div className="grid">
              <Field label="Surface">
                <Num value={p.surface} disabled={locked} unit="m²" calc onChange={(surface) => set({ surface: surface ?? 0 })} />
              </Field>
              <Field label="Donne sur">
                <Select value={p.adjacence} disabled={locked} options={ADJ_PB} onChange={(adjacence) => set({ adjacence })} />
              </Field>
              <Field label="Type de plancher" wide>
                <Select value={p.type} disabled={locked} options={TYPES_PB} onChange={(type) => set({ type })} />
              </Field>
              {['3', '5', '6'].includes(p.adjacence) && (
                <Field label="Périmètre déperditif" hint="Longueur des murs extérieurs en contact avec ce plancher">
                  <Num value={p.perimetre} disabled={locked} unit="m" onChange={(perimetre) => set({ perimetre })} />
                </Field>
              )}
            </div>
            {isLnc(p.adjacence) && <LncEditor lnc={p.lnc} surface={p.surface} disabled={locked} onChange={(lnc) => set({ lnc })} />}
            {p.adjacence !== '22' && <IsolationEditor iso={p.isolation} disabled={locked} onChange={(isolation) => set({ isolation }, 'isolation')} />}
            <Field label="Preuves" wide>
              <Photos dossierId={d.id} ids={p.photos} libelle={p.libelle} disabled={locked} onChange={(photos) => set({ photos }, 'photos')} />
            </Field>
          </>
        )}
      />
    </section>
  );
}

export function Plafonds({ d, update, locked, focusId }: SectionProps) {
  return (
    <section className="bloc">
      <h2>Plafonds et toitures</h2>
      <Liste<PlancherHaut>
        items={d.planchersHauts}
        focusId={focusId}
        disabled={locked}
        onChange={(l, champ) => update((x) => (x.planchersHauts = l), champ)}
        ajouter="Ajouter un plafond ou une toiture"
        vide="Aucun plafond. Pensez aux combles perdus, rampants et toitures-terrasses."
        alerte={defautBadge(d)}
        nouveau={() => ({
          id: uid(),
          libelle: d.planchersHauts.length ? `Plafond ${d.planchersHauts.length + 1}` : 'Plafond sous combles',
          photos: [],
          adjacence: d.general.typeBien === 'appartement' ? '22' : '12',
          surface: d.general.typeBien === 'maison' ? +(d.general.sref / Math.max(1, d.general.niveaux)).toFixed(1) : d.general.sref,
          type: '14',
          isolation: isoInit()
        })}
        resume={(p) => (
          <>
            {m2(p.surface)} · {court(label('type_plancher_haut', p.type), 26)} · {court(label('type_adjacence', p.adjacence), 24)}
          </>
        )}
        editeur={(p, set) => (
          <>
            <div className="grid">
              <Field label="Surface">
                <Num value={p.surface} disabled={locked} unit="m²" calc onChange={(surface) => set({ surface: surface ?? 0 })} />
              </Field>
              <Field label="Donne sur">
                <Select value={p.adjacence} disabled={locked} options={ADJ_PH} onChange={(adjacence) => set({ adjacence })} />
              </Field>
              <Field label="Type de plafond" wide>
                <Select value={p.type} disabled={locked} options={TYPES_PH} onChange={(type) => set({ type })} />
              </Field>
            </div>
            {isLnc(p.adjacence) && !['11', '12', '13'].includes(p.adjacence) && <LncEditor lnc={p.lnc} surface={p.surface} disabled={locked} onChange={(lnc) => set({ lnc })} />}
            {p.adjacence !== '22' && <IsolationEditor iso={p.isolation} disabled={locked} onChange={(isolation) => set({ isolation }, 'isolation')} />}
            <Field label="Preuves" wide>
              <Photos dossierId={d.id} ids={p.photos} libelle={p.libelle} disabled={locked} onChange={(photos) => set({ photos }, 'photos')} />
            </Field>
          </>
        )}
      />
    </section>
  );
}

/* ------------------------------------------------------------------ Baies et portes */

export function Baies({ d, update, locked, focusId }: SectionProps) {
  const murs: Option[] = d.murs.map((m) => ({ value: m.id, label: `${m.libelle} (${orient(m.orientation)})` }));
  return (
    <>
      <section className="bloc">
        <h2>Fenêtres et portes-fenêtres</h2>
        <p className="intro">Rattachez chaque fenêtre à son mur : sa surface est déduite du mur et son orientation reprise.</p>
        <Liste<Baie>
          items={d.baies}
          focusId={focusId}
          disabled={locked}
          onChange={(l, champ) => update((x) => (x.baies = l), champ)}
          ajouter="Ajouter une fenêtre"
          vide="Aucune fenêtre."
          nouveau={() => {
            const prev = d.baies[d.baies.length - 1];
            const base = prev ? structuredClone(prev) : { typeBaie: '4', menuiserie: '5', vitrage: '2', gaz: '1', epaisseurLame: 16, vir: false, pose: '2', fermeture: '4', sourceUw: 'defaut' as const, surface: 1.4, nombre: 1, orientation: '1' };
            const mur = d.murs[0];
            return { ...base, id: uid(), libelle: `Fenêtre ${d.baies.length + 1}`, photos: [], piece: undefined, murId: prev?.murId ?? mur?.id, orientation: prev?.orientation ?? mur?.orientation ?? '1', uw: undefined, sourceUw: 'defaut' } as Baie;
          }}
          resume={(b) => (
            <>
              {b.nombre > 1 ? `${b.nombre} × ` : ''}
              {m2(b.surface)} · {orient(b.orientation)} · {court(label('type_vitrage', b.vitrage), 16)} {court(label('type_materiaux_menuiserie', b.menuiserie), 14)}
            </>
          )}
          editeur={(b, set) => {
            const mur = d.murs.find((m) => m.id === b.murId);
            const trop = mur && surfaceOuvertures(d, mur.id) > mur.surface;
            return (
              <>
                <div className="grid">
                  <Field label="Mur porteur" wide hint={trop ? <span className="err">Les ouvertures dépassent la surface de ce mur</span> : undefined}>
                    <Select
                      value={b.murId}
                      disabled={locked}
                      options={murs}
                      placeholder="Choisir le mur"
                      onChange={(murId) => set({ murId, orientation: d.murs.find((m) => m.id === murId)?.orientation ?? b.orientation })}
                    />
                  </Field>
                  <Field label="Surface d’une fenêtre (tableau)">
                    <Num value={b.surface} disabled={locked} unit="m²" calc onChange={(surface) => set({ surface: surface ?? 0 })} />
                  </Field>
                  <Field label="Nombre identiques">
                    <Num value={b.nombre} disabled={locked} min={1} onChange={(nombre) => set({ nombre: Math.max(1, Math.round(nombre ?? 1)) })} />
                  </Field>
                  <Field label="Orientation" wide>
                    <Choix value={b.orientation} disabled={locked} options={ORIENTATIONS} onChange={(orientation) => set({ orientation })} />
                  </Field>
                  <Field label="Type d’ouvrant">
                    <Select value={b.typeBaie} disabled={locked} options={TYPES_BAIE} onChange={(typeBaie) => set({ typeBaie })} />
                  </Field>
                  <Field label="Menuiserie">
                    <Select value={b.menuiserie} disabled={locked} options={MENUISERIES} onChange={(menuiserie) => set({ menuiserie })} />
                  </Field>
                  <Field label="Vitrage" wide>
                    <Choix value={b.vitrage} disabled={locked} options={VITRAGES.slice(0, 4)} onChange={(vitrage) => set({ vitrage })} />
                  </Field>
                  {['2', '3', '4'].includes(b.vitrage) && (
                    <>
                      <Field label="Lame d’air (intercalaire)">
                        <Num value={b.epaisseurLame} disabled={locked} unit="mm" onChange={(epaisseurLame) => set({ epaisseurLame: epaisseurLame ?? 0 })} />
                      </Field>
                      <Field label="Gaz">
                        <Select value={b.gaz} disabled={locked} options={GAZ} onChange={(gaz) => set({ gaz })} />
                      </Field>
                      <Field label="Vitrage peu émissif" wide>
                        <Toggle checked={b.vir} disabled={locked} onChange={(vir) => set({ vir })} label="Couche à isolation renforcée (VIR)" />
                      </Field>
                    </>
                  )}
                  <Field label="Pose">
                    <Select value={b.pose} disabled={locked} options={POSES} onChange={(pose) => set({ pose })} />
                  </Field>
                  <Field label="Fermeture (volets)">
                    <Select value={b.fermeture} disabled={locked} options={FERMETURES} onChange={(fermeture) => set({ fermeture })} />
                  </Field>
                  <Field label="Uw justifié (facultatif)" hint="Laissez vide pour la valeur des tables">
                    <Num value={b.uw} disabled={locked} unit="W/m².K" onChange={(uw) => set({ uw: uw || undefined, sourceUw: uw ? 'justificatif' : 'defaut' })} />
                  </Field>
                  <Field label="Inclinaison du vitrage">
                    <Select value={b.inclinaison ?? (b.orientation === '5' ? '4' : '3')} disabled={locked} options={INCLINAISONS} onChange={(inclinaison) => set({ inclinaison })} />
                  </Field>
                  <Field label="Largeur du dormant" hint="Pont thermique menuiserie / mur">
                    <Num value={b.largeurDormant ?? 5} disabled={locked} unit="cm" onChange={(largeurDormant) => set({ largeurDormant })} />
                  </Field>
                  <Field label="Retour d’isolant" wide>
                    <Toggle checked={!!b.retourIsolation} disabled={locked} onChange={(retourIsolation) => set({ retourIsolation })} label="Isolant en retour sur le tableau de la baie" />
                  </Field>
                </div>
                <h3 className="sous-titre">Masques solaires</h3>
                <div className="grid">
                  <Field label="Masque proche" wide>
                    <Select
                      value={b.masqueProche?.type ?? ''}
                      disabled={locked}
                      options={MASQUES_PROCHES}
                      onChange={(t) => set({ masqueProche: t ? { type: t as NonNullable<Baie['masqueProche']>['type'], avancee: b.masqueProche?.avancee } : undefined })}
                    />
                  </Field>
                  {(b.masqueProche?.type === 'balcon' || b.masqueProche?.type === 'auvent') && (
                    <Field label="Avancée du masque">
                      <Num value={b.masqueProche.avancee} disabled={locked} unit="m" onChange={(avancee) => set({ masqueProche: { ...b.masqueProche!, avancee } })} />
                    </Field>
                  )}
                  <Field label="Masque lointain homogène" hint="Hauteur angulaire α ; vide s’il n’y en a pas">
                    <Num value={b.masqueLointain} disabled={locked} unit="°" onChange={(masqueLointain) => set({ masqueLointain })} />
                  </Field>
                  {(b.masquesNonHomogenes ?? []).map((m, k) => (
                    <div className="ligne-masque" key={k}>
                      <Field label={`Masque non homogène ${k + 1}`}>
                        <Select
                          value={String(m.secteur)}
                          disabled={locked}
                          options={SECTEURS_MASQUE(b.orientation).map((l, i) => ({ value: String(i), label: l }))}
                          onChange={(v) => set({ masquesNonHomogenes: b.masquesNonHomogenes!.map((x, j) => (j === k ? { ...x, secteur: +v } : x)) })}
                        />
                      </Field>
                      <Field label="Hauteur α">
                        <Num value={m.hauteur} disabled={locked} unit="°" onChange={(h) => set({ masquesNonHomogenes: b.masquesNonHomogenes!.map((x, j) => (j === k ? { ...x, hauteur: h ?? 0 } : x)) })} />
                      </Field>
                      {!locked && (
                        <button type="button" className="btn ghost danger" onClick={() => set({ masquesNonHomogenes: b.masquesNonHomogenes!.filter((_, j) => j !== k) })}>
                          Retirer
                        </button>
                      )}
                    </div>
                  ))}
                  {!locked && b.orientation !== '5' && (
                    <button type="button" className="btn ghost" onClick={() => set({ masquesNonHomogenes: [...(b.masquesNonHomogenes ?? []), { secteur: 0, hauteur: 30 }] })}>
                      + Masque lointain non homogène
                    </button>
                  )}
                </div>
                <Field label="Preuves (étiquette de vitrage, intercalaire)" wide>
                  <Photos dossierId={d.id} ids={b.photos} libelle={b.libelle} disabled={locked} onChange={(photos) => set({ photos }, 'photos')} />
                </Field>
              </>
            );
          }}
        />
      </section>
      <section className="bloc">
        <h2>Portes</h2>
        <Liste<Porte>
          items={d.portes}
          disabled={locked}
          focusId={focusId}
          onChange={(l, champ) => update((x) => (x.portes = l), champ)}
          ajouter="Ajouter une porte"
          vide="Aucune porte donnant sur l’extérieur ou un local non chauffé."
          nouveau={() => ({ id: uid(), libelle: d.portes.length ? `Porte ${d.portes.length + 1}` : 'Porte d’entrée', photos: [], murId: d.murs[0]?.id, surface: 2, type: '5', pose: '2', adjacence: '1' })}
          resume={(p) => (
            <>
              {m2(p.surface)} · {court(label('type_porte', p.type), 40)}
            </>
          )}
          editeur={(p, set) => (
            <>
              <div className="grid">
                <Field label="Mur porteur" wide>
                  <Select value={p.murId} disabled={locked} options={murs} placeholder="Choisir le mur" onChange={(murId) => set({ murId })} />
                </Field>
                <Field label="Surface">
                  <Num value={p.surface} disabled={locked} unit="m²" calc onChange={(surface) => set({ surface: surface ?? 0 })} />
                </Field>
                <Field label="Donne sur">
                  <Select value={p.adjacence} disabled={locked} options={ADJ_PORTE} onChange={(adjacence) => set({ adjacence })} />
                </Field>
                <Field label="Type de porte" wide>
                  <Select value={p.type} disabled={locked} options={TYPES_PORTE} onChange={(type) => set({ type })} />
                </Field>
                <Field label="Pose">
                  <Select value={p.pose} disabled={locked} options={POSES} onChange={(pose) => set({ pose })} />
                </Field>
                <Field label="U justifié (facultatif)">
                  <Num value={p.u} disabled={locked} unit="W/m².K" onChange={(u) => set({ u: u || undefined })} />
                </Field>
                <Field label="Largeur du dormant">
                  <Num value={p.largeurDormant ?? 5} disabled={locked} unit="cm" onChange={(largeurDormant) => set({ largeurDormant })} />
                </Field>
                <Field label="Retour d’isolant">
                  <Toggle checked={!!p.retourIsolation} disabled={locked} onChange={(retourIsolation) => set({ retourIsolation })} label="Isolant en retour sur le tableau" />
                </Field>
              </div>
              <Field label="Preuves" wide>
                <Photos dossierId={d.id} ids={p.photos} libelle={p.libelle} disabled={locked} onChange={(photos) => set({ photos }, 'photos')} />
              </Field>
            </>
          )}
        />
      </section>
    </>
  );
}

/* ------------------------------------------------------------------ Systèmes */

const VENTIL_RAPIDE = [
  { value: '1', label: 'Ouverture des fenêtres' },
  { value: '2', label: 'Entrées d’air hautes et basses' },
  { value: '25', label: 'Naturelle par conduit' },
  { value: '4', label: 'VMC autoréglable' },
  { value: '15', label: 'VMC hygro B' },
  { value: '20', label: 'Double flux' }
];

export function Ventilation({ d, update, locked }: SectionProps) {
  const v = d.ventilation;
  const set = (p: Partial<Dossier['ventilation']>) => update((x) => Object.assign(x.ventilation, p), 'ventilation', Object.values(p)[0]);
  return (
    <section className="bloc">
      <h2>Ventilation</h2>
      <Field label="Système le plus courant" wide>
        <Choix value={VENTIL_RAPIDE.some((x) => x.value === v.type) ? v.type : undefined} disabled={locked} options={VENTIL_RAPIDE} onChange={(type) => set({ type })} />
      </Field>
      <Field label="Type précis (période d’installation)" wide>
        <Select value={v.type} disabled={locked} options={VENTILATIONS} onChange={(type) => set({ type })} />
      </Field>
      <Toggle checked={v.plusieursFacades} disabled={locked} onChange={(plusieursFacades) => set({ plusieursFacades })} label="Logement exposé sur plusieurs façades" />
      <Field label="Perméabilité à l’air mesurée Q4Pa-surf (facultatif)" hint="Test d’étanchéité de moins de deux ans ; vide pour la valeur des tables" wide>
        <Num value={v.q4pa} disabled={locked} unit="m³/h.m²" onChange={(q4pa) => set({ q4pa: q4pa || undefined })} />
      </Field>
      <Field label="Preuves (bouches, caisson, étiquette)" wide>
        <Photos dossierId={d.id} ids={v.photos} libelle="Ventilation" disabled={locked} onChange={(photos) => set({ photos })} />
      </Field>
    </section>
  );
}

const TEMP_DISTRIBUTION: Option[] = [
  { value: '2', label: 'Basse température' },
  { value: '3', label: 'Moyenne température' },
  { value: '4', label: 'Haute température (65 °C et plus)' }
];
const PERIODES_EMETTEUR: Option[] = [
  { value: '1', label: 'Avant 1981' },
  { value: '2', label: 'Entre 1981 et 2000' },
  { value: '3', label: 'Après 2000' }
];
const COMBUSTION = ['2', '3', '4', '5', '6', '7', '9', '10', '11', '13', '14'];

export function Chauffages({ d, update, locked, focusId }: SectionProps) {
  return (
    <section className="bloc">
      <h2>Chauffage</h2>
      <p className="intro">Un système par générateur. Plusieurs systèmes se partagent la surface chauffée (ex. 80 % chaudière, 20 % radiateurs électriques).</p>
      <Liste<Chauffage>
        items={d.chauffages}
        focusId={focusId}
        disabled={locked}
        onChange={(l, champ) => update((x) => (x.chauffages = l), champ)}
        ajouter="Ajouter un système de chauffage"
        vide="Aucun chauffage. Commencez par le générateur principal."
        nouveau={() => ({
          id: uid(),
          libelle: d.chauffages.length ? `Chauffage ${d.chauffages.length + 1}` : 'Chauffage principal',
          photos: [],
          generateur: '',
          energie: '',
          emetteur: '',
          part: d.chauffages.length ? 0 : 1,
          reseauIsole: false,
          regulationPiece: true,
          intermittence: '2',
          source: 'mesure'
        })}
        resume={(c) => (
          <>
            {c.generateur ? court(label('type_generateur_ch', c.generateur), 46) : 'À compléter'} · {Math.round(c.part * 100)} %
          </>
        )}
        alerte={(c) => (!c.generateur || !c.emetteur ? 'À compléter' : undefined)}
        editeur={(c, set) => {
          const fam = famillePourGenerateur(c.generateur);
          return (
            <>
              <Field label="Générateur" wide>
                <div className="familles">
                  {FAMILLES_CH.map((f) => (
                    <button
                      type="button"
                      key={f.id}
                      disabled={locked}
                      className={'famille' + (fam?.id === f.id ? ' on' : '')}
                      onClick={() => {
                        const g = modelesCh(f).at(-1)!.value;
                        set({ generateur: g, energie: energiePour(f, g), emetteur: f.emetteurs.includes(c.emetteur) ? c.emetteur : f.emetteurs[0], libelle: c.libelle.startsWith('Chauffage') ? f.label : c.libelle });
                      }}
                    >
                      <span aria-hidden>{f.icon}</span>
                      {f.label}
                    </button>
                  ))}
                </div>
              </Field>
              {fam && (
                <div className="grid">
                  <Field label="Modèle et année d’installation" wide>
                    <Select value={c.generateur} disabled={locked} options={modelesCh(fam)} onChange={(generateur) => set({ generateur, energie: energiePour(fam, generateur) })} />
                  </Field>
                  <Field label="Émetteurs" wide>
                    <Select value={c.emetteur} disabled={locked} options={emetteurs(fam)} onChange={(emetteur) => set({ emetteur })} />
                  </Field>
                  <Field label="Énergie">
                    <span className="valeur">{label('type_energie', c.energie)}</span>
                  </Field>
                  {fam.id !== 'poele_bois' && (
                    <Field label="Appoint bois (insert, poêle)" wide>
                      <Select
                        value={c.appoint ?? ''}
                        disabled={locked}
                        placeholder="Aucun"
                        options={[...(c.appoint ? [{ value: '', label: 'Aucun' }] : []), ...modelesCh(FAMILLES_CH.find((f) => f.id === 'poele_bois')!)]}
                        onChange={(a) => set({ appoint: a || undefined })}
                      />
                    </Field>
                  )}
                  <Field label="Part de la surface chauffée">
                    <Num value={Math.round(c.part * 100)} disabled={locked} unit="%" onChange={(p) => set({ part: Math.min(100, p ?? 0) / 100 })} />
                  </Field>
                  <Field label="Programmation">
                    <Select value={c.intermittence} disabled={locked} options={INTERMITTENCES} onChange={(intermittence) => set({ intermittence })} />
                  </Field>
                  <Field label="Puissance nominale (plaque)" hint="Facultatif, améliore la précision">
                    <Num value={c.puissance} disabled={locked} unit="kW" onChange={(puissance) => set({ puissance: puissance || undefined, source: puissance ? 'justificatif' : c.source })} />
                  </Field>
                  <Field label="Régulation" wide>
                    <Toggle checked={c.regulationPiece} disabled={locked} onChange={(regulationPiece) => set({ regulationPiece })} label="Régulation pièce par pièce (robinets thermostatiques, thermostats)" />
                  </Field>
                  {fam.central && (
                    <>
                      <Field label="Réseau de distribution" wide>
                        <Toggle checked={c.reseauIsole} disabled={locked} onChange={(reseauIsole) => set({ reseauIsole })} label="Réseau isolé en dehors du volume chauffé" />
                      </Field>
                      <Field label="Température de distribution">
                        <Select value={c.tempDistribution ?? '4'} disabled={locked} options={TEMP_DISTRIBUTION} onChange={(tempDistribution) => set({ tempDistribution })} />
                      </Field>
                      <Field label="Installation des émetteurs">
                        <Select value={c.periodeEmetteur ?? '1'} disabled={locked} options={PERIODES_EMETTEUR} onChange={(periodeEmetteur) => set({ periodeEmetteur })} />
                      </Field>
                    </>
                  )}
                  {COMBUSTION.includes(c.energie) && (
                    <Field label="Générateur à combustion" wide>
                      <Toggle checked={!!c.ventouse} disabled={locked} onChange={(ventouse) => set({ ventouse })} label="Ventouse" />
                      <Toggle checked={!!c.veilleuse} disabled={locked} onChange={(veilleuse) => set({ veilleuse })} label="Veilleuse" />
                      <Toggle checked={!!c.regulationCombustion} disabled={locked} onChange={(regulationCombustion) => set({ regulationCombustion })} label="Régulation de la combustion (brûleur modulant)" />
                    </Field>
                  )}
                  <Field label="Origine des caractéristiques" wide>
                    <Choix value={c.source} disabled={locked} options={SOURCES} onChange={(source) => set({ source })} />
                  </Field>
                </div>
              )}
              <Field label="Preuves (plaque signalétique, contrat d’entretien)" wide>
                <Photos dossierId={d.id} ids={c.photos} libelle={c.libelle} disabled={locked} onChange={(photos) => set({ photos }, 'photos')} />
              </Field>
            </>
          );
        }}
      />
    </section>
  );
}

export function EauChaude({ d, update, locked, focusId }: SectionProps) {
  const chauffagesMixtes: Option[] = d.chauffages
    .filter((c) => famillePourGenerateur(c.generateur)?.central)
    .map((c) => ({ value: c.id, label: c.libelle }));
  return (
    <section className="bloc">
      <h2>Eau chaude sanitaire</h2>
      <Liste<Ecs>
        items={d.ecs}
        focusId={focusId}
        disabled={locked}
        onChange={(l, champ) => update((x) => (x.ecs = l), champ)}
        ajouter="Ajouter une production d’eau chaude"
        vide="Aucune production d’eau chaude."
        nouveau={() => ({
          id: uid(),
          libelle: 'Eau chaude',
          photos: [],
          generateur: '',
          energie: '1',
          volume: 200,
          dansVolumeChauffe: true,
          mixteAvec: chauffagesMixtes[0]?.value,
          source: 'mesure'
        })}
        resume={(e) =>
          e.mixteAvec ? `Par le chauffage (${d.chauffages.find((c) => c.id === e.mixteAvec)?.libelle ?? '?'})` : e.generateur ? court(label('type_generateur_ecs', e.generateur), 50) : 'À compléter'
        }
        alerte={(e) => (!e.mixteAvec && !e.generateur ? 'À compléter' : undefined)}
        editeur={(e, set) => {
          const fam = familleEcs(e.generateur);
          return (
            <>
              <Field label="Production" wide>
                <Choix
                  value={e.mixteAvec ? 'mixte' : 'separe'}
                  disabled={locked}
                  onChange={(v) => set({ mixteAvec: v === 'mixte' ? chauffagesMixtes[0]?.value : undefined })}
                  options={[
                    ...(chauffagesMixtes.length ? [{ value: 'mixte' as const, label: 'Par le générateur de chauffage' }] : []),
                    { value: 'separe' as const, label: 'Appareil indépendant' }
                  ]}
                />
              </Field>
              {e.mixteAvec ? (
                chauffagesMixtes.length > 1 && (
                  <Field label="Générateur" wide>
                    <Select value={e.mixteAvec} disabled={locked} options={chauffagesMixtes} onChange={(mixteAvec) => set({ mixteAvec })} />
                  </Field>
                )
              ) : (
                <>
                  <Field label="Appareil" wide>
                    <div className="familles">
                      {FAMILLES_ECS.map((f) => (
                        <button
                          type="button"
                          key={f.id}
                          disabled={locked}
                          className={'famille' + (fam?.id === f.id ? ' on' : '')}
                          onClick={() => {
                            const g = modelesEcs(f).at(-1)!.value;
                            set({ generateur: g, energie: energieEcs(f, g), volume: f.stockage === 'non' ? 0 : e.volume || 200 });
                          }}
                        >
                          <span aria-hidden>{f.icon}</span>
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </Field>
                  {fam && (
                    <div className="grid">
                      <Field label="Modèle et année" wide>
                        <Select value={e.generateur} disabled={locked} options={modelesEcs(fam)} onChange={(generateur) => set({ generateur, energie: energieEcs(fam, generateur) })} />
                      </Field>
                    </div>
                  )}
                </>
              )}
              <div className="grid">
                <Field label="Volume de stockage" hint="0 si production instantanée">
                  <Num value={e.volume} disabled={locked} unit="L" onChange={(volume) => set({ volume: volume ?? 0 })} />
                </Field>
                <Field label="Emplacement" wide>
                  <Toggle checked={e.dansVolumeChauffe} disabled={locked} onChange={(dansVolumeChauffe) => set({ dansVolumeChauffe })} label="Dans le volume chauffé" />
                </Field>
              </div>
              <Field label="Preuves" wide>
                <Photos dossierId={d.id} ids={e.photos} libelle={e.libelle} disabled={locked} onChange={(photos) => set({ photos }, 'photos')} />
              </Field>
            </>
          );
        }}
      />
    </section>
  );
}

export function Climatisation({ d, update, locked, focusId }: SectionProps) {
  return (
    <section className="bloc">
      <h2>Climatisation</h2>
      <p className="intro">Seulement si le logement est équipé d’un système de refroidissement.</p>
      <Liste<Clim>
        items={d.clims}
        focusId={focusId}
        disabled={locked}
        onChange={(l, champ) => update((x) => (x.clims = l), champ)}
        ajouter="Ajouter une climatisation"
        vide="Pas de climatisation."
        nouveau={() => ({ id: uid(), libelle: 'Climatisation', photos: [], surface: d.general.sref, generateur: '3', energie: '1' })}
        resume={(c) => `${m2(c.surface)} · ${court(label('type_generateur_fr', c.generateur), 40)}`}
        editeur={(c, set) => (
          <div className="grid">
            <Field label="Système" wide>
              <Select value={c.generateur} disabled={locked} options={CLIMS} onChange={(generateur) => set({ generateur })} />
            </Field>
            <Field label="Surface climatisée">
              <Num value={c.surface} disabled={locked} unit="m²" onChange={(surface) => set({ surface: surface ?? 0 })} />
            </Field>
            <Field label="Preuves" wide>
              <Photos dossierId={d.id} ids={c.photos} libelle={c.libelle} disabled={locked} onChange={(photos) => set({ photos }, 'photos')} />
            </Field>
          </div>
        )}
      />
    </section>
  );
}
