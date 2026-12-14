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
        <header className="barre">
          <a href="#/" className="marque">
            <span className="logo" aria-hidden>
              <i style={{ background: '#009c6d' }} />
              <i style={{ background: '#a5cc74' }} />
              <i style={{ background: '#f4e70f' }} />
              <i style={{ background: '#eb8235' }} />
              <i style={{ background: '#d7221f' }} />
            </span>
            DPE terrain
          </a>
          <nav>
            <a href="#/" className={route === '' || !route ? 'on' : ''}>
              Dossiers
            </a>
            <a href="#/reglages" className={route === 'reglages' ? 'on' : ''}>
              Réglages
            </a>
          </nav>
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
