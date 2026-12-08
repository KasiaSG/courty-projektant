// Wymiary w cm liczone z liczby płytek i boku płytki wybranego modelu.
import type { ModelPlytki } from '../catalog/katalog';
import type { Siatka } from './siatka';
import type { OperacjaObrysu } from '../model/projekt';

/** Długość n płytek w setnych częściach cm (liczby całkowite, bez błędów zaokrągleń). */
export function dlugoscSetne(n: number, m: ModelPlytki): number {
  return n * Math.round(m.bokPlytkiCm * 100);
}

export function formatCm(setne: number): string {
  return (setne / 100).toFixed(2).replace('.', ',');
}

/** Etykieta wymiaru jak na arkuszu: „1511,58 [59-szt.C2]”. */
export function etykietaWymiaru(n: number, m: ModelPlytki): string {
  return `${formatCm(dlugoscSetne(n, m))} [${n}-szt.${m.skrot}]`;
}

export interface WymiaryCalkowite {
  plytkiX: number;
  plytkiY: number;
  bezObrzezaCm: { x: number; y: number };
  zObrzezemCm: { x: number; y: number };
}

/** Wymiary całkowite obrysu (prostokąt opisany na wszystkich płytkach, z występami). */
export function wymiaryCalkowite(s: Siatka, m: ModelPlytki): WymiaryCalkowite {
  let x0 = s.w, x1 = -1, y0 = s.h, y1 = -1;
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++)
      if (s.komorki[y * s.w + x] >= 0) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x);
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
  const px = x1 - x0 + 1, py = y1 - y0 + 1;
  const ob = Math.round(m.obrzezeCm * 100) * 2;
  const bx = dlugoscSetne(px, m), by = dlugoscSetne(py, m);
  return {
    plytkiX: px,
    plytkiY: py,
    bezObrzezaCm: { x: bx / 100, y: by / 100 },
    zObrzezemCm: { x: (bx + ob) / 100, y: (by + ob) / 100 },
  };
}

export type ZaokraglenieTytulu = 'polMetra' | 'metr' | '10cm' | 'cm';

/** Wymiar do tytułu, np. „20x11”, „34.5x31”. Domyślnie zaokrąglenie do pół metra (ustalenie 8.12.2026). */
export function wymiarTytulu(cmX: number, cmY: number, tryb: ZaokraglenieTytulu = 'polMetra'): string {
  const krok = tryb === 'polMetra' ? 50 : tryb === 'metr' ? 100 : tryb === '10cm' ? 10 : 1;
  const f = (cm: number) => {
    const m = Math.round(cm / krok) * krok / 100;
    return String(Number(m.toFixed(2)));
  };
  return `${f(cmX)}x${f(cmY)}`;
}

/**
 * Wymiar do tytułu arkusza: sam główny prostokąt (bez występów), z obrzeżem,
 * zaokrąglony do pół metra. Główny prostokąt = pierwsza operacja „dodaj” w obrysie.
 */
export function tytulProjektu(obrys: OperacjaObrysu[], m: ModelPlytki, tryb: ZaokraglenieTytulu = 'polMetra'): string {
  const g = obrys.find((o) => o.tryb === 'dodaj');
  if (!g) return '';
  const ob = Math.round(m.obrzezeCm * 100) * 2;
  return wymiarTytulu((dlugoscSetne(g.w, m) + ob) / 100, (dlugoscSetne(g.h, m) + ob) / 100, tryb);
}
