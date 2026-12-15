import type { ReactNode } from 'react';
import { PIECES } from '../../engine/catalog';
import type { Ddt } from '../../ddt/model';
import type { Dossier } from '../../model';
import type { SectionProps } from '../Sections';

export type { SectionProps };

/** Noms des pièces du dossier, sinon la liste type : partagés par tous les diagnostics. */
export const nomsPieces = (d: Dossier) => (d.ddt.pieces.length ? d.ddt.pieces.map((p) => p.libelle) : PIECES);

/** Modifie la partie DDT du dossier (piste d'audit comprise). */
export const majDdt = (update: SectionProps['update']) => (fn: (x: Ddt) => void, champ: string, valeur?: unknown) => update((d) => fn(d.ddt), champ, valeur);

export const fr = (n: number, dec = 2) => n.toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
export const dateFr = (s?: string) => (s ? new Date(s).toLocaleDateString('fr-FR') : '');

/** Ligne de contrôle : libellé + choix d'état en boutons, détails dessous quand il y a lieu. */
export function PointLigne<T extends string>({
  code,
  libelle,
  valeur,
  options,
  onChange,
  disabled,
  ton,
  children
}: {
  code: string;
  libelle: string;
  valeur?: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
  ton?: 'rouge' | 'ambre' | 'vert';
  children?: ReactNode;
}) {
  return (
    <div className={'point' + (ton ? ' ' + ton : '')}>
      <div className="point-tete">
        <span className="point-code">{code}</span>
        <span className="point-libelle">{libelle}</span>
      </div>
      <div className="point-etats" role="radiogroup" aria-label={libelle}>
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={valeur === o.value} className={'etat-btn' + (valeur === o.value ? ' on e-' + o.value : '')} disabled={disabled} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
      {children && <div className="point-detail">{children}</div>}
    </div>
  );
}

/** Lecture CSV simple (séparateur ; ou ,), pour les fichiers de laboratoire et d'appareil XRF. */
export function lireCsv(txt: string): string[][] {
  const lignes = txt.split(/\r?\n/).filter((l) => l.trim());
  const sep = (lignes[0]?.match(/;/g)?.length ?? 0) >= (lignes[0]?.match(/,/g)?.length ?? 0) ? ';' : ',';
  return lignes.map((l) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, '')));
}
export const versCsv = (rows: (string | number | undefined)[][]) => '﻿' + rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
