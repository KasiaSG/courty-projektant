// Wzorcowe projekty do szybkiego wczytania i do testów.
import type { Projekt } from './model/projekt';

const SZAFIR = 'M-20-270-012', SZARY = 'M-20-270-010', NIEB = 'M-20-270-005';

/** Wzór główny: 135×121 + występ dolny 93×5 (po 21 płytek z boków) + występ prawy 5×10 (4 płytki od góry). */
export const wzorWarszawa: Projekt = {
  modelId: 'C2',
  kolorTla: SZAFIR,
  obrys: [
    { tryb: 'dodaj', x: 0, y: 0, w: 135, h: 121 },
    { tryb: 'dodaj', x: 21, y: 121, w: 93, h: 5 },
    { tryb: 'dodaj', x: 135, y: 4, w: 5, h: 10 },
  ],
  strefy: [
    { x: 4, y: 6, w: 59, h: 109, indeks: SZARY, opis: 'pole gry 1' },
    { x: 72, y: 6, w: 59, h: 109, indeks: SZARY, opis: 'pole gry 2' },
    { x: 24, y: 6, w: 19, h: 22, indeks: NIEB, opis: 'pole trzech sekund' },
    { x: 24, y: 93, w: 19, h: 22, indeks: NIEB, opis: 'pole trzech sekund' },
    { x: 92, y: 6, w: 19, h: 22, indeks: NIEB, opis: 'pole trzech sekund' },
    { x: 92, y: 93, w: 19, h: 22, indeks: NIEB, opis: 'pole trzech sekund' },
  ],
  arkusz: { miejscowosc: 'Warszawa', wersja: 5, podtytul: 'RZUT POGLĄDOWY' },
};

export const nowyProjekt = (): Projekt => ({
  modelId: 'C2',
  kolorTla: 'M-20-270-010',
  obrys: [{ tryb: 'dodaj', x: 0, y: 0, w: 77, h: 42 }],
  strefy: [],
});
