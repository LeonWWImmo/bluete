import '@fontsource-variable/figtree';
import '@fontsource/brygada-1918/latin-500.css';
import '@fontsource/brygada-1918/latin-600.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import './styles/body.css';
import './styles/features.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { watchBars } from './services/barColor';
import { watchInstall } from './services/install';
import { watchFullStorage } from './services/fullStorage';
import { startUpdates } from './services/updates';
import { ErrorBoundary } from './ui/ErrorBoundary';

watchInstall();
watchFullStorage();
startUpdates();

const root = document.getElementById('root');
if (!root) throw new Error('Startelement fehlt');
watchBars(root);
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
