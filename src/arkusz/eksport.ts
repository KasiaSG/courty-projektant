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

/** Excel z zestawieniem: indeks towaru, nazwa, kolor, ilość, jednostka. */
export async function zestawienieDoExcela(z: Zestawienie, tytul: string): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Zestawienie');
  ws.columns = [
    { header: 'Indeks towaru', key: 'indeks', width: 16 },
    { header: 'Nazwa', key: 'nazwa', width: 46 },
    { header: 'Kolor', key: 'kolor', width: 26 },
    { header: 'Ilość', key: 'ilosc', width: 10 },
    { header: 'Jednostka', key: 'jednostka', width: 11 },
  ];
  ws.getRow(1).font = { bold: true };
  for (const q of z.pozycje) ws.addRow({ indeks: q.indeks, nazwa: q.nazwa, kolor: q.kolor, ilosc: q.ilosc, jednostka: q.jednostka });
  ws.getColumn('ilosc').numFmt = '#,##0';
  wb.title = tytul;
  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
