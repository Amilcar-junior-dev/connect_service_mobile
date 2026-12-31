import { StrictMode } from 'react';

import { createRoot } from 'react-dom/client';

import '@fontsource-variable/hanken-grotesk/index.css';

import { App } from './App.view';
import './styles/page.css';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
