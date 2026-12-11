// Arkusz A3 projektu boiska jako SVG w milimetrach. Ten sam element służy do podglądu
// i do eksportu PDF (svg2pdf), więc używamy tylko prostych elementów SVG: rect, line, polyline,
// polygon, text (bez wzorów wypełnień i przycinania).
import { forwardRef } from 'react';
import type { Katalog, ModelPlytki } from '../catalog/katalog';
import type { Siatka } from '../calc/siatka';
import type { Zestawienie } from '../calc/zestawienie';
import { dlugoscSetne, formatCm, tytulProjektu } from '../calc/wymiary';
import type { Projekt } from '../model/projekt';
import type { BoiskoNaRysunku } from '../sporty/geometria';
import { SZEROKOSC_LINII, type Pkt } from '../sporty/szablony';
import logoFirmy from '../../dane/logo-firmy.svg?raw';
import { osadzSvg } from './svg';

const logo = osadzSvg(logoFirmy);

export const CZCIONKA = 'DejaVu';
const ROZ = '#c2185b'; // kolor wymiarów (różowy jak na wzorach)
const GRAFIT = '#4A5052';

export interface LiniaLegendy { nazwa: string; ekran: string; sporty: string[] }

interface Props {
  projekt: Projekt;
  katalog: Katalog;
  model: ModelPlytki;
  siatka: Siatka;
  zest: Zestawienie;
  boiska: { geo: BoiskoNaRysunku; kolor: string; kontrolne?: boolean }[];
  legenda: LiniaLegendy[];
  kolorEkranu: (indeks: string) => string;
  logo?: { html: string; transform: string; x1: number; y1: number; x2: number; y2: number; wysCm: number };
  glowny?: { x: number; y: number; w: number; h: number };
  /** projekt = pełny arkusz wykonawczy; wizualizacja = wersja dla inwestora (bez siatki, wymiarów, zestawienia, legendy linii). */
  wariant?: 'projekt' | 'wizualizacja';
}

type Prost = { x: number; y: number; w: number; h: number };

const fmtSzt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** Proste łamanie tekstu na linie o zadanej liczbie znaków. */
function zawin(t: string, znaki: number): string[] {
  const slowa = t.split(/\s+/).filter(Boolean);
  const linie: string[] = [];
  let l = '';
  for (const s of slowa) {
    if (l && (l + ' ' + s).length > znaki) { linie.push(l); l = s; } else l = l ? l + ' ' + s : s;
  }
  if (l) linie.push(l);
  return linie;
}

function T({ x, y, r = 2.4, b, k = 'start', c = '#1d2321', obrot, children }: { x: number; y: number; r?: number; b?: boolean; k?: 'start' | 'middle' | 'end'; c?: string; obrot?: number; children: React.ReactNode }) {
  return (
    <text x={x} y={y} fontSize={r} fontFamily={CZCIONKA} fontWeight={b ? 'bold' : 'normal'} textAnchor={k} fill={c}
      transform={obrot ? `rotate(${obrot} ${x} ${y})` : undefined}>{children}</text>
  );
}

/** Rzut nawierzchni: płytki, obrzeża, siatka, linie i wyposażenie (jednostka = płytka). */
function Rzut({ s, model, boiska, siatka: pokazSiatke, kolorEkranu, k }: {
  s: Siatka; model: ModelPlytki; boiska: Props['boiska']; siatka: boolean; kolorEkranu: (i: string) => string; k: number;
}) {
  const e = model.obrzezeCm / model.bokPlytkiCm;
  const jest = (x: number, y: number) => x >= 0 && y >= 0 && x < s.w && y < s.h && s.komorki[y * s.w + x] >= 0;
  const odc: { x: number; y: number; w: number; kol: string }[] = [];
  const kr: Prost[] = [];
  const siat: [number, number, number, number][] = [];
  for (let y = 0; y < s.h; y++) {
    let x = 0;
    while (x < s.w) {
      const kk = s.komorki[y * s.w + x];
      let x2 = x + 1;
      while (x2 < s.w && s.komorki[y * s.w + x2] === kk) x2++;
      if (kk >= 0) odc.push({ x: x + s.x0, y: y + s.y0, w: x2 - x, kol: kolorEkranu(s.indeksy[kk]) });
      x = x2;
    }
    for (x = 0; x < s.w; x++) {
      if (!jest(x, y)) continue;
      const X = x + s.x0, Y = y + s.y0;
      if (!jest(x, y - 1)) kr.push({ x: X, y: Y - e, w: 1, h: e });
      if (!jest(x, y + 1)) kr.push({ x: X, y: Y + 1, w: 1, h: e });
      if (!jest(x - 1, y)) kr.push({ x: X - e, y: Y, w: e, h: 1 });
      if (!jest(x + 1, y)) kr.push({ x: X + 1, y: Y, w: e, h: 1 });
    }
  }
  const naroza: Pkt[] = [];
  for (let y = 0; y <= s.h; y++)
    for (let x = 0; x <= s.w; x++) {
      const a = jest(x - 1, y - 1), b = jest(x, y - 1), c = jest(x - 1, y), d = jest(x, y);
      if (+a + +b + +c + +d !== 1) continue;
      naroza.push([x + s.x0 + (a || c ? 0 : -e), y + s.y0 + (a || b ? 0 : -e)]);
    }
  if (pokazSiatke) {
    // linie siatki tylko tam, gdzie po którejś stronie leży płytka
    for (let y = 1; y < s.h; y++) {
      let x = 0;
      while (x < s.w) {
        if (!(jest(x, y - 1) || jest(x, y))) { x++; continue; }
        let x2 = x; while (x2 < s.w && (jest(x2, y - 1) || jest(x2, y))) x2++;
        siat.push([x + s.x0, y + s.y0, x2 + s.x0, y + s.y0]); x = x2;
      }
    }
    for (let x = 1; x < s.w; x++) {
      let y = 0;
      while (y < s.h) {
        if (!(jest(x - 1, y) || jest(x, y))) { y++; continue; }
        let y2 = y; while (y2 < s.h && (jest(x - 1, y2) || jest(x, y2))) y2++;
        siat.push([x + s.x0, y + s.y0, x + s.x0, y2 + s.y0]); y = y2;
      }
    }
  }
  const lw = SZEROKOSC_LINII / model.bokPlytkiCm;
  const pts = (p: Pkt[]) => p.map(([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`).join(' ');
  const mm = (v: number) => v / k; // grubość w mm → jednostki płytek
  const kresk = (p: Pkt[]) => {
    // kreskowanie prostokąta (bramka) liniami pod 45°
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    const x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
    const krok = mm(1.2), l: [number, number, number, number][] = [];
    for (let c = x1 + y1 + krok; c < x2 + y2; c += krok) {
      const ax = Math.max(x1, c - y2), bx = Math.min(x2, c - y1);
      if (bx > ax) l.push([ax, c - ax, bx, c - bx]);
    }
    return l;
  };
  return (
    <g>
      {/* Każdy kolor (i obrzeże) jako jedna ścieżka: przy osobnych prostokątach programy do PDF
          pokazują cienkie jasne paski na styku rzędów płytek. */}
      <path d={[...kr.map((r) => `M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}z`), ...naroza.map(([x, y]) => `M${x} ${y}h${e}v${e}h${-e}z`)].join('')} fill={GRAFIT} />
      {[...new Set(odc.map((o) => o.kol))].map((kol) => (
        <path key={kol} fill={kol} d={odc.filter((o) => o.kol === kol).map((o) => `M${o.x} ${o.y}h${o.w}v1h${-o.w}z`).join('')} />
      ))}
      {siat.map(([a, b, c, d], i) => <line key={`s${i}`} x1={a} y1={b} x2={c} y2={d} stroke="#000000" strokeOpacity={0.28} strokeWidth={mm(0.06)} />)}
      {boiska.map((b, i) => (
        <g key={`b${i}`}>
          {b.geo.linie.map((l, j) => l.wypelniona
            ? <polygon key={j} points={pts(l.punkty)} fill={b.kolor} />
            : l.zamknieta
              ? <polygon key={j} points={pts(l.punkty)} fill="none" stroke={b.kolor} strokeWidth={lw} />
              : <polyline key={j} points={pts(l.punkty)} fill="none" stroke={b.kolor} strokeWidth={lw}
                  strokeDasharray={l.przerywana ? `${15 / model.bokPlytkiCm} ${15 / model.bokPlytkiCm}` : undefined} />)}
          {b.geo.sprzet.map((sp, j) => {
            if (sp.typ === 'tablica') return <polyline key={j} points={pts(sp.punkty)} fill="none" stroke="#1b1f1e" strokeWidth={8 / model.bokPlytkiCm} />;
            if (sp.typ === 'obrecz') return <polygon key={j} points={pts(sp.punkty)} fill="none" stroke="#e0661b" strokeWidth={4 / model.bokPlytkiCm} />;
            if (sp.typ === 'siatka') return <polyline key={j} points={pts(sp.punkty)} fill="none" stroke="#1b1f1e" strokeWidth={mm(0.25)} strokeDasharray={`${mm(1)} ${mm(0.7)}`} />;
            if (sp.typ === 'slupek') return <polygon key={j} points={pts(sp.punkty)} fill="#1b1f1e" />;
            return (
              <g key={j}>
                <polygon points={pts(sp.punkty)} fill="#ffffff" stroke="#1b1f1e" strokeWidth={mm(0.25)} />
                {kresk(sp.punkty).map(([a, bb, c, d], q) => <line key={q} x1={a} y1={bb} x2={c} y2={d} stroke="#1b1f1e" strokeWidth={mm(0.15)} />)}
              </g>
            );
          })}
        </g>
      ))}
    </g>
  );
}

/** Wymiar: linia z kreskami na końcach i opisem. Poziomy (pion = false) albo pionowy. */
function Wymiar({ a, b, poz, opis, pion, r = 2.1, przes = 0, zakres }: { a: number; b: number; poz: number; opis: string; pion?: boolean; r?: number; przes?: number; zakres?: [number, number] }) {
  const t = 1.1; // kreska pod 45°
  // krótki odcinek: opis obok (przesunięty wzdłuż linii poza odcinek), żeby nie nachodził na sąsiednie
  const dl = Math.abs(b - a), tekst = opis.length * r * 0.52;
  let srodek = dl >= tekst + 1 ? (a + b) / 2 : (a + b) / 2 + przes * (tekst / 2 + dl / 2 + 1);
  if (zakres) srodek = Math.min(Math.max(srodek, zakres[0] + tekst / 2), zakres[1] - tekst / 2); // nie wychodzi poza obszar rysunku
  if (!pion) {
    return (
      <g>
        <line x1={a} y1={poz} x2={b} y2={poz} stroke={ROZ} strokeWidth={0.18} />
        {[a, b].map((x, i) => <line key={i} x1={x - t} y1={poz + t} x2={x + t} y2={poz - t} stroke={ROZ} strokeWidth={0.3} />)}
        <T x={srodek} y={poz - 0.8} r={r} k="middle" c={ROZ}>{opis}</T>
      </g>
    );
  }
  return (
    <g>
      <line x1={poz} y1={a} x2={poz} y2={b} stroke={ROZ} strokeWidth={0.18} />
      {[a, b].map((y, i) => <line key={i} x1={poz - t} y1={y + t} x2={poz + t} y2={y - t} stroke={ROZ} strokeWidth={0.3} />)}
      <T x={poz - 0.8} y={srodek} r={r} k="middle" c={ROZ} obrot={-90}>{opis}</T>
    </g>
  );
}

/** Rzut w prostokącie arkusza razem z wymiarami (łańcuch, bez obrzeża, z obrzeżem). */
function WidokRzutu({ p, obszar, siatka: pokazSiatke, podpis, wymiary = true }: { p: Props; obszar: Prost; siatka: boolean; podpis?: string; wymiary?: boolean }) {
  const { siatka: s, model } = p;
  const e = model.obrzezeCm / model.bokPlytkiCm;
  // granice płytek
  let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) if (s.komorki[y * s.w + x] >= 0) {
    bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x + 1); by0 = Math.min(by0, y); by1 = Math.max(by1, y + 1);
  }
  bx0 += s.x0; bx1 += s.x0; by0 += s.y0; by1 += s.y0;
  const marL = wymiary ? 25 : 3, marD = wymiary ? 25 : 3, marG = podpis ? 7 : 3, marP = 3;
  const k = Math.min((obszar.w - marL - marP) / (bx1 - bx0 + 2 * e), (obszar.h - marG - marD) / (by1 - by0 + 2 * e));
  const szer = (bx1 - bx0 + 2 * e) * k, wys = (by1 - by0 + 2 * e) * k;
  const ox = obszar.x + marL + (obszar.w - marL - marP - szer) / 2 + e * k - bx0 * k;
  const oy = obszar.y + marG + (obszar.h - marG - marD - wys) / 2 + e * k - by0 * k;
  const X = (t: number) => ox + t * k, Y = (t: number) => oy + t * k;

  // łańcuch wymiarów: krawędzie dużych stref (pola gry, pasy), czyli takich, które w drugim kierunku
  // zajmują co najmniej 40% rysunku. Małe pola (np. pola trzech sekund) nie zaśmiecają łańcucha.
  const glowny = p.projekt.obrys.find((o) => o.tryb === 'dodaj');
  const krawedzie = (os: 'x' | 'y') => {
    const lo = os === 'x' ? bx0 : by0, hi = os === 'x' ? bx1 : by1;
    const poprzek = os === 'x' ? by1 - by0 : bx1 - bx0;
    const zb = new Set<number>([lo, hi]);
    for (const r of [...(glowny ? [glowny] : []), ...p.projekt.strefy]) {
      if ((os === 'x' ? r.h : r.w) < 0.4 * poprzek) continue;
      const a = os === 'x' ? r.x : r.y, d = os === 'x' ? r.w : r.h;
      for (const v of [a, a + d]) if (v > lo && v < hi) zb.add(v);
    }
    return [...zb].sort((u, v) => u - v);
  };
  const opisN = (n: number) => `${formatCm(dlugoscSetne(n, model))} [${n}-szt.${model.skrot}]`;
  const zObrz = (n: number) => formatCm(dlugoscSetne(n, model) + Math.round(model.obrzezeCm * 100) * 2);
  const kx = krawedzie('x'), ky = krawedzie('y');
  const dol = Y(by1) + e * k, lewo = X(bx0) - e * k;

  return (
    <g>
      {podpis && <T x={obszar.x + obszar.w / 2} y={obszar.y + 4} r={3} b k="middle">{podpis}</T>}
      <g transform={`translate(${ox} ${oy}) scale(${k})`}>
        <Rzut s={s} model={model} boiska={p.boiska} siatka={pokazSiatke} kolorEkranu={p.kolorEkranu} k={k} />
        {p.logo && <g transform={p.logo.transform} dangerouslySetInnerHTML={{ __html: p.logo.html }} />}
      </g>
      {/* wymiary logo inwestora: szerokość, wysokość i odległość od krawędzi głównego prostokąta */}
      {wymiary && pokazSiatke && p.logo && (() => {
        const L = p.logo, g = p.glowny;
        const cm = (t: number) => String(Math.round(t * model.bokPlytkiCm));
        return (
          <g>
            <Wymiar a={X(L.x1)} b={X(L.x2)} poz={Y(L.y1) - 3} opis={cm(L.x2 - L.x1)} r={2} />
            <Wymiar pion a={Y(L.y1)} b={Y(L.y2)} poz={X(L.x1) - 3} opis={cm(L.y2 - L.y1)} r={2} />
            {g && <Wymiar a={X(g.x)} b={X(L.x1)} poz={Y(L.y2) + 3} opis={cm(L.x1 - g.x)} r={1.8} />}
            {g && <Wymiar pion a={Y(g.y)} b={Y(L.y1)} poz={X(L.x2) + 3} opis={cm(L.y1 - g.y)} r={1.8} />}
          </g>
        );
      })()}
      {/* wymiary kontrolne linii (na jednym boisku każdego sportu, w cm bez płytek) */}
      {wymiary && pokazSiatke && p.boiska.filter((b) => b.kontrolne).flatMap((b, i) => b.geo.wymiary.map((w, j) => {
        const P = (q: Pkt): Pkt => [X(q[0]), Y(q[1])];
        if (w.typ === 'promien') {
          const [cx, cy] = P(w.c), [ex, ey] = P(w.e);
          const kat = (Math.atan2(ey - cy, ex - cx) * 180) / Math.PI;
          const czyt = kat > 90 || kat < -90 ? kat + 180 : kat; // tekst nie do góry nogami
          return (
            <g key={`wk${i}-${j}`}>
              <line x1={cx} y1={cy} x2={ex} y2={ey} stroke={ROZ} strokeWidth={0.15} />
              <circle cx={cx} cy={cy} r={0.35} fill={ROZ} />
              <polygon points={(() => { const d = Math.hypot(ex - cx, ey - cy) || 1, ux = (ex - cx) / d, uy = (ey - cy) / d; return `${ex},${ey} ${ex - 1.6 * ux - 0.5 * uy},${ey - 1.6 * uy + 0.5 * ux} ${ex - 1.6 * ux + 0.5 * uy},${ey - 1.6 * uy - 0.5 * ux}`; })()} fill={ROZ} />
              <T x={(cx + ex) / 2} y={(cy + ey) / 2 - 0.7} r={2} k="middle" c={ROZ} obrot={czyt}>{w.opis}</T>
            </g>
          );
        }
        const [a1, a2] = P(w.p1), [b1, b2] = P(w.p2), [c1, c2] = P(w.q1), [d1, d2] = P(w.q2);
        const poziomo = Math.abs(c2 - d2) < 1e-6;
        return (
          <g key={`wk${i}-${j}`}>
            <line x1={a1} y1={a2} x2={c1} y2={c2} stroke={ROZ} strokeWidth={0.1} />
            <line x1={b1} y1={b2} x2={d1} y2={d2} stroke={ROZ} strokeWidth={0.1} />
            {poziomo
              ? <Wymiar a={Math.min(c1, d1)} b={Math.max(c1, d1)} poz={c2} opis={w.opis} r={2} />
              : <Wymiar pion a={Math.min(c2, d2)} b={Math.max(c2, d2)} poz={c1} opis={w.opis} r={2} />}
          </g>
        );
      }))}
      {wymiary && (<>
      {/* linie pomocnicze wymiarów */}
      {kx.map((v, i) => <line key={`lx${i}`} x1={X(v)} y1={dol + 1} x2={X(v)} y2={dol + 8} stroke={ROZ} strokeWidth={0.12} />)}
      {ky.map((v, i) => <line key={`ly${i}`} x1={lewo - 1} y1={Y(v)} x2={lewo - 8} y2={Y(v)} stroke={ROZ} strokeWidth={0.12} />)}
      {kx.length > 2 && kx.slice(1).map((v, i) => <Wymiar key={`cx${i}`} a={X(kx[i])} b={X(v)} poz={dol + 7} opis={opisN(v - kx[i])} r={1.7} przes={i === 0 ? -1 : i === kx.length - 2 ? 1 : 0} zakres={[obszar.x, obszar.x + obszar.w]} />)}
      <Wymiar a={X(bx0)} b={X(bx1)} poz={dol + (kx.length > 2 ? 14 : 7)} opis={opisN(bx1 - bx0)} />
      <Wymiar a={X(bx0) - e * k} b={X(bx1) + e * k} poz={dol + (kx.length > 2 ? 21 : 14)} opis={`${zObrz(bx1 - bx0)} z obrzeżem`} />
      {ky.length > 2 && ky.slice(1).map((v, i) => <Wymiar key={`cy${i}`} pion a={Y(ky[i])} b={Y(v)} poz={lewo - 7} opis={opisN(v - ky[i])} r={1.7} przes={i === 0 ? -1 : i === ky.length - 2 ? 1 : 0} zakres={[obszar.y, obszar.y + obszar.h]} />)}
      <Wymiar pion a={Y(by0)} b={Y(by1)} poz={lewo - (ky.length > 2 ? 14 : 7)} opis={opisN(by1 - by0)} />
      <Wymiar pion a={Y(by0) - e * k} b={Y(by1) + e * k} poz={lewo - (ky.length > 2 ? 21 : 14)} opis={`${zObrz(by1 - by0)} z obrzeżem`} />
      </>)}
    </g>
  );
}

/**
 * Obrót danych rysunku o 90° (x, y) → (−y, x), gdy dłuższy bok nawierzchni nie leży wzdłuż dłuższego
 * boku kartki (ustalenie 11.12.2026). Obracamy dane, a nie gotowy rysunek, żeby wymiary i napisy
 * zostały poziome.
 */
function obrocDane(p: Props): Props {
  const s = p.siatka;
  const komorki = new Int32Array(s.w * s.h);
  // komórka (x, y) → (−y − 1, x); nowa siatka ma szerokość s.h i wysokość s.w
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) komorki[x * s.h + (s.h - 1 - y)] = s.komorki[y * s.w + x];
  const siatka = { ...s, x0: -(s.y0 + s.h), y0: s.x0, w: s.h, h: s.w, komorki };
  const P = ([x, y]: Pkt): Pkt => [-y, x];
  const R = <T extends { x: number; y: number; w: number; h: number }>(r: T): T => ({ ...r, x: -(r.y + r.h), y: r.x, w: r.h, h: r.w });
  const boiska = p.boiska.map((b) => ({
    ...b,
    geo: {
      ...b.geo,
      linie: b.geo.linie.map((l) => ({ ...l, punkty: l.punkty.map(P) })),
      sprzet: b.geo.sprzet.map((q) => ({ ...q, punkty: q.punkty.map(P) })),
      granica: b.geo.granica.map(P),
      wymiary: b.geo.wymiary.map((w) => (w.typ === 'odl'
        ? { ...w, p1: P(w.p1), p2: P(w.p2), q1: P(w.q1), q2: P(w.q2) }
        : { ...w, c: P(w.c), e: P(w.e) })),
    },
  }));
  const logo = p.logo && { ...p.logo, transform: `rotate(90) ${p.logo.transform}`, x1: -p.logo.y2, x2: -p.logo.y1, y1: p.logo.x1, y2: p.logo.x2 };
  const projekt = { ...p.projekt, obrys: p.projekt.obrys.map(R), strefy: p.projekt.strefy.map(R) };
  return { ...p, siatka, boiska, logo, projekt, glowny: p.glowny && R(p.glowny) };
}

export const Arkusz = forwardRef<SVGSVGElement, Props>(function Arkusz(p0, ref) {
  // dłuższy bok nawierzchni równolegle do dłuższego boku kartki
  const pionKartka = p0.projekt.arkusz?.orientacja === 'pionowa';
  const p = (p0.siatka.w >= p0.siatka.h) === !pionKartka ? p0 : obrocDane(p0);
  const { projekt, katalog, model, zest } = p;
  const a = projekt.arkusz ?? {};
  const pion = a.orientacja === 'pionowa';
  // projekt: A3; wizualizacja 2D: A4 (lżejsza, mniej szczegółów)
  const a4 = p.wariant === 'wizualizacja';
  const [bokDl, bokKr] = a4 ? [297, 210] : [420, 297];
  const W = pion ? bokKr : bokDl, H = pion ? bokDl : bokKr;
  const M = 10; // ramka wewnętrzna
  const tytul = `Plan boiska ${tytulProjektu(p0.projekt.obrys, model)}${a.miejscowosc ? ' ' + a.miejscowosc : ''}`;

  // tabelka rysunkowa w dwóch częściach obok siebie, niska (więcej miejsca na rysunek)
  const TH = 34;
  const tab: Prost = pion || a4 ? { x: M, y: H - M - TH, w: W - 2 * M, h: TH } : { x: W - M - 250, y: H - M - TH, w: 250, h: TH };
  // kolumna opisów: po lewej (poziomo) albo pas nad tabelką (pionowo)
  const kol: Prost = pion ? { x: M, y: tab.y - 70, w: W - 2 * M, h: 70 } : { x: M, y: M, w: 88, h: H - 2 * M };
  // obszar rysunku: wybieramy większy z dwóch prostokątów omijających tabelkę
  const wiz = p.wariant === 'wizualizacja';
  const rys: Prost = wiz
    ? { x: M + 4, y: M + 13, w: W - 2 * M - 8, h: tab.y - M - 17 }
    : pion
    ? { x: M + 2, y: M + 13, w: W - 2 * M - 4, h: kol.y - M - 17 }
    : (() => {
        const x0 = kol.x + kol.w + 4;
        const A = { x: x0, y: M + 2, w: W - M - 2 - x0, h: tab.y - M - 4 };
        const B = { x: x0, y: M + 2, w: tab.x - 4 - x0, h: H - 2 * M - 4 };
        return A.w * A.h >= B.w * B.h ? A : B;
      })();
  const dwa = !wiz && !!a.widokBezSiatki;
  const widoki: Prost[] = !dwa ? [rys] : rys.w / rys.h > 1.3
    ? [{ ...rys, w: rys.w / 2 - 2 }, { ...rys, x: rys.x + rys.w / 2 + 2, w: rys.w / 2 - 2 }]
    : [{ ...rys, h: rys.h / 2 - 2 }, { ...rys, y: rys.y + rys.h / 2 + 2, h: rys.h / 2 - 2 }];

  // ramka ze strefami: liczby wzdłuż dłuższego boku (1–32), litery wzdłuż krótszego (A–P)
  const nLiczb = a4 ? 16 : 32, nLiter = a4 ? 12 : 16;
  const strefy: React.ReactNode[] = [];
  const wzdluzX = pion ? nLiter : nLiczb, wzdluzY = pion ? nLiczb : nLiter;
  const etX = (i: number) => (pion ? String.fromCharCode(65 + i) : String(i + 1));
  const etY = (i: number) => (pion ? String(i + 1) : String.fromCharCode(65 + i));
  for (let i = 0; i < wzdluzX; i++) {
    const x = 5 + ((W - 10) * (i + 0.5)) / wzdluzX, xd = 5 + ((W - 10) * i) / wzdluzX;
    if (i > 0) strefy.push(<line key={`zx${i}`} x1={xd} y1={5} x2={xd} y2={M} stroke="#000" strokeWidth={0.15} />, <line key={`zxd${i}`} x1={xd} y1={H - M} x2={xd} y2={H - 5} stroke="#000" strokeWidth={0.15} />);
    strefy.push(<T key={`tx${i}`} x={x} y={8.6} r={2.2} k="middle">{etX(i)}</T>, <T key={`txd${i}`} x={x} y={H - 6.4} r={2.2} k="middle">{etX(i)}</T>);
  }
  for (let i = 0; i < wzdluzY; i++) {
    const y = 5 + ((H - 10) * (i + 0.5)) / wzdluzY, yd = 5 + ((H - 10) * i) / wzdluzY;
    if (i > 0) strefy.push(<line key={`zy${i}`} x1={5} y1={yd} x2={M} y2={yd} stroke="#000" strokeWidth={0.15} />, <line key={`zyp${i}`} x1={W - M} y1={yd} x2={W - 5} y2={yd} stroke="#000" strokeWidth={0.15} />);
    strefy.push(<T key={`ty${i}`} x={7.5} y={y + 0.8} r={2.2} k="middle">{etY(i)}</T>, <T key={`typ${i}`} x={W - 7.5} y={y + 0.8} r={2.2} k="middle">{etY(i)}</T>);
  }

  // kolumna opisów
  const opisy: React.ReactNode[] = [];
  let y = kol.y + 9;
  // nagłówek zawsze w lewym górnym rogu arkusza
  opisy.push(<T key="nagl" x={M + 2} y={M + 9} r={a4 ? 5 : 6} b>{`${model.nazwa} - wersja ${a.wersja ?? 1}`}</T>);
  if (!pion) y += 10; else y -= 3;
  if (p.legenda.length) {
    opisy.push(<T key="ll" x={kol.x + 2} y={y} r={2.6} b>LINIE (kolor farby, szer. 5 cm)</T>);
    y += 4.5;
    for (const [i, l] of p.legenda.entries()) {
      const bialy = /^#?f{3,6}$/i.test(l.ekran.replace('#', ''));
      opisy.push(
        <g key={`l${i}`}>
          <rect x={kol.x + 2} y={y - 2.2} width={9} height={1.6} fill={l.ekran} stroke={bialy ? '#888' : 'none'} strokeWidth={0.15} />
          <T x={kol.x + 13} y={y - 0.6} r={2.3} b>{l.nazwa}</T>
          <T x={kol.x + 32} y={y - 0.6} r={2.1}>{l.sporty.join(', ')}</T>
        </g>,
      );
      y += 4;
    }
    y += 3;
  }
  // zestawienie (w pionie w prawej połowie pasa, legenda i historia w lewej)
  const yLewa = y;
  const zx = pion ? kol.x + kol.w / 2 + 2 : kol.x, zw = pion ? kol.w / 2 - 2 : kol.w;
  if (pion) y = kol.y + 6;
  opisy.push(<T key="zt" x={zx + 2} y={y} r={2.6} b>ZESTAWIENIE MATERIAŁÓW</T>);
  y += 4.5;
  const xI = zx + 2, xN = zx + 22, xQ = zx + zw - 1;
  opisy.push(<T key="zh1" x={xI} y={y} r={1.9} c="#555">Indeks</T>, <T key="zh2" x={xN} y={y} r={1.9} c="#555">Nazwa</T>, <T key="zh3" x={xQ} y={y} r={1.9} k="end" c="#555">Ilość</T>);
  y += 1.2;
  opisy.push(<line key="zl" x1={zx + 1} y1={y} x2={xQ} y2={y} stroke="#999" strokeWidth={0.15} />);
  y += 3.6;
  const wiersz = (key: string, ind: string, nazwa: string, il: string, ekran?: string, b?: boolean) => {
    const linie = zawin(nazwa, ekran ? 36 : 40);
    opisy.push(
      <g key={key}>
        <T x={xI} y={y} r={1.9}>{ind}</T>
        {ekran && <rect x={xN} y={y - 2.1} width={2.6} height={2.6} fill={ekran} stroke="#777" strokeWidth={0.12} />}
        {linie.map((t, i) => <T key={i} x={ekran ? xN + 3.6 : xN} y={y + i * 2.8} r={2.2} b={b}>{t}</T>)}
        <T x={xQ} y={y} r={2.2} k="end" b={b}>{il}</T>
      </g>,
    );
    y += 2.8 * linie.length + 1.4;
  };
  for (const q of zest.pozycje.filter((q) => q.rodzaj === 'plytka')) wiersz(q.indeks, q.indeks, q.nazwa, `${fmtSzt(q.ilosc)} szt.`, q.ekran);
  opisy.push(<line key="zr" x1={zx + 1} y1={y - 2.4} x2={xQ} y2={y - 2.4} stroke="#1d2321" strokeWidth={0.25} />);
  y += 0.6;
  wiersz('razem', '', 'Płytki razem', `${fmtSzt(zest.plytkiRazem)} szt.`, undefined, true);
  for (const q of zest.pozycje.filter((q) => q.rodzaj !== 'plytka')) wiersz(q.indeks, q.indeks, q.nazwa, `${fmtSzt(q.ilosc)} szt.`);
  opisy.push(<T key="zu" x={zx + 2} y={y + 0.5} r={1.8} c="#555">Ilości dokładnie z rysunku, bez zapasu.</T>);
  y += 7;
  // historia zmian
  const hist = (a.historia ?? []).filter((h) => h.wersja || h.opis);
  if (pion) y = yLewa;
  if (hist.length) {
    opisy.push(<T key="ht" x={kol.x + 2} y={y} r={2.6} b>HISTORIA ZMIAN</T>);
    y += 4.5;
    for (const [i, h] of hist.entries()) {
      opisy.push(<g key={`h${i}`}><T x={kol.x + 2} y={y} r={2}>{`wer. ${h.wersja}`}</T><T x={kol.x + 14} y={y} r={2}>{h.data}</T><T x={kol.x + 32} y={y} r={2}>{h.opis}</T></g>);
      y += 3.4;
    }
  }

  // tabelka rysunkowa
  const f = katalog.firma;
  const tx = tab.x, ty = tab.y, tw = tab.w;
  const pola: [string, string][] = [['INWESTOR:', a.inwestor ?? ''], ['ADRES BUDOWY:', a.adresBudowy ?? ''], ['PRZEDMIOT:', a.przedmiot ?? '']];
  const cz1 = tw * 0.52; // szerokość pierwszej części tabelki
  const klauzula = zawin(f.klauzula, Math.floor((cz1 - 48) / 0.72));

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} width={`${W}mm`} height={`${H}mm`} className="arkusz">
      <rect x={0} y={0} width={W} height={H} fill="#ffffff" />
      <rect x={5} y={5} width={W - 10} height={H - 10} fill="none" stroke="#000" strokeWidth={0.35} />
      <rect x={M} y={M} width={W - 2 * M} height={H - 2 * M} fill="none" stroke="#000" strokeWidth={0.5} />
      {strefy}
      {widoki.map((o, i) => (
        <WidokRzutu key={i} p={p} obszar={o} siatka={!wiz && i === 0} wymiary={!wiz} podpis={dwa ? (i === 0 ? 'RZUT Z SIATKĄ PŁYTEK' : 'RZUT BEZ SIATKI') : undefined} />
      ))}
      {!wiz && !pion && <line x1={kol.x + kol.w + 1} y1={M} x2={kol.x + kol.w + 1} y2={H - M} stroke="#000" strokeWidth={0.25} />}
      {!wiz && pion && <line x1={M} y1={kol.y - 2} x2={W - M} y2={kol.y - 2} stroke="#000" strokeWidth={0.25} />}
      {wiz ? opisy.slice(0, 1) : opisy}
      <g>
        <rect x={tx} y={ty} width={tw} height={TH} fill="#ffffff" stroke="#000" strokeWidth={0.5} />
        {/* część 1: firma, klauzula, inwestor, adres, przedmiot */}
        <g transform={`translate(${tx + 2} ${ty + 1.5}) scale(${42 / logo.w})`} dangerouslySetInnerHTML={{ __html: logo.html }} />
        <T x={tx + 46} y={ty + 5} r={2.3} b>{`PŁYTKI ${model.nazwa.toUpperCase()}`}</T>
        <T x={tx + 46} y={ty + 8.3} r={1.8}>{f.adres}</T>
        {klauzula.map((t, i) => <T key={i} x={tx + 46} y={ty + 11 + i * 2} r={1.4} c="#444">{t}</T>)}
        <line x1={tx} y1={ty + 16} x2={tx + cz1} y2={ty + 16} stroke="#000" strokeWidth={0.25} />
        {pola.map(([e, w], i) => (
          <g key={e}>
            <T x={tx + 2} y={ty + 20.3 + i * 6} r={1.9} c={ROZ}>{e}</T>
            <T x={tx + 26} y={ty + 20.3 + i * 6} r={2.3}>{w}</T>
            {i < 2 && <line x1={tx} y1={ty + 22 + i * 6} x2={tx + cz1} y2={ty + 22 + i * 6} stroke="#000" strokeWidth={0.15} />}
          </g>
        ))}
        <line x1={tx + cz1} y1={ty} x2={tx + cz1} y2={ty + TH} stroke="#000" strokeWidth={0.4} />
        {/* część 2: tytuł, opracował, data, nr rysunku, wersja */}
        <T x={tx + cz1 + (tw - cz1) / 2} y={ty + 5.5} r={2.4} k="middle">BOISKO Courty</T>
        <T x={tx + cz1 + (tw - cz1) / 2} y={ty + 12} r={4.2} b k="middle">{tytul}</T>
        <T x={tx + cz1 + (tw - cz1) / 2} y={ty + 17.5} r={2.5} k="middle" c={ROZ}>{wiz ? 'WIZUALIZACJA 2D' : a.podtytul ?? 'RZUT POGLĄDOWY'}</T>
        <line x1={tx + cz1} y1={ty + 21} x2={tx + tw} y2={ty + 21} stroke="#000" strokeWidth={0.25} />
        {[['Opracował:', a.autor ?? ''], ['Data:', a.data ?? ''], ['Nr rys.:', a.nrRysunku ?? ''], ['Wersja:', String(a.wersja ?? 1)]].map(([e, w], i) => {
          const szer = [0.4, 0.2, 0.25, 0.15].map((q) => q * (tw - cz1));
          const x0 = tx + cz1 + szer.slice(0, i).reduce((u, v) => u + v, 0);
          return (
            <g key={e}>
              {i > 0 && <line x1={x0} y1={ty + 21} x2={x0} y2={ty + TH} stroke="#000" strokeWidth={0.15} />}
              <T x={x0 + 1.5} y={ty + 24.8} r={1.7} c="#555">{e}</T>
              <T x={x0 + 1.5} y={ty + 30.5} r={2.3}>{w}</T>
            </g>
          );
        })}
      </g>
    </svg>
  );
});
