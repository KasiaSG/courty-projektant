// Eksport arkusza do PDF (wektorowo, jsPDF + svg2pdf) i zestawienia do Excela (ExcelJS).
import ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import { svg2pdf } from 'svg2pdf.js';
import zwykla from './czcionki/DejaVuSansCondensed.ttf?inline';
import gruba from './czcionki/DejaVuSansCondensed-Bold.ttf?inline';
import type { Zestawienie } from '../calc/zestawienie';
import { CZCIONKA } from './Arkusz';

const base64 = (dataUrl: string) => dataUrl.slice(dataUrl.indexOf(',') + 1);

/** PDF z arkusza SVG (wymiary w mm z atrybutu viewBox). */
export async function arkuszDoPdf(svg: SVGSVGElement): Promise<Blob> {
  const [, , W, H] = svg.getAttribute('viewBox')!.split(' ').map(Number);
  const doc = new jsPDF({ orientation: W > H ? 'landscape' : 'portrait', unit: 'mm', format: [W, H], compress: true });
  doc.addFileToVFS('DejaVu.ttf', base64(zwykla));
  doc.addFont('DejaVu.ttf', CZCIONKA, 'normal');
  doc.addFileToVFS('DejaVu-Bold.ttf', base64(gruba));
  doc.addFont('DejaVu-Bold.ttf', CZCIONKA, 'bold');
  doc.setFont(CZCIONKA, 'normal');
  await svg2pdf(svg, doc, { x: 0, y: 0, width: W, height: H });
  return doc.output('blob');
}

export interface DaneWydania {
  tytul: string; // „Plan boiska 34.5x31 Warszawa”
  model: string; // „Courty 2”
  wersja?: number;
  nrRysunku?: string;
  inwestor?: string;
  adresBudowy?: string;
  wystawil?: string;
  firma: { nazwa: string; adres: string };
}

const CIENKA = { style: 'thin' as const, color: { argb: 'FF7F7F7F' } };
const RAMKA = { top: CIENKA, left: CIENKA, bottom: CIENKA, right: CIENKA };

/**
 * Excel jako dokument wydania z magazynu (do druku na A4): dane projektu, tabela pozycji z kolumnami
 * „Wydano” i „Uwagi” do wypełnienia przez magazyn, sumy, miejsca na podpisy. Drugi arkusz „Dane”
 * ma same kolumny indeks, nazwa, kolor, ilość, jednostka (do kopiowania lub importu).
 */
export async function zestawienieDoExcela(z: Zestawienie, d: DaneWydania): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.title = `Wydanie z magazynu – ${d.tytul}`;
  const ws = wb.addWorksheet('Wydanie z magazynu', {
    pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0,
      margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.3, footer: 0.3 } },
    headerFooter: { oddFooter: '&L&8' + d.tytul + '&R&8Strona &P z &N' },
    views: [{ showGridLines: false }],
  });
  ws.columns = [
    { key: 'lp', width: 5 }, { key: 'indeks', width: 15 }, { key: 'nazwa', width: 40 }, { key: 'kolor', width: 24 },
    { key: 'ilosc', width: 10 }, { key: 'jm', width: 6 }, { key: 'wydano', width: 10 }, { key: 'uwagi', width: 20 },
  ];
  const ostatnia = 'H';
  const scal = (r: number, od = 'A', doo = ostatnia) => ws.mergeCells(`${od}${r}:${doo}${r}`);

  // nagłówek
  ws.getCell('A1').value = d.firma.nazwa;
  ws.getCell('A1').font = { bold: true, size: 14 };
  ws.getCell('A2').value = d.firma.adres;
  ws.getCell('A2').font = { size: 9, color: { argb: 'FF555555' } };
  ws.getCell('F1').value = 'Data wystawienia:';
  ws.getCell('F1').alignment = { horizontal: 'right' };
  ws.getCell('G1').value = new Date();
  ws.getCell('G1').numFmt = 'dd.mm.yyyy';
  ws.mergeCells('G1:H1');
  ws.getCell('F2').value = 'Nr dokumentu:';
  ws.getCell('F2').alignment = { horizontal: 'right' };
  ws.mergeCells('G2:H2');
  ws.getCell('G2').border = { bottom: CIENKA };

  ws.getCell('A4').value = 'ZLECENIE WYDANIA MATERIAŁU Z MAGAZYNU';
  ws.getCell('A4').font = { bold: true, size: 14 };
  ws.getCell('A4').alignment = { horizontal: 'center' };
  scal(4);

  const info: [string, string][] = [
    ['Projekt:', `${d.tytul} (${d.model}, wersja ${d.wersja ?? 1})`],
    ['Nr rysunku:', d.nrRysunku ?? ''],
    ['Inwestor:', d.inwestor ?? ''],
    ['Adres budowy:', d.adresBudowy ?? ''],
    ['Wystawił:', d.wystawil ?? ''],
  ];
  let r = 6;
  for (const [e, w] of info) {
    ws.getCell(`A${r}`).value = e;
    ws.getCell(`A${r}`).font = { bold: true, size: 10 };
    ws.mergeCells(`A${r}:B${r}`);
    ws.getCell(`C${r}`).value = w;
    ws.mergeCells(`C${r}:${ostatnia}${r}`);
    ws.getCell(`C${r}`).border = { bottom: CIENKA };
    r++;
  }

  // tabela pozycji
  r++;
  const naglowek = r;
  const tytuly = ['Lp.', 'Indeks towaru', 'Nazwa', 'Kolor', 'Ilość', 'J.m.', 'Wydano', 'Uwagi'];
  tytuly.forEach((t, i) => {
    const c = ws.getCell(r, i + 1);
    c.value = t;
    c.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F5F8B' } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.border = RAMKA;
  });
  ws.getRow(r).height = 20;
  ws.pageSetup.printTitlesRow = `${r}:${r}`;
  r++;
  const plytki = z.pozycje.filter((q) => q.rodzaj === 'plytka');
  const reszta = z.pozycje.filter((q) => q.rodzaj !== 'plytka');
  let lp = 1;
  const pozycja = (q: (typeof z.pozycje)[number]) => {
    const row = ws.getRow(r);
    row.values = [lp++, q.indeks, q.nazwa, q.kolor, q.ilosc, q.jednostka, '', ''];
    row.eachCell({ includeEmpty: true }, (c, n) => {
      if (n > 8) return;
      c.border = RAMKA;
      c.font = { size: 10 };
      c.alignment = { vertical: 'middle', horizontal: n === 1 || n === 6 ? 'center' : n === 5 ? 'right' : 'left', wrapText: n === 3 || n === 4 };
    });
    row.getCell(5).numFmt = '#,##0';
    row.getCell(5).font = { size: 10, bold: true };
    row.height = 18;
    r++;
  };
  const p1 = r;
  plytki.forEach(pozycja);
  const p2 = r - 1;
  const suma = (etykieta: string, formula: string, wynik: number) => {
    ws.getCell(`C${r}`).value = etykieta;
    ws.getCell(`C${r}`).font = { bold: true, size: 10 };
    ws.mergeCells(`C${r}:D${r}`);
    ws.getCell(`E${r}`).value = { formula, result: wynik };
    ws.getCell(`E${r}`).numFmt = '#,##0';
    ws.getCell(`E${r}`).font = { bold: true, size: 10 };
    ws.getCell(`F${r}`).value = 'szt.';
    ws.getCell(`F${r}`).alignment = { horizontal: 'center' };
    for (const k of ['C', 'E', 'F']) ws.getCell(`${k}${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2F5' } };
    r++;
  };
  if (plytki.length) suma('Płytki razem', `SUM(E${p1}:E${p2})`, z.plytkiRazem);
  const o1 = r;
  reszta.forEach(pozycja);
  const obrz = reszta.filter((q) => q.rodzaj === 'obrzeze');
  if (obrz.length === 2) suma('Obrzeża razem (męskie + żeńskie)', `SUM(E${o1}:E${o1 + 1})`, obrz[0].ilosc + obrz[1].ilosc);

  r++;
  ws.getCell(`A${r}`).value = 'Ilości dokładnie z projektu, bez zapasu. Kolumnę „Wydano” wypełnia magazyn.';
  ws.getCell(`A${r}`).font = { italic: true, size: 9, color: { argb: 'FF555555' } };
  scal(r);

  // podpisy
  r += 4;
  const podpisy: [string, string, string][] = [['A', 'C', 'Wystawił'], ['D', 'E', 'Wydał (magazyn)'], ['F', 'H', 'Odebrał (ekipa montażowa)']];
  for (const [od, doo, t] of podpisy) {
    ws.mergeCells(`${od}${r}:${doo}${r}`);
    ws.getCell(`${od}${r}`).border = { top: CIENKA };
    ws.getCell(`${od}${r}`).value = `${t}\ndata i podpis`;
    ws.getCell(`${od}${r}`).alignment = { horizontal: 'center', vertical: 'top', wrapText: true };
    ws.getCell(`${od}${r}`).font = { size: 9, color: { argb: 'FF555555' } };
  }
  ws.getRow(r).height = 28;
  ws.pageSetup.printArea = `A1:${ostatnia}${r}`;

  // arkusz z samymi danymi
  const dane = wb.addWorksheet('Dane');
  dane.columns = [
    { header: 'Indeks towaru', key: 'indeks', width: 16 },
    { header: 'Nazwa', key: 'nazwa', width: 46 },
    { header: 'Kolor', key: 'kolor', width: 26 },
    { header: 'Ilość', key: 'ilosc', width: 10 },
    { header: 'Jednostka', key: 'jednostka', width: 11 },
  ];
  dane.getRow(1).font = { bold: true };
  for (const q of z.pozycje) dane.addRow({ indeks: q.indeks, nazwa: q.nazwa, kolor: q.kolor, ilosc: q.ilosc, jednostka: q.jednostka });

  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
