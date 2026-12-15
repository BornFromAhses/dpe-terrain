import { PERIODES, classeAltitude, departement, label, periodePourAnnee, zonePourDepartement } from '../../engine/catalog';
import type { ModuleId } from '../../ddt/model';
import { MODULES, obligations, type Obligation } from '../../ddt/regles';
import { altitude, type AdresseBan } from '../../lib/geo';
import type { Dossier } from '../../model';
import { Choix, Field, Num, Select, Text, Toggle } from '../../ui/fields';
import { AdresseInput } from '../Sections';
import { majDdt, type SectionProps } from './commun';

const STATUT: Record<Obligation['statut'], string> = { obligatoire: 'Obligatoire', a_verifier: 'À vérifier', non: 'Non requis' };

export function Mission({ d, update, locked, enLigne, classeDpe }: SectionProps & { classeDpe?: string }) {
  const g = d.general;
  const x = d.ddt;
  const set = majDdt(update);
  const setG = (p: Partial<Dossier['general']>) => update((y) => Object.assign(y.general, p), Object.keys(p)[0], Object.values(p)[0]);
  const setC = (p: Partial<Dossier['commanditaire']>) => update((y) => Object.assign(y.commanditaire, p), 'commanditaire', Object.values(p)[0]);
  const choisirAdresse = async (a: AdresseBan) => {
    const zone = zonePourDepartement(departement(a.codePostal, a.codeInsee));
    update((y) => {
      y.adresse = { ...y.adresse, ...a };
      if (zone) y.general.zone = zone;
    }, 'adresse', a.label);
    const z = await altitude(a.lat, a.lon).catch(() => null);
    if (z !== null) update((y) => (y.general.altitude = classeAltitude(z)), 'altitude', z);
  };
  const obl = obligations(d, classeDpe);
  const basculer = (m: ModuleId, on: boolean) => set((y) => (y.modules = on ? MODULES.map((k) => k.id).filter((k) => k === m || y.modules.includes(k)) : y.modules.filter((k) => k !== m)), on ? `ajout ${m}` : `retrait ${m}`);
  const recommandes = obl.filter((o) => o.statut === 'obligatoire').map((o) => o.module);
  const manquants = recommandes.filter((m) => !x.modules.includes(m));

  return (
    <>
      <section className="bloc">
        <h2>Client</h2>
        <div className="grid">
          <Field label="Qualité">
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

      <section className="bloc">
        <h2>Le bien</h2>
        <Field label="Adresse" wide hint={enLigne ? 'Commencez à taper, choisissez dans la liste : zone climatique, altitude et coordonnées sont déduites.' : 'Hors ligne : saisissez le code postal, la zone climatique est déduite du département.'}>
          <AdresseInput d={d} disabled={locked} enLigne={enLigne} onPick={choisirAdresse} onText={(l) => update((y) => (y.adresse.label = l), 'adresse', l)} />
        </Field>
        <div className="grid">
          <Field label="Code postal">
            <Text
              value={d.adresse.codePostal}
              disabled={locked}
              onChange={(cp) =>
                update((y) => {
                  y.adresse.codePostal = cp;
                  const z = cp.length === 5 ? zonePourDepartement(departement(cp, y.adresse.codeInsee)) : '';
                  if (z) y.general.zone = z;
                }, 'code postal', cp)
              }
            />
          </Field>
          <Field label="Commune">
            <Text value={d.adresse.commune} disabled={locked} onChange={(commune) => update((y) => (y.adresse.commune = commune), 'commune', commune)} />
          </Field>
          <Field label="Complément (bâtiment, étage)" wide>
            <Text value={d.adresse.complement} disabled={locked} onChange={(complement) => update((y) => (y.adresse.complement = complement), 'complément adresse', complement)} />
          </Field>
          <Field label="Référence cadastrale" hint="Section et numéro, ex. BL 0142">
            <Text value={x.cadastre} disabled={locked} onChange={(cadastre) => set((y) => (y.cadastre = cadastre), 'cadastre', cadastre)} />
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
          <Field label="Année de construction" hint={g.periode ? `Période 3CL : ${label('periode_construction', g.periode)}` : undefined}>
            <Num value={g.annee} disabled={locked} onChange={(annee) => setG(annee && annee > 1000 ? { annee, periode: periodePourAnnee(annee) } : { annee })} />
          </Field>
          <Field label="Date du permis de construire" hint="Si connue : décide de l’amiante (avant le 1er juillet 1997)">
            <Text type="date" value={x.datePermis} disabled={locked} onChange={(datePermis) => set((y) => (y.datePermis = datePermis || undefined), 'date du permis', datePermis)} />
          </Field>
          {!g.periode && (
            <Field label="Période de construction">
              <Select value={g.periode} disabled={locked} options={PERIODES} onChange={(periode) => setG({ periode })} />
            </Field>
          )}
        </div>
        <Toggle checked={x.copropriete} disabled={locked} onChange={(v) => set((y) => (y.copropriete = v), 'copropriété', v)} label="Lot(s) de copropriété" />
        {x.copropriete && (
          <div className="sous-bloc">
            <h3 className="sous-titre">Lots</h3>
            {x.lots.map((l, i) => (
              <div className="ligne-masque" key={i}>
                <Field label="N° de lot">
                  <Text value={l.numero} disabled={locked} onChange={(numero) => set((y) => (y.lots[i].numero = numero), 'lot', numero)} />
                </Field>
                <Field label="Désignation">
                  <Text value={l.designation} disabled={locked} placeholder="Appartement T3, cave…" onChange={(designation) => set((y) => (y.lots[i].designation = designation), 'lot', designation)} />
                </Field>
                {!locked && (
                  <button type="button" className="btn ghost danger" onClick={() => set((y) => y.lots.splice(i, 1), 'suppression lot')}>
                    Retirer
                  </button>
                )}
              </div>
            ))}
            {!locked && (
              <button type="button" className="btn add" onClick={() => set((y) => y.lots.push({ numero: '', designation: '' }), 'ajout lot')}>
                + Lot
              </button>
            )}
          </div>
        )}
      </section>

      <section className="bloc">
        <h2>Visite et transaction</h2>
        <div className="grid">
          <Field label="Transaction" wide>
            <Choix
              value={x.transaction}
              disabled={locked}
              onChange={(t) => set((y) => (y.transaction = t), 'transaction', t)}
              options={[
                { value: 'VENTE', label: 'Vente' },
                { value: 'LOCATION', label: 'Location' }
              ]}
            />
          </Field>
          <Field label="Date de visite" hint={d.dateVisite >= '2027-01-01' ? 'Électricité : coefficient 1,7' : undefined}>
            <Text type="date" value={d.dateVisite} disabled={locked} onChange={(dateVisite) => update((y) => (y.dateVisite = dateVisite), 'date de visite', dateVisite)} />
          </Field>
          <Field label="Installation électrique : année" hint="Plus de 15 ans : diagnostic obligatoire">
            <Num value={x.anneeElec} disabled={locked} onChange={(v) => set((y) => (y.anneeElec = v), 'année installation électrique', v)} />
          </Field>
        </div>
        <Toggle checked={x.presenceGaz} disabled={locked} onChange={(v) => set((y) => (y.presenceGaz = v), 'présence gaz', v)} label="Installation intérieure de gaz" />
        {x.presenceGaz && (
          <div className="grid">
            <Field label="Installation gaz : année">
              <Num value={x.anneeGaz} disabled={locked} onChange={(v) => set((y) => (y.anneeGaz = v), 'année installation gaz', v)} />
            </Field>
          </div>
        )}
      </section>

      <section className="bloc">
        <h2>Diagnostics de la mission</h2>
        <p className="intro">Proposés selon la transaction et le bien. Le client, l’adresse et les pièces sont saisis une seule fois pour tous.</p>
        {manquants.length > 0 && !locked && (
          <div className="avert">
            <p>Obligatoire{manquants.length > 1 ? 's' : ''} et non coché{manquants.length > 1 ? 's' : ''} : {manquants.map((m) => MODULES.find((k) => k.id === m)!.court).join(', ')}.</p>
            <button className="btn" onClick={() => set((y) => (y.modules = MODULES.map((k) => k.id).filter((k) => y.modules.includes(k) || recommandes.includes(k))), 'modules recommandés')}>
              Ajouter les diagnostics obligatoires
            </button>
          </div>
        )}
        <ul className="obligations">
          {MODULES.map((m) => {
            const o = obl.find((k) => k.module === m.id)!;
            const on = x.modules.includes(m.id);
            return (
              <li key={m.id}>
                <label className={'travail' + (on ? ' on' : '')}>
                  <input type="checkbox" checked={on} disabled={locked} onChange={(e) => basculer(m.id, e.target.checked)} />
                  <span>
                    <b>{m.label}</b>
                    <small>{o.raison}</small>
                  </span>
                  <span className={'oblig o-' + o.statut}>{STATUT[o.statut]}</span>
                </label>
              </li>
            );
          })}
        </ul>
        <p className="note">Termites et mérule : selon l’arrêté préfectoral de la commune, non gérés dans l’app.</p>
      </section>
    </>
  );
}
