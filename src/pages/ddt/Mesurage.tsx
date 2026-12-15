import { mesurer } from '../../ddt/regles';
import { Choix, Field } from '../../ui/fields';
import { fr, majDdt, type SectionProps } from './commun';

export function Mesurage({ d, update, locked }: SectionProps) {
  const x = d.ddt;
  const set = majDdt(update);
  const m = mesurer(x.pieces);
  const mode = x.mesurage.mode;
  const voirC = mode !== 'BOUTIN';
  const voirB = mode !== 'CARREZ';
  const sref = mode === 'CARREZ' ? m.carrez : m.boutin;

  return (
    <>
      <section className="bloc">
        <h2>Mesurage</h2>
        <Field label="Surface à certifier" wide hint={mode === 'CARREZ' ? 'Vente d’un lot de copropriété (loi du 18/12/1996)' : mode === 'BOUTIN' ? 'Location : surface habitable (art. R156-1 CCH)' : 'Les deux surfaces dans le même rapport'}>
          <Choix
            value={mode}
            disabled={locked}
            onChange={(v) => set((y) => (y.mesurage.mode = v), 'mode de mesurage', v)}
            options={[
              { value: 'CARREZ', label: 'Carrez' },
              { value: 'BOUTIN', label: 'Boutin' },
              { value: 'DOUBLE', label: 'Les deux' }
            ]}
          />
        </Field>
        <div className="totaux">
          {voirC && (
            <div>
              <span>Surface privative (Carrez)</span>
              <b>{fr(m.carrez)} m²</b>
            </div>
          )}
          {voirB && (
            <div>
              <span>Surface habitable (Boutin)</span>
              <b>{fr(m.boutin)} m²</b>
            </div>
          )}
        </div>
        {m.lotsExclus.length > 0 && <p className="avert">Lot{m.lotsExclus.length > 1 ? 's' : ''} {m.lotsExclus.join(', ')} de moins de 8 m² : exclu{m.lotsExclus.length > 1 ? 's' : ''} de la surface Carrez.</p>}
        {x.modules.includes('dpe') && sref > 0 && Math.abs(sref - d.general.sref) > 0.01 && !locked && (
          <div className="avert">
            <p>
              Surface de référence du DPE : {fr(d.general.sref)} m². Reprendre {fr(sref)} m² ? Vérifiez au préalable les règles propres au DPE (véranda chauffée, cellier, combles).
            </p>
            <button className="btn" onClick={() => update((y) => (y.general.sref = sref), 'Sref depuis le mesurage', sref)}>
              Utiliser {fr(sref)} m² pour le DPE
            </button>
          </div>
        )}
      </section>

      <section className="bloc">
        <h2>Détail par pièce</h2>
        {!x.pieces.length ? (
          <p className="vide">
            Aucune pièce. <a href={`#/d/${d.id}/pieces`}>Saisir les pièces et leurs dimensions</a>.
          </p>
        ) : (
          <div className="table-defil">
            <table className="tableau">
              <thead>
                <tr>
                  <th>Pièce</th>
                  <th>Sol</th>
                  {voirC && <th>Carrez</th>}
                  {voirB && <th>Boutin</th>}
                  <th>Observation</th>
                </tr>
              </thead>
              <tbody>
                {x.niveaux.map((n) =>
                  m.lignes
                    .filter((l) => l.piece.niveau === n)
                    .map((l, i) => (
                      <tr key={l.piece.id}>
                        <td>
                          {i === 0 && (
                            <>
                              <small className="muted">{n}</small>
                              <br />
                            </>
                          )}
                          <a href={`#/d/${d.id}/pieces/${l.piece.id}`}>{l.piece.libelle}</a>
                        </td>
                        <td>{fr(l.brute)}</td>
                        {voirC && <td>{fr(l.carrez)}</td>}
                        {voirB && <td>{fr(l.boutin)}</td>}
                        <td className="muted">{[l.motif, l.piece.sousHauteur ? `${fr(l.piece.sousHauteur)} m² sous 1,80 m` : ''].filter(Boolean).join(' · ')}</td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        )}
        <p className="note">Touchez une pièce pour corriger ses dimensions. Surfaces arrondies au centième.</p>
      </section>
    </>
  );
}
