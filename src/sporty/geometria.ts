// Przeliczenie boiska z układu lokalnego (cm) na układ rysunku (płytki).
import type { Boisko } from '../model/projekt';
import type { Siatka } from '../calc/siatka';
import { punktyLuku, szablon, type Linia, type Pkt, type Sprzet, type Szablon } from './szablony';

export interface Lamana {
  punkty: Pkt[]; // w płytkach
  zamknieta?: boolean;
  przerywana?: boolean;
  wypelniona?: boolean;
  koncowaKosza?: boolean;
}

export interface BoiskoNaRysunku {
  linie: Lamana[];
  sprzet: { typ: Sprzet['typ']; punkty: Pkt[] }[]; // wielokąty / odcinki w płytkach
  granica: Pkt[]; // 4 narożniki w płytkach
  ostrzezenia: string[];
  /** Wymiary kontrolne linii w płytkach (p – mierzone punkty, q – końce linii wymiarowej). */
  wymiary: ({ typ: 'odl'; p1: Pkt; p2: Pkt; q1: Pkt; q2: Pkt; opis: string } | { typ: 'promien'; c: Pkt; e: Pkt; opis: string })[];
}

export function transformacja(b: Boisko, bokCm: number) {
  const cx = b.x2 / 2, cy = b.y2 / 2;
  const kat = (b.obrot * Math.PI) / 180;
  const cos = Math.round(Math.cos(kat)), sin = Math.round(Math.sin(kat));
  return ([x, y]: Pkt): Pkt => [cx + (x * cos - y * sin) / bokCm, cy + (x * sin + y * cos) / bokCm];
}

/** Jak daleko (w płytkach) linia może się przesunąć na granicę dwóch kolorów płytek. */
export const TOLERANCJA_GRANICY_KOLOROW = 0.5;

const eq = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/**
 * Linie, które wypadają przy granicy dwóch kolorów płytek, przesuwamy dokładnie na tę granicę
 * (ustalenie 8.12.2026). Działa w układzie lokalnym boiska: każdą wartość współrzędnej, na której
 * leży linia prosta, zamieniamy razem z końcami innych linii i środkami łuków o tej samej wartości,
 * żeby linie nadal się łączyły.
 */
export function dopasujDoKolorow(t: Szablon, b: Boisko, bokCm: number, s: Siatka): Szablon {
  const T = transformacja(b, bokCm);
  const kolor = (x: number, y: number) => {
    const i = x - s.x0, j = y - s.y0;
    return i < 0 || j < 0 || i >= s.w || j >= s.h ? -1 : s.komorki[j * s.w + i];
  };
  const odcinki = t.linie.filter((l): l is Extract<Linia, { typ: 'odcinek' }> => l.typ === 'odcinek');
  const zamiany: [Map<number, number>, Map<number, number>] = [new Map(), new Map()];
  for (const os of [0, 1] as const) {
    const wartosci = new Map<number, [number, number][]>(); // wartość → zakresy wzdłuż linii
    for (const o of odcinki) {
      if (!eq(o.a[os], o.b[os])) continue;
      const dl = Math.abs(o.a[1 - os] - o.b[1 - os]);
      if (dl < 150) continue; // krótkie znaczniki idą za liną, do której należą
      const k = Math.round(o.a[os] * 1e6) / 1e6;
      (wartosci.get(k) ?? wartosci.set(k, []).get(k)!).push([o.a[1 - os], o.b[1 - os]]);
    }
    for (const [v, zakresy] of wartosci) {
      const pkt = (vv: number, u: number): Pkt => (os === 0 ? T([vv, u]) : T([u, vv]));
      const p0 = pkt(v, 0), p1 = pkt(v + 1, 0);
      const swiatOs = eq(p0[0], p1[0]) ? 1 : 0; // która współrzędna świata zmienia się z v
      const naCm = p1[swiatOs] - p0[swiatOs];
      const c = p0[swiatOs];
      let najlepsza: number | null = null;
      for (let j = Math.ceil(c - TOLERANCJA_GRANICY_KOLOROW); j <= Math.floor(c + TOLERANCJA_GRANICY_KOLOROW); j++) {
        let rozne = 0, wszystkie = 0;
        for (const [u1, u2] of zakresy) {
          const a = pkt(v, u1)[1 - swiatOs], bb = pkt(v, u2)[1 - swiatOs];
          for (let r = Math.floor(Math.min(a, bb)); r < Math.ceil(Math.max(a, bb)); r++) {
            const k1 = swiatOs === 0 ? kolor(j - 1, r) : kolor(r, j - 1);
            const k2 = swiatOs === 0 ? kolor(j, r) : kolor(r, j);
            wszystkie++;
            if (k1 >= 0 && k2 >= 0 && k1 !== k2) rozne++;
          }
        }
        if (wszystkie > 0 && rozne >= Math.max(1, wszystkie / 2) && (najlepsza === null || Math.abs(j - c) < Math.abs(najlepsza - c))) najlepsza = j;
      }
      if (najlepsza !== null && !eq(najlepsza, c)) zamiany[os].set(v, v + (najlepsza - c) / naCm);
    }
  }
  if (!zamiany[0].size && !zamiany[1].size) return t;
  const zm = (os: 0 | 1, v: number) => {
    for (const [stara, nowa] of zamiany[os]) if (eq(stara, v)) return nowa;
    return v;
  };
  const P = (p: Pkt): Pkt => [zm(0, p[0]), zm(1, p[1])];
  const linie: Linia[] = t.linie.map((l) => {
    switch (l.typ) {
      case 'odcinek': return { ...l, a: P(l.a), b: P(l.b) };
      case 'okrag': return { ...l, c: P(l.c) };
      case 'luk': {
        // łuk, którego koniec leży na przesuniętej linii, przesuwa się razem z nią (promień bez zmian)
        const c: Pkt = P(l.c);
        for (const kat of [l.od, l.do]) {
          const k = (kat * Math.PI) / 180;
          const e: Pkt = [l.c[0] + l.r * Math.cos(k), l.c[1] + l.r * Math.sin(k)];
          for (const os of [0, 1] as const) {
            const d = zm(os, e[os]) - e[os];
            if (!eq(d, 0) && eq(c[os], l.c[os])) c[os] += d;
          }
        }
        return { ...l, c };
      }
      case 'pole': return { ...l, x1: zm(0, l.x1), x2: zm(0, l.x2), y1: zm(1, l.y1), y2: zm(1, l.y2) };
    }
  });
  return { ...t, linie };
}

/**
 * Zasada 3 (11.12.2026): linia ograniczająca, która leży najwyżej pół płytki od krawędzi nawierzchni,
 * nie jest malowana – krawędź nawierzchni jest linią.
 */
export function bezLiniiNaKrawedzi(t: Szablon, b: Boisko, bokCm: number, s: Siatka): Szablon {
  const T = transformacja(b, bokCm);
  const srodek = T([0, 0]);
  const jest = (x: number, y: number) => {
    const i = x - s.x0, j = y - s.y0;
    return i >= 0 && j >= 0 && i < s.w && j < s.h && s.komorki[j * s.w + i] >= 0;
  };
  const linie = t.linie.filter((l) => {
    if (l.typ !== 'odcinek' || !l.granicaBoiska) return true;
    const A = T(l.a), B = T(l.b);
    const pion = Math.abs(A[0] - B[0]) < 1e-6; // linia pionowa na rysunku
    const os = pion ? 0 : 1;
    const c = A[os];
    const kier = Math.sign(c - srodek[os]) || 1;
    const zew = kier > 0 ? Math.floor(c + 0.5) : Math.ceil(c - 0.5) - 1; // płytka za linią (do pół płytki dalej)
    const [u1, u2] = [A[1 - os], B[1 - os]].sort((p, q) => p - q);
    let poza = 0, wszystkie = 0;
    for (let r = Math.floor(u1); r < Math.ceil(u2); r++) {
      wszystkie++;
      if (!(pion ? jest(zew, r) : jest(r, zew))) poza++;
    }
    return !(wszystkie > 0 && poza >= wszystkie / 2);
  });
  return linie.length === t.linie.length ? t : { ...t, linie };
}

export function boiskoNaRysunku(b: Boisko, bokCm: number, siatka?: Siatka): BoiskoNaRysunku {
  const t0 = szablon(b.sport, bokCm, { dlugosc: b.dlugosc, szerokosc: b.szerokosc, slupki: b.slupki, bezSrodka: b.bezSrodka });
  const t = siatka ? bezLiniiNaKrawedzi(dopasujDoKolorow(t0, b, bokCm, siatka), b, bokCm, siatka) : t0;
  const T = transformacja(b, bokCm);
  const linie: Lamana[] = t.linie.map((l) => {
    if (l.typ === 'odcinek') return { punkty: [T(l.a), T(l.b)], przerywana: l.przerywana, koncowaKosza: l.koncowaKosza };
    if (l.typ === 'okrag') return { punkty: punktyLuku(l.c, l.r, 0, 360).map(T), zamknieta: true };
    if (l.typ === 'pole') return { punkty: ([[l.x1, l.y1], [l.x2, l.y1], [l.x2, l.y2], [l.x1, l.y2]] as Pkt[]).map(T), zamknieta: true, wypelniona: true };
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
  const wymiary = t.wymiary.map((w) => {
    if (w.typ === 'promien') {
      const k = (w.kat * Math.PI) / 180;
      return { typ: 'promien' as const, c: T(w.c), e: T([w.c[0] + w.r * Math.cos(k), w.c[1] + w.r * Math.sin(k)]), opis: `R${Math.round(w.r + 2.5)}` };
    }
    const dx = w.b[0] - w.a[0], dy = w.b[1] - w.a[1], d = Math.hypot(dx, dy) || 1;
    const n: Pkt = [(dy / d) * w.odsun, (-dx / d) * w.odsun];
    return {
      typ: 'odl' as const, p1: T(w.a), p2: T(w.b),
      q1: T([w.a[0] + n[0], w.a[1] + n[1]]), q2: T([w.b[0] + n[0], w.b[1] + n[1]]),
      opis: String(Math.round(d + w.dodaj)),
    };
  });
  return { linie, sprzet, granica: prost(g.x1, g.y1, g.x2, g.y2).map(T), ostrzezenia: t.ostrzezenia, wymiary };
}

/** Czy dwa odcinki leżą na tej samej prostej osi rysunku i zachodzą na siebie. */
function pokrywaSie(a: Pkt[], b: Pkt[]): boolean {
  const e = 0.05; // ok. 1,3 cm
  for (const os of [0, 1]) {
    const inna = 1 - os;
    if (Math.abs(a[0][os] - a[1][os]) > e || Math.abs(b[0][os] - b[1][os]) > e || Math.abs(a[0][os] - b[0][os]) > e) continue;
    const [a1, a2] = [a[0][inna], a[1][inna]].sort((x, y) => x - y);
    const [b1, b2] = [b[0][inna], b[1][inna]].sort((x, y) => x - y);
    if (Math.min(a2, b2) - Math.max(a1, b1) > e) return true;
  }
  return false;
}

/**
 * Linia końcowa dodatkowego kosza nie jest malowana, gdy pokrywa się z linią innego boiska
 * (ustalenie 8.12.2026). Przy jednym boisku na nawierzchni (np. 3x3) zostaje.
 */
export function usunZbedneLinieKoncowe(boiska: (BoiskoNaRysunku | null)[]): (BoiskoNaRysunku | null)[] {
  return boiska.map((b, i) => {
    if (!b) return b;
    const inne = boiska.flatMap((o, j) => (o && j !== i ? o.linie.filter((l) => l.punkty.length === 2 && !l.koncowaKosza) : []));
    const linie = b.linie.filter((l) => !l.koncowaKosza || !inne.some((o) => pokrywaSie(l.punkty, o.punkty)));
    return linie.length === b.linie.length ? b : { ...b, linie };
  });
}
