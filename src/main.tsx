import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import type { InitialRouteData } from '@shared/seo';
import App from './App';
import './index.css';

declare global {
  interface Window {
    __INITIAL_DATA__?: InitialRouteData;
  }
}

const rootEl = document.getElementById('root')!;
const initialData = window.__INITIAL_DATA__;
const hasServerHtml =
  rootEl.hasChildNodes() &&
  rootEl.innerHTML.trim() !== '' &&
  rootEl.innerHTML.trim() !== '<!--app-html-->';

if (hasServerHtml) {
  hydrateRoot(
    rootEl,
    <StrictMode>
      <App initialData={initialData} />
    </StrictMode>,
  );
} else {
  createRoot(rootEl).render(
    <StrictMode>
      <App initialData={initialData} />
    </StrictMode>,
  );
}
