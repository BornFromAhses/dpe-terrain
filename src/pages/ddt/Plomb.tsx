import { useRef, useState } from 'react';
import { FACTEURS_PLOMB, REVETEMENTS, SUBSTRATS, UD_STANDARD, substratParDefaut } from '../../ddt/catalogues';
import type { EtatRevetement, Ud } from '../../ddt/model';
import { alertesPlomb, classePlomb } from '../../ddt/regles';
import { uid } from '../../model';
import { Choix, Field, Num, Select, Text, Toggle } from '../../ui/fields';
import { Liste } from '../../ui/liste';
import { Photos } from '../../ui/photos';
import { lireCsv, majDdt, nomsPieces, type SectionProps } from './commun';

const ETATS: { value: EtatRevetement; label: string }[] = [
  { value: 'non_degrade', label: 'Non dégradé' },
  { value: 'non_visible', label: 'Non visible' },
  { value: 'usage', label: 'État d’usage' },
  { value: 'degrade', label: 'Dégradé' }
];
const ud = (libelle: string, piece: string): Ud => ({ id: uid(), libelle, piece, photos: [], substrat: substratParDefaut(libelle), revetement: 'Peinture', etat: 'non_degrade' });

export function Plomb({ d, update, locked, focusId }: SectionProps) {
  const p = d.ddt.plomb;
  const set = majDdt(update);
  const pieces = nomsPieces(d);
  const [piece, setPiece] = useState(pieces[0]);
  const fichier = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const alertes = alertesPlomb(p);
  const compte = [0, 1, 2, 3].map((c) => p.uds.filter((u) => classePlomb(u) === c).length);
  const nonMesurees = p.uds.filter((u) => u.mesure === undefined).length;

  // Export de l'appareil XRF : « numéro de mesure ; concentration (mg/cm²) », dans l'ordre de mesure.
  const importer = async (f?: File) => {
    if (!f) return;
    const rows = lireCsv(await f.text())
      .map((r) => ({ num: r[0], val: parseFloat((r[1] ?? '').replace(',', '.')) }))
      .filter((r) => !isNaN(r.val));
    let n = 0;
    set((y) => {
      const libres = y.plomb.uds.filter((u) => u.mesure === undefined);
      for (const r of rows) {
        const u = y.plomb.uds.find((x) => x.numeroMesure && x.numeroMesure === r.num) ?? libres.shift();
        if (!u) break;
        u.numeroMesure = r.num;
        u.mesure = r.val;
        n++;
      }
    }, 'import mesures XRF', f.name);
    setMsg(`${n} mesure${n > 1 ? 's' : ''} importée${n > 1 ? 's' : ''}.`);
  };

  return (
    <>
      {alertes.length > 0 && (
        <div className="erreur-box" role="alert">
          <p>
            <b>Situation à signaler au préfet (ARS)</b> : {alertes.join(' ; ')}. Le formulaire de transmission est joint au rapport ; une copie doit être adressée au directeur général de l’ARS.
          </p>
        </div>
      )}
      <section className="bloc">
        <h2>Unités de diagnostic</h2>
        <div className="grid">
          <Field label="Appareil à fluorescence X" wide>
            <Text value={p.appareil} disabled={locked} placeholder="Modèle, n° de série, date de la source" onChange={(appareil) => set((y) => (y.plomb.appareil = appareil), 'appareil XRF')} />
          </Field>
        </div>
        {!locked && (
          <div className="ligne-masque">
            <Field label="Pièce">
              <Select value={piece} options={pieces.map((x) => ({ value: x, label: x }))} onChange={setPiece} />
            </Field>
            <button type="button" className="btn" onClick={() => set((y) => y.plomb.uds.push(...UD_STANDARD.map((l) => ud(l, piece))), 'UD standard ' + piece)}>
              + Unités standard de la pièce
            </button>
          </div>
        )}
        <Liste<Ud>
          items={p.uds}
          pieces={pieces}
          disabled={locked}
          focusId={focusId}
          onChange={(uds, champ) => set((y) => (y.plomb.uds = uds), champ)}
          nouveau={() => ud('Unité', piece)}
          ajouter="Unité de diagnostic"
          vide="Aucune unité. Ajoutez les unités standard d’une pièce en un geste."
          resume={(u) => {
            const c = classePlomb(u);
            return [`${u.substrat} + ${u.revetement}`, u.mesure !== undefined ? `${String(u.mesure).replace('.', ',')} mg/cm²` : 'non mesuré', c !== undefined ? `classe ${c}` : ''].filter(Boolean).join(' · ');
          }}
          alerte={(u) => (classePlomb(u) === 3 ? 'Classe 3' : undefined)}
          editeur={(u, maj) => (
            <>
              <div className="grid">
                <Field label="Substrat">
                  <Select value={u.substrat} disabled={locked} options={SUBSTRATS.map((x) => ({ value: x, label: x }))} onChange={(substrat) => maj({ substrat })} />
                </Field>
                <Field label="Revêtement">
                  <Select value={u.revetement} disabled={locked} options={REVETEMENTS.map((x) => ({ value: x, label: x }))} onChange={(revetement) => maj({ revetement })} />
                </Field>
                <Field label="N° de mesure">
                  <Text value={u.numeroMesure} disabled={locked} onChange={(numeroMesure) => maj({ numeroMesure })} />
                </Field>
                <Field label="Concentration" hint={u.mesure !== undefined ? `Classe ${classePlomb(u)}${u.mesure < 1 ? ' : sous le seuil de 1 mg/cm²' : ''}` : 'Seuil : 1 mg/cm²'}>
                  <Num value={u.mesure} disabled={locked} unit="mg/cm²" onChange={(mesure) => maj({ mesure })} />
                </Field>
              </div>
              <Field label="État de conservation" wide>
                <Choix value={u.etat} disabled={locked} options={ETATS} onChange={(etat) => maj({ etat })} />
              </Field>
              <Photos dossierId={d.id} ids={u.photos} disabled={locked} libelle={u.libelle} onChange={(photos) => maj({ photos })} />
            </>
          )}
        />
        <div className="actions-col">
          {!locked && (
            <button className="btn ghost" onClick={() => fichier.current?.click()}>
              Importer les mesures de l’appareil (CSV)
            </button>
          )}
          <input ref={fichier} type="file" accept=".csv,text/csv,.txt" hidden onChange={(e) => (importer(e.target.files?.[0]), (e.target.value = ''))} />
        </div>
        {msg && <p className="ok-mark">{msg}</p>}
      </section>

      <section className="bloc">
        <h2>Synthèse</h2>
        <dl className="chiffres">
          {compte.map((n, c) => (
            <div key={c}>
              <dt>Classe {c}</dt>
              <dd>{n}</dd>
            </div>
          ))}
          <div>
            <dt>Non mesurées</dt>
            <dd>{nonMesurees}</dd>
          </div>
        </dl>
      </section>

      <section className="bloc">
        <h2>Facteurs de dégradation du bâti</h2>
        {FACTEURS_PLOMB.map((f) => (
          <Toggle key={f.id} checked={p.facteurs.includes(f.id)} disabled={locked} label={f.libelle} onChange={(on) => set((y) => (y.plomb.facteurs = on ? [...y.plomb.facteurs, f.id] : y.plomb.facteurs.filter((x) => x !== f.id)), 'facteur ' + f.id, on)} />
        ))}
      </section>
    </>
  );
}
