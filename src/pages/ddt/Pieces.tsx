import { useState } from 'react';
import { PIECES } from '../../engine/catalog';
import type { Categorie, Forme, Piece } from '../../ddt/model';
import { surfaceBrute, surfaceForme } from '../../ddt/regles';
import { uid } from '../../model';
import { Choix, Field, Num, Select, Text, Toggle } from '../../ui/fields';
import { Liste } from '../../ui/liste';
import { Photos } from '../../ui/photos';
import { Trace } from '../../ui/signature';
import { fr, majDdt, type SectionProps } from './commun';

export const CATEGORIES: { value: Categorie; label: string }[] = [
  { value: 'piece', label: 'Pièce principale' },
  { value: 'service', label: 'Pièce de service' },
  { value: 'dependance', label: 'Dépendance close' },
  { value: 'exclue', label: 'Annexe exclue' }
];
const AIDE_CAT: Record<Categorie, string> = {
  piece: 'Séjour, chambre, bureau',
  service: 'Cuisine, salle d’eau, WC, entrée, dégagement',
  dependance: 'Cellier, remise, combles non aménagés, sous-sol, véranda : Carrez oui, Boutin non',
  exclue: 'Cave, garage, parking, balcon, terrasse, loggia ouverte : jamais comptés'
};

const categoriePour = (nom: string): Categorie =>
  /cave|garage|parking|balcon|terrasse|loggia/i.test(nom) ? 'exclue' : /cellier|remise|combles|sous-sol|véranda|grenier/i.test(nom) ? 'dependance' : /cuisine|salle|wc|entrée|dégagement|couloir|buanderie/i.test(nom) ? 'service' : 'piece';

export function nouvellePiece(nom: string, niveau: string): Piece {
  return { id: uid(), libelle: nom, photos: [], niveau, categorie: categoriePour(nom), eau: /salle de bain|salle d’eau|douche/i.test(nom), gaz: /cuisine/i.test(nom), formes: [{ id: uid(), type: 'rect', signe: 1 }] };
}

export function Pieces({ d, update, locked, focusId }: SectionProps) {
  const x = d.ddt;
  const set = majDdt(update);
  const [niv, setNiv] = useState('');
  const [croquis, setCroquis] = useState<string>();
  const suivante = PIECES.find((p) => !x.pieces.some((y) => y.libelle === p)) ?? `Pièce ${x.pieces.length + 1}`;

  return (
    <>
      <section className="bloc">
        <h2>Niveaux</h2>
        <div className="chips">
          {x.niveaux.map((n) => (
            <span className="chip on" key={n}>
              {n}
              {!locked && x.niveaux.length > 1 && !x.pieces.some((p) => p.niveau === n) && (
                <button type="button" className="chip-x" aria-label={`Retirer ${n}`} onClick={() => set((y) => (y.niveaux = y.niveaux.filter((k) => k !== n)), 'retrait niveau', n)}>
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
        {!locked && (
          <div className="ligne-masque">
            <Field label="Ajouter un niveau">
              <Text value={niv} placeholder="Sous-sol, Étage 1, Combles…" onChange={setNiv} />
            </Field>
            <button type="button" className="btn" disabled={!niv.trim() || x.niveaux.includes(niv.trim())} onClick={() => (set((y) => y.niveaux.push(niv.trim()), 'ajout niveau', niv), setNiv(''))}>
              Ajouter
            </button>
          </div>
        )}
      </section>

      <section className="bloc">
        <h2>Pièces</h2>
        <p className="intro">Une seule saisie pour tous les diagnostics : mesurage, électricité (pièces d’eau), gaz (pièces avec appareil), amiante et plomb.</p>
        <Liste<Piece>
          items={x.pieces}
          sansPiece
          disabled={locked}
          focusId={focusId}
          onChange={(pieces, champ) => set((y) => (y.pieces = pieces), champ)}
          nouveau={() => nouvellePiece(suivante, x.niveaux[0])}
          ajouter="Pièce"
          vide="Aucune pièce. Ajoutez-les au fil de la visite."
          resume={(p) => (
            <>
              {p.niveau} · {CATEGORIES.find((c) => c.value === p.categorie)?.label}
              {surfaceBrute(p) > 0 && ` · ${fr(surfaceBrute(p))} m²`}
              {p.eau && ' · eau'}
              {p.gaz && ' · gaz'}
            </>
          )}
          editeur={(p, maj) => (
            <>
              <div className="grid">
                <Field label="Niveau">
                  <Select value={p.niveau} disabled={locked} options={x.niveaux.map((n) => ({ value: n, label: n }))} onChange={(niveau) => maj({ niveau })} />
                </Field>
                {x.lots.length > 0 && (
                  <Field label="Lot">
                    <Select value={p.lot} disabled={locked} placeholder="Aucun" options={x.lots.map((l) => ({ value: l.numero, label: `Lot ${l.numero} ${l.designation}` }))} onChange={(lot) => maj({ lot })} />
                  </Field>
                )}
              </div>
              <Field label="Catégorie" wide hint={AIDE_CAT[p.categorie]}>
                <Choix value={p.categorie} disabled={locked} options={CATEGORIES} onChange={(categorie) => maj({ categorie })} />
              </Field>
              <Toggle checked={p.eau} disabled={locked} onChange={(eau) => maj({ eau })} label="Baignoire ou douche" />
              <Toggle checked={p.gaz} disabled={locked} onChange={(gaz) => maj({ gaz })} label="Appareil à gaz dans la pièce" />
              <h3 className="sous-titre">Surface au sol</h3>
              <Formes formes={p.formes} disabled={locked} onChange={(formes) => maj({ formes }, 'surface')} />
              <div className="grid">
                <Field label="Sol sous 1,80 m" hint="Partie mansardée, placard bas">
                  <Num value={p.sousHauteur} disabled={locked} unit="m²" calc onChange={(sousHauteur) => maj({ sousHauteur })} />
                </Field>
                <Field label="Autres déductions" hint="Cloisons, marches, trémie, gaines, embrasures">
                  <Num value={p.deductions} disabled={locked} unit="m²" calc onChange={(deductions) => maj({ deductions })} />
                </Field>
              </div>
              <Photos dossierId={d.id} ids={p.photos} disabled={locked} libelle={p.libelle} onChange={(photos) => maj({ photos })} />
            </>
          )}
        />
      </section>

      <section className="bloc">
        <h2>Croquis</h2>
        <p className="intro">Un croquis à main levée par niveau, repris dans les rapports (repérage des prélèvements, mesures et anomalies).</p>
        <div className="chips">
          {x.niveaux.map((n) => (
            <button type="button" key={n} className={'chip' + ((croquis ?? x.niveaux[0]) === n ? ' on' : '')} onClick={() => setCroquis(n)}>
              {n}
              {x.croquis[n] ? ' ✓' : ''}
            </button>
          ))}
        </div>
        {(() => {
          const n = croquis ?? x.niveaux[0];
          return <Trace key={n} valeur={x.croquis[n]} hauteur={360} disabled={locked} aide="Dessinez le plan du niveau au doigt ou au stylet" onChange={(png) => set((y) => (png ? (y.croquis[n] = png) : delete y.croquis[n]), 'croquis ' + n)} />;
        })()}
      </section>
    </>
  );
}

const TYPES: { value: Forme['type']; label: string }[] = [
  { value: 'rect', label: 'Rectangle' },
  { value: 'tri', label: 'Triangle' },
  { value: 'trap', label: 'Trapèze' }
];

/** Calculateur multi-formes : rectangles, triangles, trapèzes, et déductions. */
export function Formes({ formes, onChange, disabled }: { formes: Forme[]; onChange: (f: Forme[]) => void; disabled?: boolean }) {
  const maj = (i: number, p: Partial<Forme>) => onChange(formes.map((f, j) => (j === i ? { ...f, ...p } : f)));
  const total = formes.reduce((s, f) => s + surfaceForme(f), 0);
  return (
    <div className="formes">
      {formes.map((f, i) => (
        <div className={'forme' + (f.signe < 0 ? ' moins' : '')} key={f.id}>
          <Field label={f.signe < 0 ? 'Déduction' : 'Forme'}>
            <Select value={f.type} disabled={disabled} options={TYPES} onChange={(type) => maj(i, { type: type as Forme['type'] })} />
          </Field>
          <Field label={f.type === 'trap' ? 'Grande base' : f.type === 'tri' ? 'Base' : 'Longueur'}>
            <Num value={f.a} disabled={disabled} unit="m" onChange={(a) => maj(i, { a })} />
          </Field>
          <Field label={f.type === 'trap' ? 'Petite base' : f.type === 'tri' ? 'Hauteur' : 'Largeur'}>
            <Num value={f.b} disabled={disabled} unit="m" onChange={(b) => maj(i, { b })} />
          </Field>
          {f.type === 'trap' && (
            <Field label="Hauteur">
              <Num value={f.c} disabled={disabled} unit="m" onChange={(c) => maj(i, { c })} />
            </Field>
          )}
          <span className="forme-val">
            {f.signe < 0 ? '−' : ''}
            {fr(Math.abs(surfaceForme(f)))} m²
          </span>
          {!disabled && formes.length > 1 && (
            <button type="button" className="icon-btn" aria-label="Retirer la forme" onClick={() => onChange(formes.filter((_, j) => j !== i))}>
              ×
            </button>
          )}
        </div>
      ))}
      <div className="row-btns">
        {!disabled && (
          <>
            <button type="button" className="btn ghost" onClick={() => onChange([...formes, { id: uid(), type: 'rect', signe: 1 }])}>
              + Forme
            </button>
            <button type="button" className="btn ghost" onClick={() => onChange([...formes, { id: uid(), type: 'rect', signe: -1 }])}>
              − Déduction
            </button>
          </>
        )}
        <b className="forme-total">{fr(Math.max(0, total))} m²</b>
      </div>
    </div>
  );
}
