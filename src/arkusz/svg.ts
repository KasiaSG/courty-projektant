// Osadzanie zewnętrznego SVG (logo) w arkuszu: oczyszczamy z elementów aktywnych
// (skrypty, obiekty obce, zdarzenia, odnośniki zewnętrzne) i przesuwamy zawartość do (0,0).
export interface OsadzoneSvg {
  html: string; // zawartość do wstawienia w <g>
  w: number; // szerokość w jednostkach viewBox
  h: number;
}

const ZAKAZANE = ['script', 'foreignObject', 'iframe', 'object', 'embed', 'audio', 'video', 'animate', 'set', 'animateTransform', 'animateMotion'];

export function osadzSvg(tekst: string): OsadzoneSvg {
  const doc = new DOMParser().parseFromString(tekst, 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.localName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error('To nie jest poprawny plik SVG.');
  for (const t of ZAKAZANE) for (const el of [...svg.getElementsByTagName(t)]) el.remove();
  for (const el of [svg, ...svg.querySelectorAll('*')]) {
    for (const at of [...el.attributes]) {
      const n = at.name.toLowerCase();
      if (n.startsWith('on')) el.removeAttribute(at.name);
      if ((n === 'href' || n === 'xlink:href') && !at.value.startsWith('#') && !at.value.startsWith('data:image/')) el.removeAttribute(at.name);
    }
  }
  let vb = (svg.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number);
  if (vb.length !== 4 || vb.some((v) => !Number.isFinite(v))) {
    const w = parseFloat(svg.getAttribute('width') ?? '100'), h = parseFloat(svg.getAttribute('height') ?? '100');
    vb = [0, 0, w || 100, h || 100];
  }
  const [x, y, w, h] = vb;
  const html = `<g transform="translate(${-x} ${-y})">${svg.innerHTML}</g>`;
  return { html, w, h };
}

/** Położenie logo na rysunku (jednostka = płytka): transformacja dla <g> i prostokąt zajmowany na nawierzchni. */
export function polozenieLogo(l: { x2: number; y2: number; szerokoscCm: number; obrot: number }, o: OsadzoneSvg, bokCm: number) {
  const sz = l.szerokoscCm / bokCm; // szerokość w płytkach
  const k = sz / o.w;
  const wys = o.h * k;
  const cx = l.x2 / 2, cy = l.y2 / 2;
  const transform = `translate(${cx} ${cy}) rotate(${l.obrot}) translate(${-sz / 2} ${-wys / 2}) scale(${k})`;
  const pion = l.obrot === 90 || l.obrot === 270;
  const bw = pion ? wys : sz, bh = pion ? sz : wys;
  return { transform, x1: cx - bw / 2, y1: cy - bh / 2, x2: cx + bw / 2, y2: cy + bh / 2, wysCm: wys * bokCm };
}
