import '@fontsource-variable/figtree';
import '@fontsource/brygada-1918/latin-500.css';
import '@fontsource/brygada-1918/latin-600.css';
import './styles/base.css';
import './styles/components.css';
import './styles/screens.css';
import './styles/body.css';
import './styles/features.css';
import './styles/drinks.css';
import './styles/pantry.css';
import './styles/garden.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Root } from './Root';
import { watchBars } from './services/barColor';
import { watchInstall } from './services/install';
import { watchSaveErrors } from './services/saveErrors';
import { watchStorage } from './services/storageRecovery';
import { startUpdates } from './services/updates';

watchInstall();
watchSaveErrors();
watchStorage();
startUpdates();

const root = document.getElementById('root');
if (!root) throw new Error('Startelement fehlt');
watchBars(root);
createRoot(root).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
