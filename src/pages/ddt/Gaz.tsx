import { useState } from 'react';
import { DOMAINES_GAZ, TUYAUTERIES } from '../../ddt/catalogues';
import type { AppareilGaz, Dgi, GraviteGaz } from '../../ddt/model';
import { uid } from '../../model';
import { Choix, Field, Num, Select, Text, Toggle } from '../../ui/fields';
import { Liste } from '../../ui/liste';
import { Photos } from '../../ui/photos';
import { Trace } from '../../ui/signature';
import { dateFr, majDdt, nomsPieces, PointLigne, type SectionProps } from './commun';

const GRAVITES: { value: GraviteGaz; label: string }[] = [
  { value: 'ok', label: 'Conforme' },
  { value: 'A1', label: 'A1' },
  { value: 'A2', label: 'A2' },
  { value: 'DGI', label: 'DGI' },
  { value: '32c', label: '32c' },
  { value: 'nv', label: 'Non vérifiable' },
  { value: 'na', label: 'Sans objet' }
];
const AIDE_GRAVITE: Partial<Record<GraviteGaz, string>> = {
  A1: 'A1 : à prendre en compte lors d’une intervention ultérieure.',
  A2: 'A2 : réparation dans les meilleurs délais, sans interruption de la fourniture.',
  '32c': '32c : anomalie à signaler au distributeur (installation de comptage, alimentation).'
};
const GENRES = [
  { value: 'chaudiere', label: 'Chaudière' },
  { value: 'chauffe_eau', label: 'Chauffe-eau' },
  { value: 'cuisson', label: 'Cuisson' },
  { value: 'radiateur', label: 'Radiateur, poêle' },
  { value: 'autre', label: 'Autre' }
];
const RACCORDS: { value: AppareilGaz['raccordement']; label: string }[] = [
  { value: 'etanche', label: 'Étanche (ventouse)' },
  { value: 'raccorde', label: 'Raccordé à un conduit' },
  { value: 'non_raccorde', label: 'Non raccordé' }
];

export const dgiOuverts = (g: { points: Record<string, { etat: GraviteGaz }>; dgi: Dgi[] }) => Object.entries(g.points).filter(([id, p]) => p.etat === 'DGI' && !g.dgi.some((x) => x.pointId === id && x.signature));

export function Gaz({ d, update, locked, focusId }: SectionProps) {
  const g = d.ddt.gaz;
  const set = majDdt(update);
  const setG = (p: Partial<typeof g>) => set((y) => Object.assign(y.gaz, p), 'gaz ' + Object.keys(p)[0], Object.values(p)[0]);
  const [dgi, setDgi] = useState<string>();
  const pGaz = d.ddt.pieces.filter((p) => p.gaz);
  const ouverts = dgiOuverts(g);

  return (
    <>
      {ouverts.length > 0 && (
        <div className="alerte-dgi" role="alert">
          <b>Danger grave et immédiat</b> : procédure à terminer pour {ouverts.map(([id]) => id).join(', ')}.
          <button className="btn" onClick={() => setDgi(ouverts[0][0])}>
            Reprendre la procédure
          </button>
        </div>
      )}
      <section className="bloc">
        <h2>Installation</h2>
        <Field label="Nature du gaz" wide>
          <Choix
            value={g.typeGaz}
            disabled={locked}
            onChange={(typeGaz) => setG({ typeGaz })}
            options={[
              { value: 'naturel', label: 'Gaz naturel' },
              { value: 'propane_citerne', label: 'Propane citerne' },
              { value: 'propane_bouteille', label: 'Propane bouteille' },
              { value: 'butane_bouteille', label: 'Butane bouteille' }
            ]}
          />
        </Field>
        <div className="grid">
          <Field label="Année de l’installation">
            <Num value={g.anneeInstallation ?? d.ddt.anneeGaz} disabled={locked} onChange={(v) => (setG({ anneeInstallation: v }), set((y) => (y.anneeGaz = v), 'année gaz', v))} />
          </Field>
          <Field label="N° de compteur / PCE">
            <Text value={g.compteur} disabled={locked} onChange={(compteur) => setG({ compteur })} />
          </Field>
          <Field label="Distributeur">
            <Text value={g.distributeur} disabled={locked} placeholder="GRDF, ELD…" onChange={(distributeur) => setG({ distributeur })} />
          </Field>
        </div>
        <Field label="Tuyauteries fixes" wide>
          <div className="chips">
            {TUYAUTERIES.map((t) => {
              const on = g.tuyauteries.includes(t.value);
              return (
                <button type="button" key={t.value} className={'chip' + (on ? ' on' : '')} disabled={locked} aria-pressed={on} onClick={() => setG({ tuyauteries: on ? g.tuyauteries.filter((x) => x !== t.value) : [...g.tuyauteries, t.value] })}>
                  {t.label}
                </button>
              );
            })}
          </div>
        </Field>
        {g.tuyauteries.includes('plomb') && <p className="erreur-box">Tuyauterie en plomb : vérifier le point C1.2 et le signaler dans le rapport.</p>}
      </section>

      <section className="bloc">
        <h2>Appareils</h2>
        <Liste<AppareilGaz>
          items={g.appareils}
          pieces={nomsPieces(d)}
          disabled={locked}
          focusId={focusId}
          onChange={(appareils, champ) => set((y) => (y.gaz.appareils = appareils), champ)}
          nouveau={() => ({ id: uid(), libelle: `Appareil ${g.appareils.length + 1}`, photos: [], genre: 'chaudiere', raccordement: 'etanche' })}
          ajouter="Appareil"
          vide="Aucun appareil saisi."
          resume={(a) => [GENRES.find((x) => x.value === a.genre)?.label, a.marque, RACCORDS.find((x) => x.value === a.raccordement)?.label].filter(Boolean).join(' · ')}
          editeur={(a, maj) => (
            <>
              <div className="grid">
                <Field label="Type">
                  <Select value={a.genre} disabled={locked} options={GENRES} onChange={(genre) => maj({ genre: genre as AppareilGaz['genre'] })} />
                </Field>
                <Field label="Marque">
                  <Text value={a.marque} disabled={locked} onChange={(marque) => maj({ marque })} />
                </Field>
                <Field label="Modèle">
                  <Text value={a.modele} disabled={locked} onChange={(modele) => maj({ modele })} />
                </Field>
                <Field label="Puissance">
                  <Num value={a.puissance} disabled={locked} unit="kW" onChange={(puissance) => maj({ puissance })} />
                </Field>
                <Field label="CO mesuré" hint={a.co !== undefined && a.co >= 20 ? <span className="err">Teneur élevée : vérifier C3.2</span> : undefined}>
                  <Num value={a.co} disabled={locked} unit="ppm" onChange={(co) => maj({ co })} />
                </Field>
              </div>
              <Field label="Raccordement" wide>
                <Choix value={a.raccordement} disabled={locked} options={RACCORDS} onChange={(raccordement) => maj({ raccordement })} />
              </Field>
              <Photos dossierId={d.id} ids={a.photos} disabled={locked} libelle={a.libelle} onChange={(photos) => maj({ photos })} />
            </>
          )}
        />
      </section>

      {DOMAINES_GAZ.map((dom) => (
        <section className="bloc" key={dom.id}>
          <h2>
            <span className="point-code">{dom.id}</span> {dom.titre}
          </h2>
          {dom.id === 'C2' && <p className="intro">{pGaz.length ? `Pièces avec appareil à gaz : ${pGaz.map((p) => p.libelle).join(', ')}.` : 'Aucune pièce marquée « appareil à gaz » dans les pièces.'}</p>}
          {dom.points.map((pt) => {
            const v = g.points[pt.id];
            const fiche = g.dgi.find((x) => x.pointId === pt.id);
            return (
              <PointLigne
                key={pt.id}
                code={pt.id}
                libelle={pt.libelle}
                valeur={v?.etat}
                options={GRAVITES}
                disabled={locked}
                ton={v?.etat === 'DGI' ? 'rouge' : v?.etat === 'A2' || v?.etat === '32c' ? 'ambre' : undefined}
                onChange={(etat) => {
                  set((y) => (y.gaz.points[pt.id] = { ...y.gaz.points[pt.id], etat }), 'gaz ' + pt.id, etat);
                  if (etat === 'DGI') setDgi(pt.id);
                }}
              >
                {v && AIDE_GRAVITE[v.etat] && <p className="muted">{AIDE_GRAVITE[v.etat]}</p>}
                {v?.etat === 'DGI' && (
                  <p className={fiche?.signature ? 'ok-mark' : 'err'}>
                    {fiche?.signature ? `Fiche DGI n° ${fiche.numeroFiche} signée le ${dateFr(fiche.date)}` : 'Procédure DGI non terminée'}{' '}
                    <button type="button" className="btn ghost" onClick={() => setDgi(pt.id)}>
                      {fiche ? 'Voir la fiche' : 'Ouvrir la procédure'}
                    </button>
                  </p>
                )}
                {v && v.etat !== 'ok' && v.etat !== 'na' && (
                  <>
                    <textarea className="input" rows={2} disabled={locked} placeholder="Localisation, constat…" value={v.note ?? ''} onChange={(e) => set((y) => (y.gaz.points[pt.id].note = e.target.value), 'gaz note ' + pt.id)} />
                    <Photos dossierId={d.id} ids={v.photos ?? []} disabled={locked} libelle={pt.libelle} onChange={(photos) => set((y) => (y.gaz.points[pt.id].photos = photos), 'gaz photos ' + pt.id)} />
                  </>
                )}
              </PointLigne>
            );
          })}
        </section>
      ))}

      <section className="bloc">
        <h2>Parties non visitées</h2>
        <textarea className="input" rows={3} disabled={locked} value={g.nonVisites ?? ''} onChange={(e) => setG({ nonVisites: e.target.value })} />
      </section>

      {dgi && <FicheDgi d={d} pointId={dgi} locked={locked} onClose={() => setDgi(undefined)} onSave={(f) => (set((y) => (y.gaz.dgi = [...y.gaz.dgi.filter((x) => x.pointId !== f.pointId), f]), 'fiche DGI ' + f.pointId, f.numeroFiche), setDgi(undefined))} />}
    </>
  );
}

/** Procédure DGI : bloquante tant que la fiche n'est pas complète et signée. Fonctionne hors ligne. */
function FicheDgi({ d, pointId, locked, onClose, onSave }: { d: SectionProps['d']; pointId: string; locked: boolean; onClose: () => void; onSave: (f: Dgi) => void }) {
  const existante = d.ddt.gaz.dgi.find((x) => x.pointId === pointId);
  const [f, setF] = useState<Dgi>(() => existante ?? { pointId, numeroFiche: '', coupure: 'totale', etiquette: false, signataire: d.commanditaire.nom, date: new Date().toISOString(), distributeurPrevenu: false });
  const pt = DOMAINES_GAZ.flatMap((x) => x.points).find((p) => p.id === pointId);
  const complet = f.numeroFiche && f.etiquette && f.signataire && f.signature && (f.coupure === 'totale' || f.partie);
  const mail = `mailto:?subject=${encodeURIComponent(`DGI gaz ${d.adresse.label}`)}&body=${encodeURIComponent(`Danger grave et immédiat relevé le ${dateFr(f.date)} au ${d.adresse.label}.\nPoint : ${pointId} ${pt?.libelle ?? ''}\nFiche n° ${f.numeroFiche}\nCoupure : ${f.coupure === 'totale' ? 'totale au compteur' : f.partie}\nCompteur / PCE : ${d.ddt.gaz.compteur ?? ''}`)}`;
  return (
    <div className="sheet-backdrop">
      <div className="sheet dgi" role="alertdialog" aria-modal="true" aria-label="Procédure danger grave et immédiat">
        <h3>Danger grave et immédiat</h3>
        <p className="muted">
          {pointId} · {pt?.libelle}
        </p>
        <ol className="dgi-etapes">
          <li>Interrompre l’alimentation en gaz de la partie concernée, ou totalement au compteur.</li>
          <li>Apposer l’étiquette de condamnation sur l’organe de coupure.</li>
          <li>Remettre la fiche DGI à l’occupant ou au propriétaire et la faire signer.</li>
          <li>Prévenir le distributeur de gaz sans délai.</li>
        </ol>
        <div className="grid">
          <Field label="N° de la fiche DGI">
            <Text value={f.numeroFiche} disabled={locked} onChange={(numeroFiche) => setF({ ...f, numeroFiche })} />
          </Field>
          <Field label="Signataire">
            <Text value={f.signataire} disabled={locked} onChange={(signataire) => setF({ ...f, signataire })} />
          </Field>
        </div>
        <Field label="Coupure" wide>
          <Choix
            value={f.coupure}
            disabled={locked}
            onChange={(coupure) => setF({ ...f, coupure })}
            options={[
              { value: 'totale', label: 'Totale au compteur' },
              { value: 'partielle', label: 'Partie condamnée' }
            ]}
          />
        </Field>
        {f.coupure === 'partielle' && (
          <Field label="Partie condamnée" wide>
            <Text value={f.partie} disabled={locked} placeholder="Ex. : robinet de la cuisinière" onChange={(partie) => setF({ ...f, partie })} />
          </Field>
        )}
        <Toggle checked={f.etiquette} disabled={locked} onChange={(etiquette) => setF({ ...f, etiquette })} label="Étiquette de condamnation posée" />
        <Field label="Signature de l’occupant ou du propriétaire (remise de la fiche)" wide>
          <Trace valeur={f.signature} disabled={locked} onChange={(signature) => setF({ ...f, signature, date: new Date().toISOString() })} />
        </Field>
        <Toggle checked={f.distributeurPrevenu} disabled={locked} onChange={(distributeurPrevenu) => setF({ ...f, distributeurPrevenu })} label="Distributeur prévenu" />
        <p className="note">
          <a href={mail}>Préparer l’e-mail au distributeur</a> : il partira dès que le réseau revient.
        </p>
        <div className="row-btns">
          <button type="button" className="btn ghost" onClick={onClose}>
            {complet || locked ? 'Fermer' : 'Plus tard'}
          </button>
          {!locked && (
            <button type="button" className="btn primary danger-fond" disabled={!complet} onClick={() => onSave(f)}>
              Enregistrer la fiche DGI
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
