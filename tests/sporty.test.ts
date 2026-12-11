import { describe, expect, it } from 'vitest';
import { SPORTY, szablon, przyciagnij, type Linia } from '../src/sporty/szablony';

const BOK = 25.62;
const naPolPlytce = (v: number) => Math.abs(Math.round((v / BOK) * 2) - (v / BOK) * 2) < 1e-9;

describe('przyciąganie do siatki', () => {
  it('przesuwa najwyżej o ćwierć płytki (6,4 cm)', () => {
    const s = przyciagnij(BOK);
    for (let v = 0; v < 3000; v += 0.7) expect(Math.abs(s(v) - v)).toBeLessThanOrEqual(BOK / 4 + 1e-9);
  });
  it('jest symetryczne względem osi', () => {
    const s = przyciagnij(BOK);
    for (const v of [12.3, 657.5, 1402.5, 897.5]) expect(s(-v)).toBeCloseTo(-s(v), 9);
  });
});

describe.each(SPORTY.map((s) => s.id))('szablon %s', (sport) => {
  const t = szablon(sport, BOK);
  const odcinki = t.linie.filter((l): l is Extract<Linia, { typ: 'odcinek' }> => l.typ === 'odcinek');
  it('linie proste leżą na łączeniu albo środku płytki (poza krótkimi znacznikami)', () => {
    for (const o of odcinki) {
      const pozioma = Math.abs(o.a[1] - o.b[1]) < 1e-9;
      const pion = Math.abs(o.a[0] - o.b[0]) < 1e-9;
      expect(pozioma || pion).toBe(true);
      const dl = Math.hypot(o.a[0] - o.b[0], o.a[1] - o.b[1]);
      if (dl < 150) continue; // znaczniki 10–100 cm leżą prostopadle do linii, na którą wskazują
      expect(naPolPlytce(pozioma ? o.a[1] : o.a[0])).toBe(true);
    }
  });
  it('jest symetryczny względem osi poprzecznej', () => {
    const klucz = (o: { a: number[]; b: number[] }) => [o.a, o.b].map((p) => p.map((v) => Math.abs(v).toFixed(3)).join(',')).sort().join('|');
    const zbior = new Set(odcinki.map(klucz));
    for (const o of odcinki) expect(zbior.has(klucz({ a: [-o.a[0], o.a[1]], b: [-o.b[0], o.b[1]] }))).toBe(true);
  });
});

describe('koszykówka', () => {
  const t = szablon('koszykowka', BOK);
  it('łuk za 3 punkty łączy się z prostymi odcinkami', () => {
    const luk = t.linie.find((l) => l.typ === 'luk' && Math.abs(l.r - 672.5) < 1e-6)!;
    if (luk.typ !== 'luk') throw new Error();
    const a = (luk.od * Math.PI) / 180;
    const koniec = [luk.c[0] + luk.r * Math.cos(a), luk.c[1] + luk.r * Math.sin(a)];
    const prosta = t.linie.find((l) => l.typ === 'odcinek' && Math.abs(l.b[0] - koniec[0]) < 1e-6 && Math.abs(l.b[1] - koniec[1]) < 1e-6);
    expect(prosta).toBeDefined();
  });
  it('linie boczne i końcowe blisko przepisów', () => {
    const X = Math.max(...t.linie.flatMap((l) => (l.typ === 'odcinek' ? [l.a[0], l.b[0]] : [])));
    expect(Math.abs(X - 1402.5)).toBeLessThanOrEqual(BOK / 4);
  });
});

import { boiskoNaRysunku } from '../src/sporty/geometria';
import { zbudujSiatke } from '../src/calc/siatka';

describe('linie na granicy kolorów', () => {
  const projekt = {
    modelId: 'C2', kolorTla: 'A',
    obrys: [{ tryb: 'dodaj' as const, x: 0, y: 0, w: 80, h: 50 }],
    strefy: [{ x: 10, y: 8, w: 60, h: 34, indeks: 'B' }],
  };
  const siatka = zbudujSiatke(projekt);
  const b = { sport: 'siatkowka' as const, x2: 80, y2: 50, obrot: 0 as const, farba: 'bialy' };
  const ys = (g: ReturnType<typeof boiskoNaRysunku>) =>
    g.linie.filter((l) => l.punkty.length === 2 && Math.abs(l.punkty[0][1] - l.punkty[1][1]) < 1e-9 && Math.abs(l.punkty[0][0] - l.punkty[1][0]) > 10).map((l) => l.punkty[0][1]);
  it('bez kolorów linia boczna leży na środku płytki (7,5)', () => {
    expect(ys(boiskoNaRysunku(b, 25.62))).toContain(7.5);
  });
  it('przy granicy kolorów (8) linia boczna przechodzi na łączenie płytek', () => {
    const y = ys(boiskoNaRysunku(b, 25.62, siatka));
    expect(y.some((v) => Math.abs(v - 8) < 1e-9)).toBe(true);
    expect(y.some((v) => Math.abs(v - 42) < 1e-9)).toBe(true);
    expect(y.some((v) => Math.abs(v - 7.5) < 1e-9)).toBe(false);
  });
  it('linie poprzeczne kończą się na przesuniętej linii bocznej', () => {
    const g = boiskoNaRysunku(b, 25.62, siatka);
    const pion = g.linie.filter((l) => l.punkty.length === 2 && Math.abs(l.punkty[0][0] - l.punkty[1][0]) < 1e-9);
    for (const l of pion) expect([l.punkty[0][1], l.punkty[1][1]].map((v) => Math.round(v * 1e6) / 1e6).sort((a, c) => a - c)).toEqual([8, 42]);
  });
});

import { usunZbedneLinieKoncowe } from '../src/sporty/geometria';

describe('linia końcowa dodatkowego kosza', () => {
  const BOK2 = 25.62;
  // pełne boisko wzdłuż osi x; dodatkowy kosz obrócony tak, że jego linia końcowa leży na linii bocznej boiska
  const pelne = boiskoNaRysunku({ sport: 'koszykowka', x2: 0, y2: 0, obrot: 0, farba: 'bialy' }, BOK2);
  const yBoczna = Math.max(...pelne.linie.filter((l) => l.punkty.length === 2 && Math.abs(l.punkty[0][1] - l.punkty[1][1]) < 1e-9).map((l) => l.punkty[0][1]));
  const kosz = boiskoNaRysunku({ sport: 'kosz', x2: 0, y2: Math.round(yBoczna * 2), obrot: 270, farba: 'zolty' }, BOK2);
  it('nie jest malowana, gdy pokrywa się z linią innego boiska', () => {
    const [, k] = usunZbedneLinieKoncowe([pelne, kosz]);
    expect(kosz.linie.some((l) => l.koncowaKosza)).toBe(true);
    expect(k!.linie.some((l) => l.koncowaKosza)).toBe(false);
  });
  it('jest malowana, gdy kosz jest jedynym boiskiem (3x3)', () => {
    const k3 = boiskoNaRysunku({ sport: 'kosz3x3', x2: 0, y2: 0, obrot: 0, farba: 'bialy' }, BOK2);
    const [k] = usunZbedneLinieKoncowe([k3]);
    expect(k!.linie.some((l) => l.koncowaKosza)).toBe(true);
  });
});

import { zmienRozmiar } from '../src/sporty/rozmiar';

describe('zmiana rozmiaru uchwytami', () => {
  const b = { sport: 'siatkowka' as const, x2: 100, y2: 60, obrot: 0 as const, farba: 'bialy' };
  it('krawędź przesuwa się o całe płytki, przeciwległa zostaje', () => {
    const n = zmienRozmiar(b, 25.62, 1, 0, 3.4, 0, false);
    expect(n.dlugosc).toBeCloseTo(1800 + 3 * 25.62, 6);
    expect([n.x2, n.y2]).toEqual([103, 60]); // środek o 1,5 płytki
    expect(n.szerokosc).toBeUndefined();
  });
  it('róg bez Shift zmienia osobno długość i szerokość', () => {
    const n = zmienRozmiar(b, 25.62, -1, 1, -2, 1, false);
    expect(n.dlugosc).toBeCloseTo(1800 + 2 * 25.62, 6);
    expect(n.szerokosc).toBeCloseTo(900 + 25.62, 6);
  });
  it('róg z Shift zachowuje proporcje', () => {
    const n = zmienRozmiar(b, 25.62, 1, 1, 6, 0, true);
    expect(n.dlugosc! / n.szerokosc!).toBeCloseTo(2, 1);
  });
  it('działa po obrocie o 90°', () => {
    const n = zmienRozmiar({ ...b, obrot: 90 }, 25.62, 1, 0, 0, 2, false); // długość wzdłuż osi y rysunku
    expect(n.dlugosc).toBeCloseTo(1800 + 2 * 25.62, 6);
    expect([n.x2, n.y2]).toEqual([100, 62]);
  });
});

describe('zasada zmniejszania (11.12.2026) na wzorze Przemyśl', () => {
  // nawierzchnia 77 × 42 płytek, boisko do koszykówki na całej nawierzchni
  const projekt = { modelId: 'C2', kolorTla: 'A', obrys: [{ tryb: 'dodaj' as const, x: 0, y: 0, w: 77, h: 42 }], strefy: [] };
  const siatka = zbudujSiatke(projekt);
  const b = { sport: 'koszykowka' as const, x2: 77, y2: 42, obrot: 0 as const, farba: 'bialy', dlugosc: 1972.74, szerokosc: 1076.04 };
  const t = szablon('koszykowka', BOK, { dlugosc: b.dlugosc, szerokosc: b.szerokosc });
  it('pole trzech sekund i łuk 6,75 m wg przepisów, łuk bez prostych odcinków', () => {
    expect(t.linie.some((l) => l.typ === 'luk' && Math.abs(l.r - 672.5) < 1e-6)).toBe(true);
    const proste3 = t.linie.filter((l) => l.typ === 'odcinek' && Math.abs(l.a[1] - l.b[1]) < 1e-6 && Math.abs(Math.abs(l.a[1]) - 653.31) < 1);
    expect(proste3).toHaveLength(0);
  });
  it('łuk jest ucięty na linii bocznej', () => {
    const luk = t.linie.find((l) => l.typ === 'luk' && Math.abs(l.r - 672.5) < 1e-6 && l.c[0] > 0)!;
    if (luk.typ !== 'luk') throw new Error();
    const Y = Math.max(...t.linie.filter((l) => l.typ === 'odcinek').map((l) => (l.typ === 'odcinek' ? Math.abs(l.a[1]) : 0)));
    for (const k of [luk.od, luk.do]) expect(Math.abs(luk.r * Math.sin((k * Math.PI) / 180))).toBeLessThanOrEqual(Y + 0.5);
    expect(t.ostrzezenia).toEqual([]);
  });
  it('linie ograniczające przy krawędzi nawierzchni nie są malowane', () => {
    const g = boiskoNaRysunku(b, BOK, siatka);
    const przyKrawedzi = g.linie.filter((l) => {
      if (l.punkty.length !== 2) return false;
      const [[x1, y1], [x2, y2]] = l.punkty;
      const pion = Math.abs(x1 - x2) < 1e-6, poziom = Math.abs(y1 - y2) < 1e-6;
      return (pion && (x1 <= 0.5 || x1 >= 76.5) && Math.abs(y1 - y2) > 20) || (poziom && (y1 <= 0.5 || y1 >= 41.5) && Math.abs(x1 - x2) > 20);
    });
    expect(przyKrawedzi).toHaveLength(0);
  });
  it('przełącznik usuwa linię i koło środkowe', () => {
    const bez = szablon('koszykowka', BOK, { bezSrodka: true });
    expect(bez.linie.some((l) => l.typ === 'okrag')).toBe(false);
    expect(bez.linie.length).toBe(szablon('koszykowka', BOK).linie.length - 2);
  });
  it('ostrzega, gdy łuki obu koszy zachodzą na siebie', () => {
    expect(szablon('koszykowka', BOK, { dlugosc: 1500 }).ostrzezenia.length).toBeGreaterThan(0);
  });
});
