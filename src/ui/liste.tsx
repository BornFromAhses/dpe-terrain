import { useState, type ReactNode } from 'react';
import { PIECES } from '../engine/catalog';
import type { Element } from '../model';
import { uid } from '../model';

/**
 * Liste d'éléments relevés (murs, fenêtres…) : une carte par élément, ouverte pour l'éditer.
 * Filtre par pièce, duplication en un geste, badge « valeur par défaut ».
 */
export function Liste<T extends Element>({
  items,
  onChange,
  nouveau,
  resume,
  editeur,
  alerte,
  ajouter,
  vide,
  disabled,
  focusId,
  pieces: choixPieces = PIECES,
  sansPiece
}: {
  items: T[];
  onChange: (items: T[], champ: string) => void;
  nouveau: () => T;
  resume: (x: T) => ReactNode;
  editeur: (x: T, set: (patch: Partial<T>, champ?: string) => void) => ReactNode;
  alerte?: (x: T) => string | undefined;
  ajouter: string;
  vide: string;
  disabled?: boolean;
  focusId?: string;
  /** Pièces proposées (celles du dossier si elles existent) */
  pieces?: string[];
  /** L'élément est lui-même une pièce : pas de champ « Pièce » */
  sansPiece?: boolean;
}) {
  const [ouvert, setOuvert] = useState<string | undefined>(focusId);
  const [piece, setPiece] = useState<string>('');
  const pieces = [...new Set(items.map((x) => x.piece).filter(Boolean))] as string[];
  const visibles = piece ? items.filter((x) => x.piece === piece) : items;

  const set = (id: string) => (patch: Partial<T>, champ?: string) =>
    onChange(
      items.map((x) => (x.id === id ? { ...x, ...patch } : x)),
      `${champ ?? Object.keys(patch)[0]} (${items.find((x) => x.id === id)?.libelle})`
    );

  return (
    <div className="liste">
      {pieces.length > 1 && (
        <div className="chips" role="tablist" aria-label="Filtrer par pièce">
          <button type="button" className={'chip' + (!piece ? ' on' : '')} onClick={() => setPiece('')}>
            Toutes
          </button>
          {pieces.map((p) => (
            <button type="button" key={p} className={'chip' + (piece === p ? ' on' : '')} onClick={() => setPiece(p)}>
              {p}
            </button>
          ))}
        </div>
      )}
      {!items.length && <p className="vide">{vide}</p>}
      {visibles.map((x) => {
        const a = alerte?.(x);
        const open = ouvert === x.id;
        return (
          <article key={x.id} className={'carte' + (open ? ' open' : '')} id={`el-${x.id}`}>
            <button type="button" className="carte-tete" onClick={() => setOuvert(open ? undefined : x.id)} aria-expanded={open}>
              <span className="carte-titre">
                <b>{x.libelle || 'Sans nom'}</b>
                {x.piece && !sansPiece && <span className="tag">{x.piece}</span>}
                {x.photos.length > 0 && <span className="tag">{x.photos.length} photo{x.photos.length > 1 ? 's' : ''}</span>}
              </span>
              <span className="carte-resume">{resume(x)}</span>
              {a && <span className="badge-defaut">{a}</span>}
            </button>
            {open && (
              <div className="carte-corps">
                <div className="grid">
                  <label className="field">
                    <span className="field-label">Nom</span>
                    <input className="input" value={x.libelle} disabled={disabled} onChange={(e) => set(x.id)({ libelle: e.target.value } as Partial<T>)} />
                  </label>
                  {!sansPiece && <label className="field">
                    <span className="field-label">Pièce</span>
                    <input className="input" list="pieces" value={x.piece ?? ''} placeholder="Facultatif" disabled={disabled} onChange={(e) => set(x.id)({ piece: e.target.value } as Partial<T>)} />
                  </label>}
                </div>
                {editeur(x, set(x.id))}
                <label className="field">
                  <span className="field-label">Notes</span>
                  <textarea className="input" rows={3} value={x.note ?? ''} placeholder="Observations, justificatifs, réserves…" disabled={disabled} onChange={(e) => set(x.id)({ note: e.target.value } as Partial<T>)} />
                </label>
                {!disabled && (
                  <div className="carte-actions">
                    <button
                      type="button"
                      className="btn ghost"
                      onClick={() => {
                        const copie = { ...structuredClone(x), id: uid(), libelle: `${x.libelle} (copie)`, photos: [] };
                        const i = items.findIndex((y) => y.id === x.id);
                        onChange([...items.slice(0, i + 1), copie, ...items.slice(i + 1)], `ajout ${copie.libelle}`);
                        setOuvert(copie.id);
                      }}
                    >
                      Dupliquer
                    </button>
                    <button
                      type="button"
                      className="btn ghost danger"
                      onClick={() => {
                        if (confirmer(`Supprimer « ${x.libelle} » ?`)) onChange(items.filter((y) => y.id !== x.id), `suppression ${x.libelle}`);
                      }}
                    >
                      Supprimer
                    </button>
                    <button type="button" className="btn" onClick={() => setOuvert(undefined)}>
                      Fermer
                    </button>
                  </div>
                )}
              </div>
            )}
          </article>
        );
      })}
      {!disabled && (
        <button
          type="button"
          className="btn add"
          onClick={() => {
            const n = nouveau();
            onChange([...items, n], `ajout ${n.libelle}`);
            setOuvert(n.id);
            setTimeout(() => document.getElementById(`el-${n.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
          }}
        >
          + {ajouter}
        </button>
      )}
      <datalist id="pieces">
        {choixPieces.map((p) => (
          <option key={p} value={p} />
        ))}
      </datalist>
    </div>
  );
}

// Confirmation native : simple et accessible sur tablette.
export const confirmer = (msg: string) => window.confirm(msg);
