// Logo z pliku PDF albo AI (Illustrator zapisuje AI ze zgodnością z PDF) → wektorowy SVG.
// Używamy pdf.js 3.x (SVGGraphics). Worker działa w głównym wątku („fake worker”), bo strona
// jest jednym plikiem i nie może ładować osobnych skryptów.
// EPS nie jest obsługiwany: wymagałby interpretera PostScript (Ghostscript), za dużego dla przeglądarki.

export async function pdfDoSvg(dane: ArrayBuffer): Promise<string> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.js');
  const worker = await import('pdfjs-dist/legacy/build/pdf.worker.js');
  (globalThis as unknown as { pdfjsWorker: unknown }).pdfjsWorker = worker;
  const naglowek = new TextDecoder().decode(new Uint8Array(dane.slice(0, 1024)));
  if (!naglowek.includes('%PDF')) {
    throw new Error('Ten plik nie zawiera danych PDF. Plik AI trzeba zapisać w Illustratorze z opcją „Utwórz plik zgodny z PDF”, albo wyeksportować logo do SVG lub PDF.');
  }
  const doc = await pdfjs.getDocument({ data: new Uint8Array(dane), isEvalSupported: false, fontExtraProperties: true }).promise;
  const strona = await doc.getPage(1);
  const widok = strona.getViewport({ scale: 1 });
  const ops = await strona.getOperatorList();
  const svgGfx = new pdfjs.SVGGraphics(strona.commonObjs, strona.objs);
  svgGfx.embedFonts = true;
  const svg = (await svgGfx.getSVG(ops, widok)) as SVGSVGElement;
  const obszar = await obszarRysunku(strona, widok.width, widok.height);
  przytnij(svg, widok.width, widok.height, obszar);
  // pdf.js tworzy elementy z przedrostkiem „svg:”; zwykły zapis bez przedrostków
  return new XMLSerializer().serializeToString(svg)
    .replace(/<(\/?)svg:/g, '<$1')
    .replace(/xmlns:svg=/g, 'xmlns=');
}

/**
 * Obszar, na którym coś jest narysowane: renderujemy stronę na przezroczyste płótno i szukamy
 * niepustych pikseli. getBBox nie wystarcza, bo pliki AI mają niewidoczne elementy wielkości strony.
 */
async function obszarRysunku(strona: { render: (o: unknown) => { promise: Promise<void> }; getViewport: (o: { scale: number }) => unknown }, w: number, h: number) {
  const skala = 1200 / Math.max(w, h);
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * skala); c.height = Math.ceil(h * skala);
  const ctx = c.getContext('2d')!;
  await strona.render({ canvasContext: ctx, viewport: strona.getViewport({ scale: skala }), background: 'rgba(0,0,0,0)' }).promise;
  const d = ctx.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4;
    // piksel narysowany i nie biały
    if (d[i + 3] > 10 && !(d[i] > 245 && d[i + 1] > 245 && d[i + 2] > 245)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return null;
  return { x: x0 / skala, y: y0 / skala, width: (x1 - x0 + 1) / skala, height: (y1 - y0 + 1) / skala };
}

/** Przycina obszar SVG do rysunku (logo bywa małe na dużej stronie, np. A4). */
function przytnij(svg: SVGSVGElement, w: number, h: number, obszar: { x: number; y: number; width: number; height: number } | null) {
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden';
  host.appendChild(svg);
  document.body.appendChild(host);
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  let bb: { x: number; y: number; width: number; height: number } | null = obszar;
  if (!bb) { try { bb = svg.getBBox(); } catch { bb = null; } }
  host.remove();
  if (!bb || bb.width <= 0 || bb.height <= 0) return;
  const m = Math.max(bb.width, bb.height) * 0.01;
  svg.setAttribute('viewBox', `${bb.x - m} ${bb.y - m} ${bb.width + 2 * m} ${bb.height + 2 * m}`);
  svg.setAttribute('width', String(bb.width + 2 * m));
  svg.setAttribute('height', String(bb.height + 2 * m));
}
