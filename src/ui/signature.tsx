import { useEffect, useRef, useState } from 'react';

/** Zone de tracé au doigt ou au stylet (signature, croquis). Renvoie une image PNG (data URL). */
export function Trace({ valeur, onChange, hauteur = 180, disabled, aide = 'Signez dans le cadre' }: { valeur?: string; onChange: (png: string | undefined) => void; hauteur?: number; disabled?: boolean; aide?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const actif = useRef(false);
  const [vide, setVide] = useState(!valeur);

  useEffect(() => {
    const c = ref.current!;
    const r = c.getBoundingClientRect();
    const k = window.devicePixelRatio || 1;
    c.width = r.width * k;
    c.height = hauteur * k;
    const ctx = c.getContext('2d')!;
    ctx.scale(k, k);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#142826';
    if (valeur) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, r.width, hauteur);
      img.src = valeur;
    }
    // Dessin initial uniquement : la valeur suit ensuite le tracé.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hauteur]);

  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  return (
    <div className="trace">
      <canvas
        ref={ref}
        style={{ height: hauteur }}
        aria-label={aide}
        onPointerDown={(e) => {
          if (disabled) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          actif.current = true;
          const ctx = ref.current!.getContext('2d')!;
          ctx.beginPath();
          ctx.moveTo(...pos(e));
        }}
        onPointerMove={(e) => {
          if (!actif.current) return;
          const ctx = ref.current!.getContext('2d')!;
          ctx.lineTo(...pos(e));
          ctx.stroke();
        }}
        onPointerUp={() => {
          if (!actif.current) return;
          actif.current = false;
          setVide(false);
          onChange(ref.current!.toDataURL('image/png'));
        }}
      />
      {vide && <span className="trace-aide">{aide}</span>}
      {!disabled && !vide && (
        <button
          type="button"
          className="btn ghost trace-effacer"
          onClick={() => {
            const c = ref.current!;
            c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
            setVide(true);
            onChange(undefined);
          }}
        >
          Effacer
        </button>
      )}
    </div>
  );
}
