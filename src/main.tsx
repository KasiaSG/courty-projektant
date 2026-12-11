import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
import './ui/styles.css';
import zwykla from './arkusz/czcionki/DejaVuSansCondensed.ttf?inline';
import gruba from './arkusz/czcionki/DejaVuSansCondensed-Bold.ttf?inline';

// Ta sama czcionka w podglądzie arkusza co w PDF (ma polskie znaki).
const styl = document.createElement('style');
styl.textContent = `@font-face{font-family:DejaVu;src:url(${zwykla}) format('truetype');font-weight:normal}@font-face{font-family:DejaVu;src:url(${gruba}) format('truetype');font-weight:bold}`;
document.head.appendChild(styl);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
