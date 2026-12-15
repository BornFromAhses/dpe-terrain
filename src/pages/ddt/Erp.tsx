import { useState } from 'react';
import type { Erp as ErpT } from '../../ddt/model';
import { finValidite } from '../../ddt/regles';
import { Choix, Field, Num, Select, Text, Toggle } from '../../ui/fields';
import { dateFr, majDdt, type SectionProps } from './commun';

const API = 'https://georisques.gouv.fr/api/v1';
type Json = { data?: Record<string, unknown>[]; results?: number };
const get = async (chemin: string): Promise<Json> => {
  const r = await fetch(`${API}/${chemin}`, { headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};
const champ = (o: Record<string, unknown> | undefined, ...cles: string[]) => cles.map((k) => o?.[k]).find((v) => v !== undefined && v !== null) as string | undefined;

/** Interroge Géorisques ; chaque rubrique est facultative : ce qui échoue reste à saisir. */
async function interroger(lat: number, lon: number, insee?: string) {
  const res: Partial<ErpT> = {};
  const ok: string[] = [];
  const ll = `latlon=${lon},${lat}`;
  const essais: [string, () => Promise<void>][] = [
    ['sismicité', async () => {
      const j = await get(`zonage_sismique?${ll}`);
      const z = champ(j.data?.[0], 'code_zone', 'zone_sismicite');
      if (z) res.sismicite = String(z).match(/\d/)?.[0];
    }],
    ['radon', async () => {
      if (!insee) throw new Error('code INSEE');
      const j = await get(`radon?code_insee=${insee}`);
      const c = champ(j.data?.[0], 'classe_potentiel', 'classe');
      if (c) res.radon = String(c).match(/\d/)?.[0];
    }],
    ['risques de la commune', async () => {
      if (!insee) throw new Error('code INSEE');
      const j = await get(`gaspar/risques?code_insee=${insee}`);
      const det = (j.data?.[0]?.risques_detail as Record<string, unknown>[] | undefined) ?? [];
      res.risquesCommune = det.map((r) => champ(r, 'libelle_risque_long', 'libelle_risque')).filter(Boolean) as string[];
    }],
    ['catastrophes naturelles', async () => {
      if (!insee) throw new Error('code INSEE');
      const j = await get(`gaspar/catnat?code_insee=${insee}&page_size=100`);
      res.catnat = j.results ?? j.data?.length ?? 0;
    }],
    ['plans de prévention', async () => {
      if (!insee) throw new Error('code INSEE');
      const j = await get(`gaspar/pprn?code_insee=${insee}`);
      res.pprn = (j.data ?? []).map((p) => champ(p, 'libelle_ppr', 'nom_ppr', 'libelle')).filter(Boolean).join(' ; ') || 'Aucun';
    }],
    ['sols pollués (SIS)', async () => {
      const j = await get(`sis?${ll}&rayon=50`);
      res.sis = (j.data?.length ?? 0) > 0;
    }]
  ];
  const ko: string[] = [];
  await Promise.all(essais.map(([nom, f]) => f().then(() => ok.push(nom), () => ko.push(nom))));
  return { res, ok, ko };
}

export function Erp({ d, update, locked, enLigne }: SectionProps) {
  const e = d.ddt.erp;
  const set = majDdt(update);
  const setE = (p: Partial<ErpT>) => set((y) => Object.assign(y.erp, p), 'ERP ' + Object.keys(p)[0], Object.values(p)[0]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const fin = finValidite(d, 'erp');
  const expire = fin && fin < new Date().toISOString().slice(0, 10);
  const { lat, lon, codeInsee } = d.adresse;

  const charger = async () => {
    if (lat === undefined || lon === undefined) return;
    setBusy(true);
    const { res, ok, ko } = await interroger(lat, lon, codeInsee);
    setBusy(false);
    if (ok.length) setE({ ...res, source: 'georisques', date: new Date().toISOString().slice(0, 10) });
    setMsg(ok.length ? `Repris de Géorisques : ${ok.join(', ')}.${ko.length ? ` À saisir : ${ko.join(', ')}.` : ''} Vérifiez chaque rubrique.` : 'Géorisques ne répond pas : saisissez les rubriques à la main.');
  };

  return (
    <>
      <section className="bloc">
        <h2>État des risques et pollutions</h2>
        <p className="intro">
          Établi pour l’adresse {d.adresse.label || '(à saisir)'}
          {d.ddt.cadastre ? `, parcelle ${d.ddt.cadastre}` : ''}. Valable 6 mois
          {fin ? ` : jusqu’au ${dateFr(fin)}` : ''}.
        </p>
        {expire && <p className="erreur-box">ERP expiré : à renouveler avant la signature de l’acte ou du bail.</p>}
        <div className="actions-col">
          <button className="btn primary" disabled={locked || busy || !enLigne || lat === undefined} onClick={charger}>
            {busy ? 'Interrogation…' : 'Pré-remplir depuis Géorisques'}
          </button>
          <a className="btn ghost" href="https://errial.georisques.gouv.fr/" target="_blank" rel="noreferrer">
            Formulaire officiel (Errial)
          </a>
        </div>
        {!enLigne && <p className="note">Hors ligne : saisie manuelle, ou pré-remplissage au retour du réseau.</p>}
        {enLigne && lat === undefined && <p className="note">Choisissez l’adresse dans la liste (Client et bien) pour obtenir ses coordonnées.</p>}
        {msg && <p className="avert">{msg}</p>}
        <div className="grid">
          <Field label="Date de l’état">
            <Text type="date" value={e.date} disabled={locked} onChange={(date) => setE({ date })} />
          </Field>
          <Field label="Zone de sismicité">
            <Select value={e.sismicite} disabled={locked} options={['1', '2', '3', '4', '5'].map((z) => ({ value: z, label: `Zone ${z}` }))} onChange={(sismicite) => setE({ sismicite })} />
          </Field>
          <Field label="Potentiel radon">
            <Select value={e.radon} disabled={locked} options={['1', '2', '3'].map((z) => ({ value: z, label: `Catégorie ${z}` }))} onChange={(radon) => setE({ radon })} />
          </Field>
          <Field label="Arrêtés de catastrophe naturelle (commune)">
            <Num value={e.catnat} disabled={locked} onChange={(catnat) => setE({ catnat })} />
          </Field>
          <Field label="PPR naturels" wide>
            <Text value={e.pprn} disabled={locked} placeholder="Prescrit, approuvé… ou aucun" onChange={(pprn) => setE({ pprn })} />
          </Field>
          <Field label="PPR miniers" wide>
            <Text value={e.pprm} disabled={locked} placeholder="Aucun" onChange={(pprm) => setE({ pprm })} />
          </Field>
          <Field label="PPR technologiques" wide>
            <Text value={e.pprt} disabled={locked} placeholder="Aucun" onChange={(pprt) => setE({ pprt })} />
          </Field>
        </div>
        <Toggle checked={!!e.sis} disabled={locked} onChange={(sis) => setE({ sis })} label="Secteur d’information sur les sols (SIS)" />
        <Toggle checked={!!e.old} disabled={locked} onChange={(old) => setE({ old })} label="Obligation légale de débroussaillement" />
        <Toggle checked={!!e.peb} disabled={locked} onChange={(peb) => setE({ peb })} label="Plan d’exposition au bruit d’un aérodrome" />
        <Toggle checked={!!e.traitCote} disabled={locked} onChange={(traitCote) => setE({ traitCote })} label="Zone exposée au recul du trait de côte" />
        {e.risquesCommune.length > 0 && (
          <>
            <h3 className="sous-titre">Risques recensés sur la commune</h3>
            <ul className="liste-simple">
              {e.risquesCommune.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </>
        )}
        <Field label="Sinistre indemnisé (catastrophe naturelle ou technologique), déclaré par le vendeur ou bailleur" wide>
          <Choix
            value={e.sinistre}
            disabled={locked}
            onChange={(sinistre) => setE({ sinistre })}
            options={[
              { value: 'non', label: 'Non' },
              { value: 'oui', label: 'Oui' }
            ]}
          />
        </Field>
      </section>
    </>
  );
}
