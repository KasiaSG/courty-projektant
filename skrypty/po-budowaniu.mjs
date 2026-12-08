// Biblioteki (ExcelJS) mają w kodzie dosłowny znak U+FFFD. Zamieniamy go na
// sekwencję � (występuje tylko w napisach JS), żeby plik dało się opublikować jako stronę.
import { readFileSync, writeFileSync } from 'node:fs';
const plik = 'dist/index.html';
const s = readFileSync(plik, 'utf8');
writeFileSync(plik, s.replaceAll('�', '\\ufffd'));
