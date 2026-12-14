import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { Option } from '../engine/catalog';
import type { Source } from '../model';

export function Field({ label, hint, children, wide }: { label: string; hint?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <div className={'field' + (wide ? ' wide' : '')}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

export function Text({ value, onChange, placeholder, type = 'text', disabled }: { value: string | undefined; onChange: (v: string) => void; placeholder?: string; type?: string; disabled?: boolean }) {
  return <input className="input" type={type} value={value ?? ''} placeholder={placeholder} disabled={disabled} onChange={(e) => onChange(e.target.value)} />;
}

const parse = (s: string) => {
  const v = parseFloat(s.replace(',', '.'));
  return isNaN(v) ? undefined : v;
};
const fmt = (v: number | undefined) => (v === undefined || isNaN(v) ? '' : String(+v.toFixed(3)).replace('.', ','));

/** Nombre décimal (virgule acceptée) avec calculatrice longueur × hauteur × quantité. */
export function Num({
  value,
  onChange,
  unit,
  calc,
  disabled,
  min = 0
}: {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  unit?: string;
  calc?: boolean;
  disabled?: boolean;
  min?: number;
}) {
  const [txt, setTxt] = useState(fmt(value));
  const [open, setOpen] = useState(false);
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setTxt(fmt(value));
  }, [value]);
  return (
    <div className="num">
      <input
        className="input"
        inputMode="decimal"
        value={txt}
        disabled={disabled}
        onFocus={(e) => {
          focused.current = true;
          e.target.select();
        }}
        onBlur={() => {
          focused.current = false;
          setTxt(fmt(value));
        }}
        onChange={(e) => {
          setTxt(e.target.value);
          const v = parse(e.target.value);
          onChange(v === undefined ? undefined : Math.max(min, v));
        }}
      />
      {unit && <span className="unit">{unit}</span>}
      {calc && !disabled && (
        <button type="button" className="icon-btn" aria-label="Calculer la surface" onClick={() => setOpen(true)}>
          ×
        </button>
      )}
      {open && <Calculette onClose={() => setOpen(false)} onValide={(v) => (onChange(v), setTxt(fmt(v)), setOpen(false))} />}
    </div>
  );
}

function Calculette({ onClose, onValide }: { onClose: () => void; onValide: (v: number) => void }) {
  const [l, setL] = useState<number>();
  const [h, setH] = useState<number>();
  const [q, setQ] = useState<number>(1);
  const [lignes, setLignes] = useState<number[]>([]);
  const courant = (l ?? 0) * (h ?? 0) * (q || 1);
  const total = lignes.reduce((s, x) => s + x, 0) + courant;
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet calc" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Calcul de surface">
        <h3>Calcul de surface</h3>
        <div className="calc-row">
          <Field label="Longueur">
            <Num value={l} onChange={setL} unit="m" />
          </Field>
          <span className="calc-x">×</span>
          <Field label="Hauteur">
            <Num value={h} onChange={setH} unit="m" />
          </Field>
          <span className="calc-x">×</span>
          <Field label="Quantité">
            <Num value={q} onChange={(v) => setQ(v ?? 1)} />
          </Field>
        </div>
        {lignes.length > 0 && <p className="muted">{lignes.map((x) => x.toFixed(2).replace('.', ',')).join(' + ')} + …</p>}
        <div className="calc-total">
          {total.toFixed(2).replace('.', ',')} m²
        </div>
        <div className="row-btns">
          <button
            type="button"
            className="btn ghost"
            disabled={!courant}
            onClick={() => {
              setLignes([...lignes, courant]);
              setL(undefined);
              setH(undefined);
              setQ(1);
            }}
          >
            Ajouter une ligne
          </button>
          <button type="button" className="btn primary" disabled={!total} onClick={() => onValide(+total.toFixed(2))}>
            Utiliser {total.toFixed(2).replace('.', ',')} m²
          </button>
        </div>
      </div>
    </div>
  );
}

export function Select({ value, onChange, options, placeholder = 'Choisir…', disabled }: { value: string | undefined; onChange: (v: string) => void; options: Option[]; placeholder?: string; disabled?: boolean }) {
  return (
    <select className="input select" value={value ?? ''} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      {!value && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** Boutons à choix unique, pour les listes courtes (cibles tactiles ≥ 48 px). */
export function Choix<T extends string>({ value, onChange, options, disabled }: { value: T | undefined; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; disabled?: boolean }) {
  const name = useId();
  return (
    <div className="choix" role="radiogroup">
      {options.map((o) => (
        <label key={o.value} className={'choix-item' + (value === o.value ? ' on' : '')}>
          <input type="radio" name={name} checked={value === o.value} disabled={disabled} onChange={() => onChange(o.value)} />
          {o.label}
        </label>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle-track" aria-hidden />
      <span>{label}</span>
    </label>
  );
}

export const SOURCES: { value: Source; label: string }[] = [
  { value: 'mesure', label: 'Mesuré / observé' },
  { value: 'justificatif', label: 'Justificatif' },
  { value: 'defaut', label: 'Par défaut' }
];
