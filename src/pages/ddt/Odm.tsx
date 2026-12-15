import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { avecDefauts, db } from '../../db';
import { MODULES, numeroFacture, totalHt } from '../../ddt/regles';
import type { LigneFacture } from '../../ddt/model';
import { sha256 } from '../../lib/photo';
import { Choix, Field, Num, Text } from '../../ui/fields';
import { Trace } from '../../ui/signature';
import { dateFr, fr, majDdt, type SectionProps } from './commun';

const position = () =>
  new Promise<GeolocationCoordinates | undefined>((ok) => {
    if (!navigator.geolocation) return ok(undefined);
    navigator.geolocation.getCurrentPosition((p) => ok(p.coords), () => ok(undefined), { timeout: 5000, maximumAge: 600_000 });
  });

export function Odm({ d, update, locked, ouvrirFacture }: SectionProps & { ouvrirFacture: () => void }) {
  const ad = d.ddt.admin;
  const set = majDdt(update);
  const p = avecDefauts(useLiveQuery(() => db.profil.get('profil'), []));
  const [signataire, setSignataire] = useState(d.commanditaire.nom);
  const [signature, setSignature] = useState<string>();
  const [busy, setBusy] = useState(false);
  const signe = !!ad.odm;
  const facture = ad.facture;
  const tva = facture?.tva ?? p.tva ?? 20;
  const lignes = facture?.lignes ?? ad.devis;
  const ht = totalHt(lignes);
  const depuisTarifs = (): LigneFacture[] => MODULES.filter((m) => d.ddt.modules.includes(m.id)).map((m) => ({ libelle: m.label, ht: p.tarifs?.[m.id] ?? 0 }));

  const signer = async () => {
    setBusy(true);
    const contenu = JSON.stringify({ reference: d.reference, client: d.commanditaire, adresse: d.adresse.label, modules: d.ddt.modules, devis: ad.devis, signataire });
    const hash = await sha256(new Blob([contenu]));
    const c = await position();
    set((y) => (y.admin.odm = { signataire, signature: signature!, date: new Date().toISOString(), hash, lat: c?.latitude, lon: c?.longitude }), 'ODM signé', signataire);
    setBusy(false);
  };

  const emettre = async () => {
    setBusy(true);
    // Numéro pris et réservé dans la même transaction : séquentiel, sans doublon sur cet appareil.
    const numero = await db.transaction('rw', db.profil, async () => {
      const pr = avecDefauts(await db.profil.get('profil'));
      const an = new Date().getFullYear();
      const n = pr.compteurFacture?.annee === an ? pr.compteurFacture.n + 1 : 1;
      await db.profil.put({ ...pr, compteurFacture: { annee: an, n } });
      return numeroFacture(an, n);
    });
    set((y) => (y.admin.facture = { numero, date: new Date().toISOString().slice(0, 10), lignes: y.admin.devis, tva: p.tva ?? 20 }), 'facture émise', numero);
    setBusy(false);
  };

  return (
    <>
      <section className="bloc">
        <h2>Devis</h2>
        {!ad.devis.length && !facture && (
          <p className="vide">
            Aucune ligne.{' '}
            {!locked && (
              <button className="btn" onClick={() => set((y) => (y.admin.devis = depuisTarifs()), 'devis depuis les tarifs')}>
                Préparer le devis des diagnostics cochés
              </button>
            )}
          </p>
        )}
        {lignes.map((l, i) => (
          <div className="ligne-masque" key={i}>
            <Field label="Prestation">
              <Text value={l.libelle} disabled={locked || !!facture} onChange={(libelle) => set((y) => (y.admin.devis[i].libelle = libelle), 'devis')} />
            </Field>
            <Field label="Prix HT">
              <Num value={l.ht} disabled={locked || !!facture} unit="€" onChange={(v) => set((y) => (y.admin.devis[i].ht = v ?? 0), 'devis')} />
            </Field>
            {!locked && !facture && (
              <button type="button" className="icon-btn" aria-label="Retirer la ligne" onClick={() => set((y) => y.admin.devis.splice(i, 1), 'devis')}>
                ×
              </button>
            )}
          </div>
        ))}
        {!locked && !facture && ad.devis.length > 0 && (
          <div className="actions-col">
            <button className="btn ghost" onClick={() => set((y) => y.admin.devis.push({ libelle: '', ht: 0 }), 'devis')}>
              + Ligne
            </button>
            <button className="btn ghost" onClick={() => set((y) => (y.admin.devis = depuisTarifs()), 'devis depuis les tarifs')}>
              Recalculer depuis les tarifs
            </button>
          </div>
        )}
        {lignes.length > 0 && (
          <dl className="chiffres">
            <div>
              <dt>Total HT</dt>
              <dd>{fr(ht)} €</dd>
            </div>
            <div>
              <dt>TVA {String(tva).replace('.', ',')} %</dt>
              <dd>{fr((ht * tva) / 100)} €</dd>
            </div>
            <div>
              <dt>Total TTC</dt>
              <dd>{fr(ht * (1 + tva / 100))} €</dd>
            </div>
          </dl>
        )}
        {!Object.keys(p.tarifs ?? {}).length && <p className="note">Renseignez vos tarifs par diagnostic dans Réglages pour préparer le devis en un geste.</p>}
      </section>

      <section className="bloc">
        <h2>Ordre de mission</h2>
        <p className="intro">
          Diagnostics commandés : {MODULES.filter((m) => d.ddt.modules.includes(m.id)).map((m) => m.court).join(', ') || 'aucun'}. Le client signe sur l’appareil, même sans réseau.
        </p>
        {signe ? (
          <div className="signe">
            <img src={ad.odm!.signature} alt={`Signature de ${ad.odm!.signataire}`} />
            <p>
              Signé par <b>{ad.odm!.signataire}</b> le {new Date(ad.odm!.date).toLocaleString('fr-FR')}
              {ad.odm!.lat !== undefined && ` · position ${ad.odm!.lat.toFixed(4)}, ${ad.odm!.lon!.toFixed(4)}`}
              <br />
              <small className="muted">Empreinte SHA-256 : {ad.odm!.hash.slice(0, 16)}…</small>
            </p>
          </div>
        ) : (
          <>
            <Field label="Nom du signataire" wide>
              <Text value={signataire} disabled={locked} onChange={setSignataire} />
            </Field>
            <Trace valeur={signature} disabled={locked} onChange={setSignature} aide="Le client signe ici" />
            <button className="btn primary" disabled={locked || busy || !signature || !signataire} onClick={signer}>
              Valider l’ordre de mission signé
            </button>
          </>
        )}
      </section>

      <section className="bloc">
        <h2>Facture</h2>
        {facture ? (
          <>
            <p>
              Facture <b>{facture.numero}</b> du {dateFr(facture.date)} : {fr(ht * (1 + tva / 100))} € TTC. Numéro définitif, la facture ne peut plus être modifiée.
            </p>
            <Field label="Règlement" wide>
              <Choix
                value={ad.paiement}
                onChange={(paiement) => update((y) => (y.ddt.admin.paiement = paiement), 'paiement', paiement)}
                options={[
                  { value: 'attente', label: 'En attente' },
                  { value: 'paye', label: 'Payée' },
                  { value: 'relance', label: 'Relancée' }
                ]}
              />
            </Field>
            <button className="btn" onClick={ouvrirFacture}>
              Imprimer la facture
            </button>
          </>
        ) : (
          <>
            <p className="intro">La facture reprend le devis et reçoit le numéro suivant de la séquence FAC-année-numéro.</p>
            <button className="btn primary" disabled={locked || busy || !ad.devis.length || !p.cabinet} onClick={emettre}>
              Transformer le devis en facture
            </button>
            {!p.cabinet && <p className="note">Renseignez le nom du cabinet dans Réglages avant d’émettre une facture.</p>}
          </>
        )}
      </section>
    </>
  );
}
