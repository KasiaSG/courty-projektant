// Wczytywanie list zasobów z programu magazynowego (kolumny: L.P, Kod, Nazwa).
// Działa w przeglądarce i w Node (ExcelJS przyjmuje ArrayBuffer).
import ExcelJS from 'exceljs';
import type { WierszMagazynowy } from './katalog';

const WZOR_INDEKSU = /^M-\d{2}-\d{3}-\d{3}$/;

export async function wczytajListeZasobow(dane: ArrayBuffer): Promise<WierszMagazynowy[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(dane);
  const wynik: WierszMagazynowy[] = [];
  wb.eachSheet((ws) => {
    ws.eachRow((row) => {
      const komorki = (row.values as unknown[]).map((v) => (v == null ? '' : String(v).trim()));
      const i = komorki.findIndex((v) => WZOR_INDEKSU.test(v));
      if (i < 0) return;
      const nazwa = (komorki[i + 1] ?? '').replace(/^\*/, '').trim();
      wynik.push({ indeks: komorki[i], nazwaMagazynowa: nazwa });
    });
  });
  return wynik;
}
