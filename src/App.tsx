import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { db, demanderPersistance } from './db';
import type { SectionId } from './lib/controle';
import { Accueil } from './pages/Accueil';
import { DossierPage } from './pages/DossierPage';
import { Reglages } from './pages/Reglages';
import { useEnLigne } from './store';

function useHash() {
  const [h, setH] = useState(location.hash || '#/');
  useEffect(() => {
    const on = () => setH(location.hash || '#/');
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return h;
}
const ECHELLE = ['#009c6d', '#52b153', '#a5cc74', '#f4e70f', '#f0b40f', '#eb8235', '#d7221f'];
const PEF_ELEC = new Date() >= new Date('2027-01-01') ? '1,7' : '1,9';
const nav = (h: string) => {
  location.hash = h;
};

export default function App() {
  const hash = useHash();
  const enLigne = useEnLigne();
  const nbLocaux = useLiveQuery(() => db.dossiers.count(), []);
  const {
    needRefresh: [maj],
    offlineReady: [pret],
    updateServiceWorker
  } = useRegisterSW();
  const [vuPret, setVuPret] = useState(false);
  const [refs, setRefs] = useState(false);

  useEffect(() => {
    demanderPersistance();
  }, []);
  useEffect(() => {
    if (!pret) return;
    const t = setTimeout(() => setVuPret(true), 5000);
    return () => clearTimeout(t);
  }, [pret]);

  const [, route, id, section, focus] = hash.split('/');
  const dossier = route === 'd' && id;

  return (
    <div className="app">
      {!dossier && (
        <header className="entete">
          <div className="entete-haut">
            <a href="#/" className="marque">
              <span className="logo" aria-hidden>
                {[0, 2, 3, 5, 6].map((i) => ECHELLE[i]).map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
              </span>
              DPE terrain
            </a>
            <span className={'etat' + (enLigne ? '' : ' off')} role="status">
              {enLigne ? 'En ligne' : 'Hors ligne'}
              {!enLigne && <span className="etat-detail"> · {nbLocaux ?? 0} dossier{(nbLocaux ?? 0) > 1 ? 's' : ''} sur l’appareil</span>}
            </span>
            <nav>
              <a href="#/" className={route === '' || !route ? 'on' : ''}>
                Dossiers
              </a>
              <a href="#/reglages" className={route === 'reglages' ? 'on' : ''}>
                Réglages
              </a>
            </nav>
          </div>
          <div className="refs">
            <span className="puce">Méthode 3CL-DPE 2021</span>
            <span className="puce long">Arrêté du 31 mars 2021 modifié</span>
            <span className="puce">Électricité {PEF_ELEC}</span>
            <button className="refs-info" aria-expanded={refs} aria-controls="refs-detail" aria-label="Cadre réglementaire" onClick={() => setRefs(!refs)}>
              i
            </button>
          </div>
          {refs && (
            <ul className="refs-detail" id="refs-detail">
              <li>Méthode de calcul 3CL-DPE 2021 : arrêté du 31 mars 2021 modifié (méthodes et procédures)</li>
              <li>Contenu et diffusion du DPE : arrêtés du 31 mars 2021 modifiés</li>
              <li>Coefficient de conversion de l’électricité : 1,9 ; 1,7 appliqué dans l’app aux visites à partir du 1er janvier 2027</li>
              <li>Code de la construction et de l’habitation : articles L126-26 à L126-33 et R126-15 à R126-29</li>
              <li>Certification du diagnostiqueur : arrêté du 20 juillet 2023 modifié</li>
            </ul>
          )}
          <div className="lisere" aria-hidden>
            {ECHELLE.map((c) => (
              <i key={c} style={{ background: c }} />
            ))}
          </div>
        </header>
      )}
      <div className={'reseau ' + (enLigne ? 'en-ligne' : 'hors-ligne')} role="status">
        {enLigne ? 'En ligne · données enregistrées sur l’appareil' : `Hors ligne · ${nbLocaux ?? 0} dossier${(nbLocaux ?? 0) > 1 ? 's' : ''} enregistré${(nbLocaux ?? 0) > 1 ? 's' : ''} sur l’appareil`}
      </div>
      {maj && (
        <div className="maj" role="alert">
          Nouvelle version disponible.
          <button className="btn" onClick={() => updateServiceWorker(true)}>
            Redémarrer pour appliquer
          </button>
        </div>
      )}
      {pret && !vuPret && (
        <div className="maj ok" role="status">
          L’app est prête à fonctionner sans réseau.
          <button className="btn ghost" onClick={() => setVuPret(true)}>
            OK
          </button>
        </div>
      )}
      {dossier ? (
        <DossierPage key={id} id={id} section={(section as SectionId) || 'general'} focus={focus} nav={nav} enLigne={enLigne} />
      ) : route === 'reglages' ? (
        <Reglages />
      ) : (
        <Accueil nav={nav} />
      )}
    </div>
  );
}
