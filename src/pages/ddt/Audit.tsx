import { coutScenario, TRAVAUX } from '../../engine/scenarios';
import type { ScenarioRes } from '../../store';
import type { Calcul } from '../../store';
import type { Resultat } from '../../engine/calcul';
import type { Dossier } from '../../model';
import { Pastille } from '../../ui/etiquette';
import { Choix, Field } from '../../ui/fields';
import { majDdt, type SectionProps } from './commun';

const eur = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 0 }) + ' €';
const RANG = 'ABCDEFG';
const auMoins = (c: string, cible: string) => RANG.indexOf(c) <= RANG.indexOf(cible);

export function Audit({ d, update, locked, calcul }: SectionProps & { calcul: Calcul | null }) {
  const a = d.ddt.auditEnergetique;
  const set = majDdt(update);
  const base = calcul?.base.ok ? calcul.base : null;
  if (!base) return <p className="vide">L’audit reprend l’état initial du DPE. Complétez d’abord le DPE pour ouvrir les parcours de travaux.</p>;
  const passoire = ['F', 'G'].includes(base.classe);
  const exclus: Record<string, string> = { murs_ite: 'murs_iti', murs_iti: 'murs_ite', pac: 'chaudiere', chaudiere: 'pac', vmc_hygro: 'vmc_df', vmc_df: 'vmc_hygro' };
  const basculer = (liste: string[], id: string) => (liste.includes(id) ? liste.filter((y) => y !== id) : [...liste.filter((y) => y !== exclus[id]), id]);


  const etapes = a.etapes;
  const res = calcul?.audit;
  const derniere = res?.etapes[etapes.length - 1];
  const finale = derniere && derniere.ok ? derniere.classe : undefined;
  const e1 = res?.etapes[0];
  const c1 = e1 && e1.ok ? e1.classe : undefined;
  const glob = res?.global && res.global.ok ? res.global.classe : undefined;

  return (
    <>
      <section className="bloc">
        <h2>Audit énergétique réglementaire</h2>
        <p className="intro">
          État initial repris du DPE : classe {base.classe}, {base.ep} kWh/m²/an. Objectif : rénovation performante, classe B
          {passoire ? ' (ou C en cas de contrainte justifiée)' : ''}.
        </p>
        <Field label="Motif" wide>
          <Choix
            value={a.motif}
            disabled={locked}
            onChange={(motif) => set((y) => (y.auditEnergetique.motif = motif), 'motif audit', motif)}
            options={[
              { value: 'vente', label: 'Vente (maison ou monopropriété E, F, G)' },
              { value: 'volontaire', label: 'Audit volontaire' }
            ]}
          />
        </Field>
        <Field label="Pathologies du bâti et état des équipements" wide>
          <textarea className="input" rows={4} disabled={locked} placeholder="Humidité, défauts d’étanchéité à l’air, état des équipements…" value={a.pathologies ?? ''} onChange={(e) => set((y) => (y.auditEnergetique.pathologies = e.target.value), 'pathologies')} />
        </Field>
      </section>

      <section className="bloc">
        <h2>Proposition 1 · parcours par étapes</h2>
        {etapes.map((t, k) => {
          const cumul = [...new Set(etapes.slice(0, k + 1).flat())];
          return (
            <div className="sous-bloc" key={k}>
              <h3 className="sous-titre">
                Étape {k + 1}
                {k === 0 && passoire ? ' : sortir du statut de passoire (classe E au moins)' : k === etapes.length - 1 ? ' : rénovation performante' : ''}
              </h3>
              <div className="travaux">
                {TRAVAUX.filter((x) => x.applicable(d)).map((x) => {
                  const avant = etapes.slice(0, k).flat().includes(x.id);
                  return (
                    <label key={x.id} className={'travail' + (t.includes(x.id) || avant ? ' on' : '')}>
                      <input type="checkbox" checked={t.includes(x.id) || avant} disabled={locked || avant} onChange={() => set((y) => (y.auditEnergetique.etapes[k] = basculer(y.auditEnergetique.etapes[k], x.id)), `audit étape ${k + 1}`, x.id)} />
                      <span>
                        <b>{x.label}</b>
                        <small>{avant ? 'Déjà réalisé à une étape précédente' : x.detail}</small>
                      </span>
                    </label>
                  );
                })}
              </div>
              <Projection d={d} base={base} r={res?.etapes[k]} travaux={t} cumul={cumul} />
            </div>
          );
        })}
        <div className="actions-col">
          {!locked && etapes.length < 3 && (
            <button className="btn ghost" onClick={() => set((y) => y.auditEnergetique.etapes.push([]), 'ajout étape audit')}>
              + Étape
            </button>
          )}
          {!locked && etapes.length > 2 && (
            <button className="btn ghost danger" onClick={() => set((y) => y.auditEnergetique.etapes.pop(), 'retrait étape audit')}>
              Retirer la dernière étape
            </button>
          )}
        </div>
        {passoire && c1 && !auMoins(c1, 'E') && <p className="erreur-box">Étape 1 en classe {c1} : elle doit au moins atteindre la classe E.</p>}
        {finale && !auMoins(finale, 'B') && (
          <div className={passoire && auMoins(finale, 'C') ? 'avert' : 'erreur-box'}>
            <p>{passoire && auMoins(finale, 'C') ? `Classe ${finale} : justifiez les contraintes qui empêchent d’atteindre B.` : `Classe ${finale} : l’objectif n’est pas atteint. Ajoutez des travaux.`}</p>
            {passoire && auMoins(finale, 'C') && <textarea className="input" rows={3} disabled={locked} value={a.justification ?? ''} placeholder="Contrainte technique, architecturale ou patrimoniale" onChange={(e) => set((y) => (y.auditEnergetique.justification = e.target.value), 'justification audit')} />}
          </div>
        )}
      </section>

      <section className="bloc">
        <h2>Proposition 2 · rénovation en une étape</h2>
        <div className="travaux">
          {TRAVAUX.filter((x) => x.applicable(d)).map((x) => (
            <label key={x.id} className={'travail' + (a.global.includes(x.id) ? ' on' : '')}>
              <input type="checkbox" checked={a.global.includes(x.id)} disabled={locked} onChange={() => set((y) => (y.auditEnergetique.global = basculer(y.auditEnergetique.global, x.id)), 'audit bouquet global', x.id)} />
              <span>
                <b>{x.label}</b>
                <small>{x.detail}</small>
              </span>
            </label>
          ))}
        </div>
        <Projection d={d} base={base} r={res?.global} travaux={a.global} cumul={a.global} />
        {glob && !auMoins(glob, passoire ? 'C' : 'B') && <p className="erreur-box">Classe {glob} : l’objectif n’est pas atteint.</p>}
      </section>
      <p className="note">
        Coûts indicatifs issus de ratios moyens du marché. Aides (MaPrimeRénov’ Parcours accompagné, CEE) : estimation à confirmer selon les revenus du ménage. L’export XML de l’audit vers l’observatoire ADEME n’est pas encore disponible.
      </p>
    </>
  );
}

function Projection({ d, base, r, travaux, cumul }: { d: Dossier; base: Resultat; r: ScenarioRes | undefined; travaux: string[]; cumul: string[] }) {
  const ok = r && r.ok ? r : null;
  if (!travaux.length) return null;
  const [cmin, cmax] = coutScenario(d, travaux);
  return (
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
            <dt>Coût de l’étape</dt>
            <dd>
              {eur(Math.round(cmin / 100) * 100)} à {eur(Math.round(cmax / 100) * 100)}
            </dd>
          </div>
          <div>
            <dt>Économies cumulées</dt>
            <dd>{eur(Math.max(0, base.cout.total - ok.cout.total))} par an</dd>
          </div>
          <div>
            <dt>Travaux cumulés</dt>
            <dd>{cumul.length}</dd>
          </div>
        </dl>
      )}
    </div>
  );
};
