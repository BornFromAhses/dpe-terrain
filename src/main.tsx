import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/atkinson-hyperlegible/400.css';
import '@fontsource/atkinson-hyperlegible/700.css';
import './index.css';
import App from './App';
import { Verrou } from './ui/Verrou';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Verrou>
      <App />
    </Verrou>
  </StrictMode>
);
