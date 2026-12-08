// Przeliczenie boiska z układu lokalnego (cm) na układ rysunku (płytki).
import type { Boisko } from '../model/projekt';
import { punktyLuku, szablon, type Pkt, type Sprzet } from './szablony';

export interface Lamana {
  punkty: Pkt[]; // w płytkach
  zamknieta?: boolean;
  przerywana?: boolean;
}

export interface BoiskoNaRysunku {
  linie: Lamana[];
  sprzet: { typ: Sprzet['typ']; punkty: Pkt[] }[]; // wielokąty / odcinki w płytkach
  granica: Pkt[]; // 4 narożniki w płytkach
}

export function transformacja(b: Boisko, bokCm: number) {
  const cx = b.x2 / 2, cy = b.y2 / 2;
  const kat = (b.obrot * Math.PI) / 180;
  const cos = Math.round(Math.cos(kat)), sin = Math.round(Math.sin(kat));
  return ([x, y]: Pkt): Pkt => [cx + (x * cos - y * sin) / bokCm, cy + (x * sin + y * cos) / bokCm];
}

export function boiskoNaRysunku(b: Boisko, bokCm: number): BoiskoNaRysunku {
  const t = szablon(b.sport, bokCm, b.dlugosc, b.szerokosc);
  const T = transformacja(b, bokCm);
  const linie: Lamana[] = t.linie.map((l) => {
    if (l.typ === 'odcinek') return { punkty: [T(l.a), T(l.b)], przerywana: l.przerywana };
    if (l.typ === 'okrag') return { punkty: punktyLuku(l.c, l.r, 0, 360).map(T), zamknieta: true };
    return { punkty: punktyLuku(l.c, l.r, l.od, l.do).map(T), przerywana: l.przerywana };
  });
  const prost = (x1: number, y1: number, x2: number, y2: number): Pkt[] => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];
  const sprzet = t.sprzet.map((s) => {
    switch (s.typ) {
      case 'tablica': case 'siatka': return { typ: s.typ, punkty: [T(s.a), T(s.b)] };
      case 'obrecz': return { typ: s.typ, punkty: punktyLuku(s.c, s.r, 0, 360).map(T) };
      case 'slupek': return { typ: s.typ, punkty: prost(s.c[0] - s.bok / 2, s.c[1] - s.bok / 2, s.c[0] + s.bok / 2, s.c[1] + s.bok / 2).map(T) };
      case 'bramka': return { typ: s.typ, punkty: prost(s.x1, s.y1, s.x2, s.y2).map(T) };
    }
  });
  const g = t.granica;
  return { linie, sprzet, granica: prost(g.x1, g.y1, g.x2, g.y2).map(T) };
}
