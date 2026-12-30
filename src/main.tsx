import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';
import './styles/appearance.css';
import './styles/pages.css';
import './styles/learning.css';
import './styles/tools.css';
import './styles/responsive.css';
import './styles/ai.css';
import './styles/fortune.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
