import { useRef, useState } from 'react';
import { COMPOSANTS_AMIANTE, FIBRES } from '../../ddt/catalogues';
import type { Materiau, Prelevement } from '../../ddt/model';
import { enAttenteLabo, EVAL_B, evaluationListeB, presenceAmiante, SCORE_A, scoreListeA } from '../../ddt/regles';
import { telecharger } from '../../lib/backup';
import { uid } from '../../model';
import { Choix, Field, Select, Text } from '../../ui/fields';
import { Liste } from '../../ui/liste';
import { Photos } from '../../ui/photos';
import { lireCsv, majDdt, nomsPieces, versCsv, type SectionProps } from './commun';

const COMPOSANTS = COMPOSANTS_AMIANTE.map((c) => ({ value: c.id, label: `${c.liste === 'A' ? 'A · ' : 'B · '}${c.libelle}` }));
const PRESENCE: Record<string, string> = { oui: 'Amiante', non: 'Sans amiante', attente: 'Analyse en attente' };

export const conclusionMateriau = (m: Materiau) => (m.liste === 'A' ? scoreListeA(m) : evaluationListeB(m));

export function Amiante({ d, update, locked, focusId }: SectionProps) {
  const a = d.ddt.amiante;
  const set = majDdt(update);
  const fichier = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const prochaineRef = () => `ECH-${String(a.prelevements.length + 1).padStart(2, '0')}`;
  const attente = enAttenteLabo(a);

  const exporter = () => {
    const rows = [['Référence', 'Pièce', 'Matériaux rattachés', 'Description', 'Adresse', 'Dossier'], ...a.prelevements.map((p) => [p.ref, a.materiaux.filter((m) => m.prelevementId === p.id).map((m) => m.piece).filter(Boolean).join(', '), a.materiaux.filter((m) => m.prelevementId === p.id).map((m) => m.libelle).join(', '), p.description, d.adresse.label, d.reference])];
    telecharger(new Blob([versCsv(rows)], { type: 'text/csv' }), `demande-analyse-${d.reference}.csv`);
  };
  // Résultats : une ligne par échantillon, colonnes référence ; résultat (positif/négatif, présence/absence) ; fibres.
  const importer = async (f?: File) => {
    if (!f) return;
    const rows = lireCsv(await f.text());
    let n = 0;
    set((y) => {
      for (const r of rows) {
        const p = y.amiante.prelevements.find((x) => x.ref.toUpperCase() === r[0]?.toUpperCase());
        if (!p || !r[1]) continue;
        const pos = /pos|prés|pres|oui|detect|détect/i.test(r[1]) && !/non|abs|neg|nég/i.test(r[1]);
        p.resultat = pos ? 'positif' : 'negatif';
        if (r[2]) p.fibres = r[2];
        n++;
      }
    }, 'import résultats laboratoire', f.name);
    setMsg(n ? `${n} résultat${n > 1 ? 's' : ''} importé${n > 1 ? 's' : ''}.` : 'Aucune référence d’échantillon reconnue dans le fichier.');
  };

  return (
    <>
      {attente && <p className="avert">En attente du laboratoire : le rapport définitif ne peut pas être édité tant que chaque prélèvement n’a pas de résultat.</p>}
      <section className="bloc">
        <h2>Matériaux et produits repérés</h2>
        <p className="intro">Listes A et B (annexe 13-9 du code de la santé publique), pièce par pièce.</p>
        <Liste<Materiau>
          items={a.materiaux}
          pieces={nomsPieces(d)}
          disabled={locked}
          focusId={focusId}
          onChange={(materiaux, champ) => set((y) => (y.amiante.materiaux = materiaux), champ)}
          nouveau={() => ({ id: uid(), libelle: 'Matériau', photos: [], liste: 'B', composant: 'B-sol', critere: 'jugement' })}
          ajouter="Matériau"
          vide="Aucun matériau repéré."
          resume={(m) => {
            const p = presenceAmiante(m, a);
            const c = conclusionMateriau(m);
            return [`Liste ${m.liste}`, p && PRESENCE[p], p === 'oui' && c ? (m.liste === 'A' ? `Score ${c}` : c) : ''].filter(Boolean).join(' · ');
          }}
          alerte={(m) => (presenceAmiante(m, a) === 'oui' ? 'Amiante' : undefined)}
          editeur={(m, maj) => {
            const p = presenceAmiante(m, a);
            const c = conclusionMateriau(m);
            return (
              <>
                <Field label="Composant" wide>
                  <Select value={m.composant} disabled={locked} options={COMPOSANTS} onChange={(composant) => maj({ composant, liste: COMPOSANTS_AMIANTE.find((k) => k.id === composant)!.liste })} />
                </Field>
                <Field label="Critère de décision" wide>
                  <Choix
                    value={m.critere}
                    disabled={locked}
                    onChange={(critere) => maj({ critere })}
                    options={[
                      { value: 'document', label: 'Marquage ou document' },
                      { value: 'jugement', label: 'Jugement de l’opérateur' },
                      { value: 'prelevement', label: 'Prélèvement' }
                    ]}
                  />
                </Field>
                {m.critere !== 'prelevement' ? (
                  <Field label="Conclusion" wide>
                    <Choix
                      value={m.presence}
                      disabled={locked}
                      onChange={(presence) => maj({ presence })}
                      options={[
                        { value: 'non', label: 'Sans amiante' },
                        { value: 'oui', label: 'Amiante' }
                      ]}
                    />
                  </Field>
                ) : (
                  <div className="ligne-masque">
                    <Field label="Prélèvement">
                      <Select value={m.prelevementId} disabled={locked} options={a.prelevements.map((x) => ({ value: x.id, label: x.ref }))} onChange={(prelevementId) => maj({ prelevementId })} />
                    </Field>
                    {!locked && (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          const n: Prelevement = { id: uid(), ref: prochaineRef(), description: `${m.libelle}${m.piece ? ` (${m.piece})` : ''}`, photos: [] };
                          set((y) => {
                            y.amiante.prelevements.push(n);
                            y.amiante.materiaux.find((x) => x.id === m.id)!.prelevementId = n.id;
                          }, 'nouveau prélèvement', n.ref);
                        }}
                      >
                        + Nouveau prélèvement
                      </button>
                    )}
                  </div>
                )}
                {p && p !== 'non' && (
                  <div className="sous-bloc">
                    <h3 className="sous-titre">État de conservation (grille Liste {m.liste})</h3>
                    <Field label="Protection physique" wide>
                      <Choix
                        value={m.protection}
                        disabled={locked}
                        onChange={(protection) => maj({ protection })}
                        options={[
                          { value: 'etanche', label: 'Étanche' },
                          { value: 'non', label: 'Absente ou non étanche' }
                        ]}
                      />
                    </Field>
                    {m.protection === 'non' && (
                      <>
                        <Field label="Dégradation" wide>
                          <Choix
                            value={m.degradation}
                            disabled={locked}
                            onChange={(degradation) => maj({ degradation })}
                            options={[
                              { value: 'non', label: 'Non dégradé' },
                              { value: 'ponctuelle', label: 'Ponctuelle' },
                              { value: 'generalisee', label: 'Généralisée' }
                            ]}
                          />
                        </Field>
                        <Field label="Risque de dégradation (circulation d’air, chocs, vibrations)" wide>
                          <Choix
                            value={m.risque}
                            disabled={locked}
                            onChange={(risque) => maj({ risque })}
                            options={[
                              { value: 'faible', label: 'Faible' },
                              { value: 'fort', label: 'Fort' }
                            ]}
                          />
                        </Field>
                      </>
                    )}
                    {c !== undefined && <p className={c === 3 || c === 'AC2' ? 'erreur-box' : 'avert'}>{m.liste === 'A' ? SCORE_A[c as number] : EVAL_B[c as string]}</p>}
                  </div>
                )}
                <Photos dossierId={d.id} ids={m.photos} disabled={locked} libelle={m.libelle} onChange={(photos) => maj({ photos })} />
              </>
            );
          }}
        />
      </section>

      <section className="bloc">
        <h2>Prélèvements</h2>
        {!a.prelevements.length && <p className="vide">Aucun prélèvement. Créez-les depuis un matériau (critère « Prélèvement »).</p>}
        {a.prelevements.map((p, i) => (
          <div className="sous-bloc" key={p.id}>
            <div className="grid">
              <Field label="Référence">
                <Text value={p.ref} disabled={locked} onChange={(ref) => set((y) => (y.amiante.prelevements[i].ref = ref), 'référence prélèvement', ref)} />
              </Field>
              <Field label="Matériaux rattachés (ZPSO)">
                <span className="valeur">{a.materiaux.filter((m) => m.prelevementId === p.id).map((m) => m.libelle).join(', ') || '—'}</span>
              </Field>
              <Field label="Description" wide>
                <Text value={p.description} disabled={locked} onChange={(description) => set((y) => (y.amiante.prelevements[i].description = description), 'description prélèvement')} />
              </Field>
              <Field label="Résultat du laboratoire" wide>
                <Choix
                  value={p.resultat}
                  disabled={locked}
                  onChange={(resultat) => set((y) => (y.amiante.prelevements[i].resultat = resultat), 'résultat ' + p.ref, resultat)}
                  options={[
                    { value: 'negatif', label: 'Absence d’amiante' },
                    { value: 'positif', label: 'Présence d’amiante' }
                  ]}
                />
              </Field>
              {p.resultat === 'positif' && (
                <Field label="Nature des fibres">
                  <Select value={p.fibres} disabled={locked} options={FIBRES.map((f) => ({ value: f, label: f }))} onChange={(fibres) => set((y) => (y.amiante.prelevements[i].fibres = fibres), 'fibres ' + p.ref)} />
                </Field>
              )}
            </div>
            <Photos dossierId={d.id} ids={p.photos} disabled={locked} libelle={p.ref} onChange={(photos) => set((y) => (y.amiante.prelevements[i].photos = photos), 'photos ' + p.ref)} />
          </div>
        ))}
        <div className="row-btns">
          <Field label="Laboratoire">
            <Text value={a.laboratoire} disabled={locked} placeholder="Laboratoire accrédité Cofrac" onChange={(laboratoire) => set((y) => (y.amiante.laboratoire = laboratoire), 'laboratoire')} />
          </Field>
        </div>
        {a.prelevements.length > 0 && (
          <div className="actions-col">
            <button className="btn" onClick={exporter}>
              Exporter la demande d’analyse (CSV)
            </button>
            {!locked && (
              <button className="btn ghost" onClick={() => fichier.current?.click()}>
                Importer les résultats (CSV)
              </button>
            )}
            <input ref={fichier} type="file" accept=".csv,text/csv,.txt" hidden onChange={(e) => (importer(e.target.files?.[0]), (e.target.value = ''))} />
          </div>
        )}
        {msg && <p className="ok-mark">{msg}</p>}
        <p className="note">Fichier de résultats attendu : une ligne par échantillon « référence ; résultat ; fibres ».</p>
      </section>

      <section className="bloc">
        <h2>Locaux et parties non visités</h2>
        <textarea className="input" rows={3} disabled={locked} value={a.nonVisites ?? ''} onChange={(e) => set((y) => (y.amiante.nonVisites = e.target.value), 'amiante non visités')} />
      </section>
    </>
  );
}
