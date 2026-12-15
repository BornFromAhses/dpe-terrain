import { useLiveQuery } from 'dexie-react-hooks';
import { avecDefauts, db } from '../../db';
import { aConfirmer, bloquants, resume } from '../../ddt/cloture';
import { finValidite, MODULES } from '../../ddt/regles';
import type { ModuleId } from '../../ddt/model';
import type { Resultat } from '../../engine/calcul';
import { Pastille } from '../../ui/etiquette';
import { confirmer } from '../../ui/liste';
import { ddtVide } from '../../ddt/model';
import { nouveauDossier } from '../../sample';
import { dateFr, majDdt, type SectionProps } from './commun';

/** Nouvelle mission sur le même bien et pour le même client : rien n'est ressaisi. */
async function nouvelleMission(d: SectionProps['d']) {
  const n = nouveauDossier((await db.dossiers.count()) + 1);
  const x = d.ddt;
  Object.assign(n, { commanditaire: structuredClone(d.commanditaire), adresse: structuredClone(d.adresse), general: structuredClone(d.general) });
  n.ddt = { ...ddtVide(), transaction: x.transaction, copropriete: x.copropriete, datePermis: x.datePermis, presenceGaz: x.presenceGaz, anneeElec: x.anneeElec, anneeGaz: x.anneeGaz, cadastre: x.cadastre, lots: structuredClone(x.lots), niveaux: [...x.niveaux], pieces: structuredClone(x.pieces).map((p) => ({ ...p, photos: [] })), croquis: { ...x.croquis } };
  await db.dossiers.put(n);
  location.hash = `#/d/${n.id}/mission`;
}

export const PREMIERE_SECTION: Record<ModuleId, string> = { dpe: 'general', audit: 'audit', mesurage: 'mesurage', elec: 'elec', gaz: 'gaz', amiante: 'amiante', plomb: 'plomb', erp: 'erp' };

export function Synthese({ d, update, locked, dpe, ouvrirDdt, ouvrirDpe }: SectionProps & { dpe: Resultat | null; ouvrirDdt: () => void; ouvrirDpe: () => void }) {
  const p = avecDefauts(useLiveQuery(() => db.profil.get('profil'), []));
  const set = majDdt(update);
  const actifs = MODULES.filter((m) => d.ddt.modules.includes(m.id));
  const clos = d.ddt.admin.clos;
  const tousClos = actifs.every((m) => clos[m.id]);

  return (
    <>
      <section className="bloc">
        <h2>Dossier de diagnostic technique</h2>
        <p className="intro">
          {d.commanditaire.nom || 'Client à saisir'} · {d.adresse.label || 'adresse à saisir'} · {d.ddt.transaction === 'VENTE' ? 'vente' : 'location'}, visite du {dateFr(d.dateVisite)}.
        </p>
        <ul className="synthese">
          {actifs.map((m) => {
            const b = bloquants(d, m.id, p);
            const fin = finValidite(d, m.id);
            const ferme = clos[m.id];
            return (
              <li key={m.id} className={ferme ? 'clos' : b.length ? 'incomplet' : ''}>
                <a href={`#/d/${d.id}/${PREMIERE_SECTION[m.id]}`} className="syn-tete">
                  <b>{m.label}</b>
                  <span>{m.id === 'dpe' || m.id === 'audit' ? (dpe ? <Pastille classe={dpe.classe} size="s" /> : 'À compléter') : resume(d, m.id)}</span>
                </a>
                <span className="muted">{fin ? `Valable jusqu’au ${dateFr(fin)}` : 'Validité illimitée (sauf travaux)'}</span>
                {ferme ? (
                  <span className="ok-mark">
                    Clôturé le {dateFr(ferme)}
                    {!locked && (
                      <button type="button" className="btn ghost" onClick={() => set((y) => delete y.admin.clos[m.id], 'réouverture ' + m.id)}>
                        Rouvrir
                      </button>
                    )}
                  </span>
                ) : b.length ? (
                  <ul className="anomalies">
                    {b.map((t) => (
                      <li key={t}>
                        <span className="bloquant">{t}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  !locked && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => {
                        const c = aConfirmer(d, m.id);
                        if (c.length && !confirmer(`${c.join('\n')}\n\nLe formulaire de transmission à l’ARS est joint au rapport. Confirmez-vous la clôture ?`)) return;
                        set((y) => (y.admin.clos[m.id] = new Date().toISOString().slice(0, 10)), 'clôture ' + m.id);
                      }}
                    >
                      Clôturer
                    </button>
                  )
                )}
              </li>
            );
          })}
        </ul>
        {!actifs.length && <p className="vide">Aucun diagnostic coché dans Client et bien.</p>}
      </section>

      <section className="bloc">
        <h2>Rapports</h2>
        <p className="intro">{tousClos ? 'Tous les diagnostics sont clôturés : le DDT est définitif.' : 'Tant qu’un diagnostic n’est pas clôturé, le DDT porte la mention « projet ».'}</p>
        <div className="actions-col">
          <button className="btn primary" onClick={ouvrirDdt} disabled={!actifs.length}>
            Imprimer le DDT complet
          </button>
          {d.ddt.modules.includes('dpe') && (
            <button className="btn" onClick={ouvrirDpe} disabled={!dpe}>
              Rapport DPE seul
            </button>
          )}
        </div>
        {d.ddt.admin.facture && d.ddt.admin.paiement !== 'paye' && <p className="note">Facture {d.ddt.admin.facture.numero} non réglée.</p>}
      </section>

      <section className="bloc">
        <h2>Autre mission sur ce bien</h2>
        <p className="intro">Renouvellement d’un ERP, location après une vente… Le client, l’adresse, le bien et ses pièces sont repris ; les diagnostics repartent à zéro.</p>
        <button className="btn" onClick={() => nouvelleMission(d)}>
          Nouvelle mission pour ce bien
        </button>
      </section>
    </>
  );
}
