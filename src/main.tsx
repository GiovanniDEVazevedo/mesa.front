import { createRoot } from 'react-dom/client';
import App from './page';
import './globals.css';
import './theme.css';
import './inventory.css';
import './operations.css';
import './stock-presets.css';
import './day-closing.css';
import './mobile.css';

if (window.location.pathname.replace(/\/$/, '') === '/assistente') {
  const manifest = document.createElement('link');
  manifest.rel = 'manifest'; manifest.href = '/assistente.webmanifest'; document.head.append(manifest);
  const theme = document.createElement('meta'); theme.name = 'theme-color'; theme.content = '#28251f'; document.head.append(theme);
  document.title = 'Assistente Mesa';
}
createRoot(document.getElementById('root')!).render(<App />);
