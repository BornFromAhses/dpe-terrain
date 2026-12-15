import { DOMAINES_ELEC, MOTIFS_NV } from '../../ddt/catalogues';
import type { EtatPoint, PointElec } from '../../ddt/model';
import { rTerreMax } from '../../ddt/regles';
import { Choix, Field, Num, Text, Toggle } from '../../ui/fields';
import { Photos } from '../../ui/photos';
import { majDdt, PointLigne, type SectionProps } from './commun';

const ETATS: { value: EtatPoint; label: string }[] = [
  { value: 'ok', label: 'Conforme' },
  { value: 'anomalie', label: 'Anomalie' },
  { value: 'nv', label: 'Non vérifiable' },
  { value: 'na', label: 'Sans objet' }
];
const OKNOK = [
  { value: 'ok' as const, label: 'Satisfaisant' },
  { value: 'nok' as const, label: 'Défaillant' },
  { value: 'nv' as const, label: 'Non mesuré' }
];

/** Anomalies retenues dans le rapport (hors mesures compensatoires). */
export const anomaliesElec = (points: Record<string, PointElec>) => Object.entries(points).filter(([k, p]) => !k.startsWith('IC') && p.etat === 'anomalie' && !p.compensee);

export function Electricite({ d, update, locked }: SectionProps) {
  const e = d.ddt.elec;
  const set = majDdt(update);
  const setE = (p: Partial<typeof e>) => set((y) => Object.assign(y.elec, p), 'électricité ' + Object.keys(p)[0], Object.values(p)[0]);
  const setP = (id: string, p: Partial<PointElec>) => set((y) => (y.elec.points[id] = { ...(y.elec.points[id] ?? { etat: 'ok' }), ...p }), 'électricité ' + id, p.etat);
  const rMax = e.diffOrigine ? rTerreMax(e.diffOrigine) : undefined;
  const pEau = d.ddt.pieces.filter((p) => p.eau);
  const nbAno = anomaliesElec(e.points).length;
  const restants = DOMAINES_ELEC.filter((x) => x.id !== 'IC').flatMap((x) => x.points).filter((p) => !e.points[p.id]).length;

  return (
    <>
      <section className="bloc">
        <h2>Installation</h2>
        <div className="grid">
          <Field label="Année de l’installation">
            <Num value={e.anneeInstallation ?? d.ddt.anneeElec} disabled={locked} onChange={(v) => (setE({ anneeInstallation: v }), set((y) => (y.anneeElec = v), 'année électricité', v))} />
          </Field>
          <Field label="Distributeur">
            <Text value={e.distributeur} disabled={locked} placeholder="Enedis…" onChange={(distributeur) => setE({ distributeur })} />
          </Field>
          <Field label="Alimentation" wide>
            <Choix
              value={e.alimentation}
              disabled={locked}
              onChange={(alimentation) => setE({ alimentation })}
              options={[
                { value: 'mono', label: 'Monophasé' },
                { value: 'tri', label: 'Triphasé' }
              ]}
            />
          </Field>
          <Field label="Calibre de l’AGCP">
            <Num value={e.agcpCalibre} disabled={locked} unit="A" onChange={(agcpCalibre) => setE({ agcpCalibre })} />
          </Field>
          <Field label="Différentiel à l’origine">
            <Num value={e.diffOrigine} disabled={locked} unit="mA" onChange={(diffOrigine) => setE({ diffOrigine })} />
          </Field>
        </div>
      </section>

      <section className="bloc">
        <h2>Mesures</h2>
        <div className="grid">
          <Field
            label="Résistance de la prise de terre"
            hint={
              e.rTerre !== undefined && rMax !== undefined ? (
                e.rTerre > rMax ? (
                  <span className="err">Supérieure à {Math.round(rMax)} Ω : non adaptée au différentiel de {e.diffOrigine} mA (B2.4)</span>
                ) : (
                  `Adaptée au différentiel de ${e.diffOrigine} mA (max. ${Math.round(rMax)} Ω)`
                )
              ) : (
                'Seuil : R × IΔn ≤ 50 V (100 Ω avec 500 mA)'
              )
            }
          >
            <Num value={e.rTerre} disabled={locked} unit="Ω" onChange={(rTerre) => setE({ rTerre })} />
          </Field>
        </div>
        <Field label="Continuité des conducteurs de protection" wide>
          <Choix value={e.continuite} disabled={locked} options={OKNOK} onChange={(continuite) => setE({ continuite })} />
        </Field>
        <Field label="Déclenchement des différentiels 30 mA (test)" wide>
          <Choix value={e.testDiff30} disabled={locked} options={OKNOK} onChange={(testDiff30) => setE({ testDiff30 })} />
        </Field>
        {e.rTerre !== undefined && rMax !== undefined && e.rTerre > rMax && e.points['B2.4']?.etat !== 'anomalie' && !locked && (
          <button className="btn" onClick={() => setP('B2.4', { etat: 'anomalie' })}>
            Relever l’anomalie B2.4
          </button>
        )}
      </section>

      {DOMAINES_ELEC.map((dom) => (
        <section className="bloc" key={dom.id}>
          <h2>
            <span className="point-code">{dom.id}</span> {dom.titre}
          </h2>
          {dom.id === 'B4' && <p className="intro">{pEau.length ? `Locaux concernés : ${pEau.map((p) => p.libelle).join(', ')}. Volumes 0, 1 et 2 à vérifier dans chacun.` : 'Aucune pièce avec baignoire ou douche déclarée dans les pièces.'}</p>}
          {dom.points.map((pt) => {
            const v = e.points[pt.id];
            return (
              <PointLigne
                key={pt.id}
                code={pt.id}
                libelle={pt.libelle}
                valeur={v?.etat}
                options={dom.id === 'IC' ? ETATS.filter((o) => o.value !== 'nv').map((o) => (o.value === 'anomalie' ? { ...o, label: 'Non' } : o.value === 'ok' ? { ...o, label: 'Oui' } : o)) : ETATS}
                onChange={(etat) => setP(pt.id, { etat })}
                disabled={locked}
                ton={v?.etat === 'anomalie' && dom.id !== 'IC' ? (v.compensee ? 'vert' : 'rouge') : v?.etat === 'nv' ? 'ambre' : undefined}
              >
                {v?.etat === 'anomalie' && dom.id !== 'IC' && (
                  <>
                    {pt.recommandation && <p className="muted">Recommandation : {pt.recommandation}</p>}
                    {pt.compensation && <Toggle checked={!!v.compensee} disabled={locked} onChange={(compensee) => setP(pt.id, { compensee })} label={`Mesure compensatoire : ${pt.compensation}`} />}
                    <Photos dossierId={d.id} ids={v.photos ?? []} disabled={locked} libelle={pt.libelle} onChange={(photos) => setP(pt.id, { photos })} />
                  </>
                )}
                {v?.etat === 'nv' && (
                  <Field label="Motif (obligatoire)" wide>
                    <input className="input" list="motifs-nv" value={v.motif ?? ''} disabled={locked} onChange={(ev) => setP(pt.id, { motif: ev.target.value })} placeholder="Choisir ou écrire le motif" />
                  </Field>
                )}
              </PointLigne>
            );
          })}
        </section>
      ))}
      <datalist id="motifs-nv">
        {MOTIFS_NV.map((m) => (
          <option key={m} value={m} />
        ))}
      </datalist>

      <section className="bloc">
        <h2>Synthèse</h2>
        <p>
          {nbAno ? `${nbAno} anomalie${nbAno > 1 ? 's' : ''} retenue${nbAno > 1 ? 's' : ''}.` : 'Aucune anomalie retenue.'} {restants ? `${restants} point${restants > 1 ? 's' : ''} à renseigner.` : 'Tous les points sont renseignés.'}
        </p>
        <Field label="Parties du bien non visitées et justification" wide>
          <textarea className="input" rows={3} disabled={locked} value={e.nonVisites ?? ''} onChange={(ev) => setE({ nonVisites: ev.target.value })} />
        </Field>
      </section>
    </>
  );
}
