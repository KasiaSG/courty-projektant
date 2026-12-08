// Siatka płytek wyliczona z projektu oraz zestawienie ilości.
import type { OperacjaObrysu, Projekt, Strefa } from '../model/projekt';

export interface Siatka {
  x0: number; // przesunięcie siatki względem współrzędnych projektu
  y0: number;
  w: number;
  h: number;
  /** -1 = brak płytki, inaczej numer koloru z listy `indeksy` */
  komorki: Int32Array;
  indeksy: string[];
}

function granice(ops: OperacjaObrysu[]) {
  const dod = ops.filter((o) => o.tryb === 'dodaj');
  if (dod.length === 0) return { x0: 0, y0: 0, x1: 0, y1: 0 };
  return {
    x0: Math.min(...dod.map((o) => o.x)),
    y0: Math.min(...dod.map((o) => o.y)),
    x1: Math.max(...dod.map((o) => o.x + o.w)),
    y1: Math.max(...dod.map((o) => o.y + o.h)),
  };
}

export function zbudujSiatke(p: Projekt): Siatka {
  for (const o of [...p.obrys, ...p.strefy]) {
    if (![o.x, o.y, o.w, o.h].every(Number.isInteger) || o.w <= 0 || o.h <= 0) {
      throw new Error(`Prostokąt musi mieć całkowite płytki i dodatni rozmiar: ${JSON.stringify(o)}`);
    }
  }
  const g = granice(p.obrys);
  const w = g.x1 - g.x0;
  const h = g.y1 - g.y0;
  const indeksy = [p.kolorTla];
  const komorki = new Int32Array(w * h).fill(-1);
  const zapisz = (o: { x: number; y: number; w: number; h: number }, v: (stara: number) => number) => {
    for (let y = Math.max(o.y, g.y0); y < Math.min(o.y + o.h, g.y1); y++)
      for (let x = Math.max(o.x, g.x0); x < Math.min(o.x + o.w, g.x1); x++) {
        const i = (y - g.y0) * w + (x - g.x0);
        komorki[i] = v(komorki[i]);
      }
  };
  const nr = (indeks: string) => {
    let k = indeksy.indexOf(indeks);
    if (k < 0) k = indeksy.push(indeks) - 1;
    return k;
  };
  for (const o of p.obrys) {
    const k = o.tryb === 'dodaj' ? nr(o.indeks ?? p.kolorTla) : -1;
    zapisz(o, () => k);
  }
  for (const s of p.strefy as Strefa[]) {
    const k = nr(s.indeks);
    zapisz(s, (stara) => (stara < 0 ? -1 : k)); // strefa nie wychodzi poza obrys
  }
  return { x0: g.x0, y0: g.y0, w, h, komorki, indeksy };
}

const jest = (s: Siatka, x: number, y: number) =>
  x >= 0 && y >= 0 && x < s.w && y < s.h && s.komorki[y * s.w + x] >= 0;

export interface Ilosci {
  plytkiWgIndeksu: Map<string, number>;
  plytkiRazem: number;
  obrzeza: number; // boki płytek na krawędzi obrysu
  obrzezaMeskie: number;
  obrzezaZenskie: number;
  narozniki: number; // tylko naroża wypukłe
  narozaWklesle: number; // informacyjnie; docinane na miejscu
  ostrzezenia: string[];
}

export function policzIlosci(s: Siatka): Ilosci {
  const plytkiWgIndeksu = new Map<string, number>();
  let razem = 0;
  let obrzeza = 0;
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++) {
      const k = s.komorki[y * s.w + x];
      if (k < 0) continue;
      razem++;
      const ind = s.indeksy[k];
      plytkiWgIndeksu.set(ind, (plytkiWgIndeksu.get(ind) ?? 0) + 1);
      if (!jest(s, x - 1, y)) obrzeza++;
      if (!jest(s, x + 1, y)) obrzeza++;
      if (!jest(s, x, y - 1)) obrzeza++;
      if (!jest(s, x, y + 1)) obrzeza++;
    }
  // Naroża: każdy węzeł siatki i cztery płytki wokół niego.
  let narozniki = 0;
  let narozaWklesle = 0;
  const ostrzezenia: string[] = [];
  for (let y = 0; y <= s.h; y++)
    for (let x = 0; x <= s.w; x++) {
      const a = jest(s, x - 1, y - 1), b = jest(s, x, y - 1), c = jest(s, x - 1, y), d = jest(s, x, y);
      const n = +a + +b + +c + +d;
      if (n === 1) narozniki++;
      else if (n === 3) narozaWklesle++;
      else if (n === 2 && a === d) {
        narozniki += 2;
        ostrzezenia.push(`Płytki stykają się tylko narożnikiem w węźle (${x + s.x0}, ${y + s.y0}).`);
      }
    }
  // Plytki rozdzielone na kilka części – sygnalizujemy, bo to zwykle pomyłka w obrysie.
  if (razem > 0 && policzCzesci(s) > 1) ostrzezenia.push('Obrys składa się z kilku oddzielnych części.');
  return {
    plytkiWgIndeksu,
    plytkiRazem: razem,
    obrzeza,
    obrzezaMeskie: obrzeza / 2, // obwód obrysu z kątami prostymi jest zawsze parzysty
    obrzezaZenskie: obrzeza / 2,
    narozniki,
    narozaWklesle,
    ostrzezenia,
  };
}

function policzCzesci(s: Siatka): number {
  const odw = new Uint8Array(s.w * s.h);
  let czesci = 0;
  for (let i = 0; i < odw.length; i++) {
    if (odw[i] || s.komorki[i] < 0) continue;
    czesci++;
    const stos = [i];
    odw[i] = 1;
    while (stos.length) {
      const j = stos.pop()!;
      const x = j % s.w, y = (j - x) / s.w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!jest(s, nx, ny)) continue;
        const k = ny * s.w + nx;
        if (!odw[k]) { odw[k] = 1; stos.push(k); }
      }
    }
  }
  return czesci;
}
