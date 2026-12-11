// Rzut boiska w SVG. Jednostka rysunku = jedna płytka.
import { useMemo, useRef, useState } from 'react';
import type { Katalog, ModelPlytki } from '../catalog/katalog';
import type { Siatka } from '../calc/siatka';
import type { ProstokatPlytek, Projekt } from '../model/projekt';
import { boiskoNaRysunku, type BoiskoNaRysunku } from '../sporty/geometria';
import { zmienRozmiar } from '../sporty/rozmiar';
import type { Boisko } from '../model/projekt';
import { SZEROKOSC_LINII, jedenKosz, opisSportu, type Pkt } from '../sporty/szablony';

export type Narzedzie = 'wybierz' | 'dodaj' | 'odejmij' | 'strefa';

interface Props {
  projekt: Projekt;
  siatka: Siatka;
  katalog: Katalog;
  model: ModelPlytki;
  narzedzie: Narzedzie;
  pokazSiatke: boolean;
  spacja: boolean; // przytrzymana spacja = przesuwanie widoku (jak w Photoshopie)
  zaznaczenie: { rodzaj: 'obrys' | 'strefa' | 'boisko'; i: number } | null;
  boiska: { geo: BoiskoNaRysunku; kolor: string; i: number; dane: Boisko }[];
  /** Zakładka „Boiska i linie”: przeciąganie łapie boisko (spacja nadal przesuwa widok). */
  trybBoisk: boolean;
  onWybierzBoisko: (i: number | null) => void;
  onPrzesunBoisko: (i: number, dx2: number, dy2: number) => void;
  onZmienBoisko: (i: number, b: Boisko) => void;
  onNarysuj: (r: ProstokatPlytek) => void;
  logo?: { html: string; transform: string };
}

const GRAFIT = '#4A5052';

export function Rzut({ projekt, siatka: s, katalog, model, narzedzie, pokazSiatke, spacja, zaznaczenie, boiska, trybBoisk, onWybierzBoisko, onPrzesunBoisko, onZmienBoisko, onNarysuj, logo }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const [start, setStart] = useState<{ x: number; y: number } | null>(null);
  const [kursor, setKursor] = useState<{ x: number; y: number } | null>(null);
  const [ciag, setCiag] = useState<{ i: number; sx: number; sy: number; dx2: number; dy2: number } | null>(null);
  // zmiana rozmiaru: uchwyt (ux, uy) w układzie lokalnym boiska, podgląd nowego boiska
  const [rozm, setRozm] = useState<{ i: number; ux: number; uy: number; sx: number; sy: number; nowy: Boisko } | null>(null);
  const e = model.obrzezeCm / model.bokPlytkiCm; // grubość obrzeża w płytkach

  const kolorEkranu = (indeks: string) =>
    projekt.koloryWlasne?.[indeks]?.ekran ?? katalog.kolory.find((k) => k.indeks === indeks)?.ekran ?? '#ccc';

  // Płytki łączymy w poziome odcinki jednego koloru, żeby rysunek miał mało elementów.
  const { odcinki, krawedzie, narozniki } = useMemo(() => {
    const odc: { x: number; y: number; w: number; k: number }[] = [];
    const kr: { x: number; y: number; w: number; h: number }[] = [];
    const nar: { x: number; y: number }[] = [];
    const jest = (x: number, y: number) => x >= 0 && y >= 0 && x < s.w && y < s.h && s.komorki[y * s.w + x] >= 0;
    for (let y = 0; y < s.h; y++) {
      let x = 0;
      while (x < s.w) {
        const k = s.komorki[y * s.w + x];
        let x2 = x + 1;
        while (x2 < s.w && s.komorki[y * s.w + x2] === k) x2++;
        if (k >= 0) odc.push({ x: x + s.x0, y: y + s.y0, w: x2 - x, k });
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
    for (let y = 0; y <= s.h; y++)
      for (let x = 0; x <= s.w; x++) {
        const a = jest(x - 1, y - 1), b = jest(x, y - 1), c = jest(x - 1, y), d = jest(x, y);
        if (+a + +b + +c + +d !== 1) continue;
        const X = x + s.x0 + (a || c ? 0 : -e), Y = y + s.y0 + (a || b ? 0 : -e);
        nar.push({ x: X, y: Y });
      }
    return { odcinki: odc, krawedzie: kr, narozniki: nar };
  }, [s, e]);

  const margines = 6;
  const pelny = { x: s.x0 - margines, y: s.y0 - margines, w: s.w + 2 * margines, h: s.h + 2 * margines };
  const [widok, setWidok] = useState<typeof pelny | null>(null);
  const [chwyt, setChwyt] = useState<{ cx: number; cy: number; vb: typeof pelny } | null>(null);
  const vb = widok ?? pelny;
  const powieksz = (f: number, wokol?: { x: number; y: number }) => {
    const c = wokol ?? { x: vb.x + vb.w / 2, y: vb.y + vb.h / 2 };
    const w = Math.min(pelny.w * 2, Math.max(8, vb.w * f));
    const k = w / vb.w;
    setWidok({ x: c.x - (c.x - vb.x) * k, y: c.y - (c.y - vb.y) * k, w, h: vb.h * k });
  };

  const wPlytkach = (ev: React.PointerEvent) => {
    const el = svg.current!;
    const pt = el.createSVGPoint();
    pt.x = ev.clientX; pt.y = ev.clientY;
    const p = pt.matrixTransform(el.getScreenCTM()!.inverse());
    return { x: Math.round(p.x), y: Math.round(p.y), fx: p.x, fy: p.y };
  };
  const prostokat = (a: { x: number; y: number }, b: { x: number; y: number }): ProstokatPlytek => ({
    x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y),
  });
  const rysuje = !trybBoisk && narzedzie !== 'wybierz' && !spacja;
  const podglad = start && kursor ? prostokat(start, kursor) : null;

  const zazn: ProstokatPlytek | null = zaznaczenie && zaznaczenie.rodzaj !== 'boisko'
    ? (zaznaczenie.rodzaj === 'obrys' ? projekt.obrys[zaznaczenie.i] : projekt.strefy[zaznaczenie.i]) ?? null
    : null;
  const przes = (b: { i: number }) => (ciag && ciag.i === b.i ? `translate(${ciag.dx2 / 2} ${ciag.dy2 / 2})` : undefined);
  // podczas zmiany rozmiaru rysujemy boisko z nowymi wymiarami
  const boiskaW = rozm
    ? boiska.map((b) => (b.i === rozm.i ? { ...b, geo: boiskoNaRysunku(rozm.nowy, model.bokPlytkiCm, s), dane: rozm.nowy } : b))
    : boiska;
  const zb = zaznaczenie?.rodzaj === 'boisko' ? boiskaW.find((b) => b.i === zaznaczenie.i) : undefined;
  // uchwyty: narożniki i środki krawędzi granicy boiska (kolejność punktów granicy: x1y1, x2y1, x2y2, x1y2)
  const UCHWYTY_NAROZA: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const uchwyty = zb && trybBoisk && !ciag && !zb.dane.zablokowane
    ? zb.geo.granica.flatMap((p, k) => {
        const q = zb.geo.granica[(k + 1) % 4];
        const [ux, uy] = UCHWYTY_NAROZA[k], [vx, vy] = UCHWYTY_NAROZA[(k + 1) % 4];
        return [
          { x: p[0], y: p[1], ux, uy },
          { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, ux: ux === vx ? ux : 0, uy: uy === vy ? uy : 0 },
        ];
      })
    : [];
  const pxNaPlytke = () => (svg.current ? Math.max(vb.w / svg.current.clientWidth, vb.h / svg.current.clientHeight) : 0.1);
  const zaznBoisko = zb?.geo.granica;
  const trafione = (x: number, y: number) => {
    for (let k = boiska.length - 1; k >= 0; k--) {
      if (boiska[k].dane.zablokowane) continue; // zablokowanego boiska nie da się złapać
      const g = boiska[k].geo.granica;
      const xs = g.map((p) => p[0]), ys = g.map((p) => p[1]);
      if (x >= Math.min(...xs) && x <= Math.max(...xs) && y >= Math.min(...ys) && y <= Math.max(...ys)) return boiska[k].i;
    }
    return null;
  };
  const lw = SZEROKOSC_LINII / model.bokPlytkiCm; // szerokość linii w płytkach
  const pts = (p: Pkt[]) => p.map(([x, y]) => `${x},${y}`).join(' ');

  return (
    <>
    <svg
      ref={svg}
      className={`rzut ${rysuje ? 'rysuje' : ''} ${chwyt || ciag ? 'chwyt' : ''} ${trybBoisk && !spacja ? 'boiska' : ''}`}
      viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      preserveAspectRatio="xMidYMid meet"
      onWheel={(ev) => { const p = wPlytkach(ev as unknown as React.PointerEvent); powieksz(ev.deltaY > 0 ? 1.2 : 1 / 1.2, { x: p.fx, y: p.fy }); }}
      onPointerDown={(ev) => {
        (ev.target as Element).setPointerCapture?.(ev.pointerId);
        if (trybBoisk && !spacja) {
          const p = wPlytkach(ev);
          const prog = 9 * pxNaPlytke();
          const u = uchwyty.find((h) => Math.abs(h.x - p.fx) <= prog && Math.abs(h.y - p.fy) <= prog);
          if (u && zb) { setRozm({ i: zb.i, ux: u.ux, uy: u.uy, sx: p.fx, sy: p.fy, nowy: zb.dane }); return; }
          // najpierw zaznaczone boisko (gdy boiska się nakładają), potem najwyższe trafione
          const g = zb?.geo.granica;
          const wZazn = g && !zb!.dane.zablokowane && p.fx >= Math.min(...g.map((q) => q[0])) && p.fx <= Math.max(...g.map((q) => q[0])) && p.fy >= Math.min(...g.map((q) => q[1])) && p.fy <= Math.max(...g.map((q) => q[1]));
          const i = wZazn ? zb!.i : trafione(p.fx, p.fy);
          onWybierzBoisko(i);
          if (i !== null) setCiag({ i, sx: p.fx, sy: p.fy, dx2: 0, dy2: 0 });
          else setChwyt({ cx: ev.clientX, cy: ev.clientY, vb });
          return;
        }
        if (!rysuje || spacja) { setStart(null); setChwyt({ cx: ev.clientX, cy: ev.clientY, vb }); return; }
        const p = wPlytkach(ev); setStart(p); setKursor(p);
      }}
      onPointerMove={(ev) => {
        if (chwyt) {
          const el = svg.current!.getBoundingClientRect();
          const skala = Math.max(chwyt.vb.w / el.width, chwyt.vb.h / el.height);
          setWidok({ ...chwyt.vb, x: chwyt.vb.x - (ev.clientX - chwyt.cx) * skala, y: chwyt.vb.y - (ev.clientY - chwyt.cy) * skala });
          return;
        }
        const p = wPlytkach(ev);
        if (rozm) {
          const pocz = boiska.find((b) => b.i === rozm.i)!.dane;
          setRozm({ ...rozm, nowy: zmienRozmiar(pocz, model.bokPlytkiCm, rozm.ux, rozm.uy, p.fx - rozm.sx, p.fy - rozm.sy, ev.shiftKey) });
          return;
        }
        if (ciag) { setCiag({ ...ciag, dx2: Math.round((p.fx - ciag.sx) * 2), dy2: Math.round((p.fy - ciag.sy) * 2) }); return; }
        setKursor(p);
      }}
      onPointerUp={() => {
        if (podglad && podglad.w > 0 && podglad.h > 0) onNarysuj(podglad);
        if (ciag && (ciag.dx2 || ciag.dy2)) onPrzesunBoisko(ciag.i, ciag.dx2, ciag.dy2);
        if (rozm) onZmienBoisko(rozm.i, rozm.nowy);
        setStart(null); setChwyt(null); setCiag(null); setRozm(null);
      }}
      onPointerLeave={() => !start && setKursor(null)}
    >
      <defs>
        <pattern id="siatka" x={0} y={0} width={1} height={1} patternUnits="userSpaceOnUse">
          <path d="M 1 0 L 0 0 0 1" fill="none" stroke="rgba(0,0,0,.35)" strokeWidth={0.04} />
        </pattern>
        <pattern id="kreski" width={0.6} height={0.6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1={0} y1={0} x2={0} y2={0.6} stroke="#222" strokeWidth={0.12} />
        </pattern>
        <clipPath id="obrysClip">
          {odcinki.map((o, i) => <rect key={i} x={o.x} y={o.y} width={o.w} height={1} />)}
        </clipPath>
      </defs>
      <g shapeRendering="crispEdges">
        {krawedzie.map((k, i) => <rect key={i} {...{ x: k.x, y: k.y, width: k.w, height: k.h }} fill={GRAFIT} />)}
        {narozniki.map((n, i) => <rect key={i} x={n.x} y={n.y} width={e} height={e} fill={GRAFIT} />)}
        {odcinki.map((o, i) => (
          <rect key={i} x={o.x} y={o.y} width={o.w} height={1} fill={kolorEkranu(s.indeksy[o.k])} />
        ))}
      </g>
      {pokazSiatke && (
        <rect x={s.x0} y={s.y0} width={s.w} height={s.h} fill="url(#siatka)" clipPath="url(#obrysClip)" pointerEvents="none" />
      )}
      {logo && <g pointerEvents="none" transform={logo.transform} dangerouslySetInnerHTML={{ __html: logo.html }} />}
      <g pointerEvents="none" strokeLinecap="butt" strokeLinejoin="miter" fill="none">
        {boiskaW.map((b) => (
          <g key={b.i} transform={przes(b)}>
            {b.geo.linie.map((l, j) => {
              const P = l.zamknieta ? 'polygon' : 'polyline';
              if (l.wypelniona) return <polygon key={j} points={pts(l.punkty)} fill={b.kolor} />;
              return <P key={j} points={pts(l.punkty)} stroke={b.kolor} strokeWidth={lw}
                strokeDasharray={l.przerywana ? `${15 / model.bokPlytkiCm} ${15 / model.bokPlytkiCm}` : undefined} />;
            })}
            {b.geo.sprzet.map((s, j) => {
              if (s.typ === 'tablica') return <polyline key={j} points={pts(s.punkty)} stroke="#1b1f1e" strokeWidth={8 / model.bokPlytkiCm} />;
              if (s.typ === 'obrecz') return <polygon key={j} points={pts(s.punkty)} stroke="#e0661b" strokeWidth={4 / model.bokPlytkiCm} />;
              if (s.typ === 'siatka') return <polyline key={j} points={pts(s.punkty)} stroke="#1b1f1e" strokeWidth={3 / model.bokPlytkiCm} strokeDasharray={`${10 / model.bokPlytkiCm} ${8 / model.bokPlytkiCm}`} />;
              if (s.typ === 'slupek') return <polygon key={j} points={pts(s.punkty)} fill="#1b1f1e" />;
              return <polygon key={j} points={pts(s.punkty)} fill="url(#kreski)" stroke="#1b1f1e" strokeWidth={3 / model.bokPlytkiCm} />;
            })}
          </g>
        ))}
      </g>
      {zaznBoisko && zb && (
        <g pointerEvents="none" transform={przes(zb)}>
          <polygon points={pts(zaznBoisko)} className="zaznaczenieTlo slabe" />
          <polygon points={pts(zaznBoisko)} className="zaznaczenie" vectorEffect="non-scaling-stroke" />
        </g>
      )}
      {uchwyty.length > 0 && (
        <g pointerEvents="none">
          {uchwyty.map((h, k) => {
            const r = 4.5 * pxNaPlytke();
            return <rect key={k} x={h.x - r} y={h.y - r} width={2 * r} height={2 * r} className="uchwyt" vectorEffect="non-scaling-stroke" />;
          })}
        </g>
      )}
      {rozm && (
        <text x={zb ? (zb.geo.granica[0][0] + zb.geo.granica[2][0]) / 2 : 0} y={zb ? Math.min(zb.geo.granica[0][1], zb.geo.granica[2][1]) - 12 * pxNaPlytke() : 0}
          className="podpisRozmiaru" textAnchor="middle" fontSize={13 * pxNaPlytke()} strokeWidth={4 * pxNaPlytke()}>
          {(() => {
            const op = opisSportu(rozm.nowy.sport);
            const L = Math.round(rozm.nowy.dlugosc ?? op.dlugosc), S = Math.round(rozm.nowy.szerokosc ?? op.szerokosc);
            return jedenKosz(rozm.nowy.sport) ? `szer. ${S} cm, boczne ${L} cm` : `${L} × ${S} cm`;
          })()}
        </text>
      )}
      {zazn && (
        <g pointerEvents="none">
          <rect x={zazn.x} y={zazn.y} width={zazn.w} height={zazn.h} className="zaznaczenieTlo" />
          <rect x={zazn.x} y={zazn.y} width={zazn.w} height={zazn.h} className="zaznaczenie" vectorEffect="non-scaling-stroke" />
        </g>
      )}
      {podglad && (
        <g pointerEvents="none">
          <rect x={podglad.x} y={podglad.y} width={podglad.w} height={podglad.h} className={`podglad ${narzedzie}`} />
          <text x={podglad.x + podglad.w / 2} y={podglad.y - 0.8} className="podpisPodgladu" textAnchor="middle">
            {podglad.w} × {podglad.h} płytek
          </text>
        </g>
      )}
      {rysuje && kursor && !start && (
        <circle cx={kursor.x} cy={kursor.y} r={0.35} className="celownik" pointerEvents="none" />
      )}
    </svg>
    <div className="powiekszenie">
      <button onClick={() => powieksz(1 / 1.5)} title="Powiększ">+</button>
      <button onClick={() => powieksz(1.5)} title="Pomniejsz">−</button>
      <button onClick={() => setWidok(null)} title="Całe boisko">Całość</button>
    </div>
    </>
  );
}
