import { coutScenario, cibleScenario2, TRAVAUX } from '../engine/scenarios';
import type { Calcul } from '../store';
import { Pastille } from '../ui/etiquette';
import type { SectionProps } from './Sections';

const eur = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 0 }) + ' €';

export function Scenarios({ d, update, locked, calcul }: SectionProps & { calcul: Calcul | null }) {
  const base = calcul?.base.ok ? calcul.base : null;
  if (!base) return <p className="vide">Les scénarios s’ouvrent dès que le logement est calculable. Complétez d’abord les rubriques signalées en haut de l’écran.</p>;
  const { cible, derogation } = cibleScenario2(base.classe);

  return (
    <>
      {[0, 1].map((i) => {
        const s = d.scenarios[i];
        const r = calcul?.scenarios[i];
        const ok = r && r.ok ? r : null;
        const [cmin, cmax] = coutScenario(d, s.travaux);
        const atteint = ok && cible.includes(ok.classe);
        const enDerogation = ok && !atteint && derogation.includes(ok.classe);
        const toggle = (id: string) =>
          update(
            (x) => {
              const t = x.scenarios[i].travaux;
              const exclus: Record<string, string> = { murs_ite: 'murs_iti', murs_iti: 'murs_ite', pac: 'chaudiere', chaudiere: 'pac', vmc_hygro: 'vmc_df', vmc_df: 'vmc_hygro' };
              x.scenarios[i].travaux = t.includes(id) ? t.filter((y) => y !== id) : [...t.filter((y) => y !== exclus[id]), id];
            },
            `scénario ${i + 1}`,
            id
          );
        return (
          <section className="bloc" key={i}>
            <h2>{i === 0 ? 'Scénario 1 · travaux prioritaires' : 'Scénario 2 · rénovation performante'}</h2>
            <p className="intro">
              {i === 0
                ? 'Les premiers travaux à engager, souvent les plus rentables.'
                : `Objectif : classe ${cible.join(' ou ')}${derogation.length ? `, ou ${derogation.join(' ou ')} en cas de contrainte technique, architecturale ou patrimoniale justifiée` : ''}.`}
            </p>
            <div className="travaux">
              {TRAVAUX.filter((t) => t.applicable(d)).map((t) => (
                <label key={t.id} className={'travail' + (s.travaux.includes(t.id) ? ' on' : '')}>
                  <input type="checkbox" checked={s.travaux.includes(t.id)} disabled={locked} onChange={() => toggle(t.id)} />
                  <span>
                    <b>{t.label}</b>
                    <small>{t.detail}</small>
                  </span>
                </label>
              ))}
            </div>
            {s.travaux.length > 0 && (
              <div className="projection">
                <div className="proj-labels">
                  <Pastille classe={base.classe} />
                  <span className="fleche" aria-label="devient">
                    ⟶
                  </span>
                  {ok ? <Pastille classe={ok.classe} size="l" /> : <span className="muted">{r && !r.ok ? r.message : 'Calcul…'}</span>}
                </div>
                {ok && (
                  <dl className="chiffres">
                    <div>
                      <dt>Énergie</dt>
                      <dd>
                        {ok.ep} kWh/m²/an <small>({Math.round(((ok.ep - base.ep) / base.ep) * 100)} %)</small>
                      </dd>
                    </div>
                    <div>
                      <dt>Émissions</dt>
                      <dd>
                        {ok.ges} kg CO₂/m²/an <small>({Math.round(((ok.ges - base.ges) / Math.max(base.ges, 1)) * 100)} %)</small>
                      </dd>
                    </div>
                    <div>
                      <dt>Coût des travaux</dt>
                      <dd>
                        {eur(Math.round(cmin / 100) * 100)} à {eur(Math.round(cmax / 100) * 100)}
                      </dd>
                    </div>
                    <div>
                      <dt>Économies sur la facture</dt>
                      <dd>{eur(Math.max(0, base.cout.total - ok.cout.total))} par an</dd>
                    </div>
                  </dl>
                )}
                {i === 1 && ok && !atteint && (
                  <div className={enDerogation ? 'avert' : 'erreur-box'}>
                    <p>
                      {enDerogation
                        ? `Classe ${ok.classe} : une justification des contraintes empêchant d’atteindre ${cible.join(' ou ')} est obligatoire.`
                        : `Classe ${ok.classe} : l’objectif n’est pas atteint. Ajoutez des travaux.`}
                    </p>
                    {enDerogation && (
                      <textarea
                        className="input"
                        rows={3}
                        disabled={locked}
                        placeholder="Ex. : façade classée, ITE interdite par le PLU…"
                        value={s.justification ?? ''}
                        onChange={(e) => update((x) => (x.scenarios[1].justification = e.target.value), 'justification scénario 2')}
                      />
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
      <p className="note">Coûts indicatifs issus de ratios moyens du marché, à ajuster selon le contexte local.</p>
    </>
  );
}
