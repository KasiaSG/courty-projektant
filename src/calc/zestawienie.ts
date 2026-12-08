// Zestawienie materiałów do arkusza i do Excela: indeks, nazwa, kolor, ilość, jednostka.
import { nazwaPlytkiExcel, opisKoloruExcel, type Katalog } from '../catalog/katalog';
import type { Projekt } from '../model/projekt';
import { policzIlosci, zbudujSiatke, type Ilosci } from './siatka';

export interface PozycjaZestawienia {
  indeks: string;
  nazwa: string;
  kolor: string;
  ilosc: number;
  jednostka: string;
  rodzaj: 'plytka' | 'obrzeze' | 'naroznik';
  ekran?: string;
}

export interface Zestawienie {
  pozycje: PozycjaZestawienia[];
  plytkiRazem: number;
  ilosci: Ilosci;
  ostrzezenia: string[];
}

export function zestawienie(p: Projekt, kat: Katalog): Zestawienie {
  const model = kat.modele.find((m) => m.id === p.modelId);
  if (!model) throw new Error(`Nieznany model płytek: ${p.modelId}`);
  const ilosci = policzIlosci(zbudujSiatke(p));
  const ostrzezenia = [...ilosci.ostrzezenia];
  const pozycje: PozycjaZestawienia[] = [];

  for (const [indeks, ilosc] of ilosci.plytkiWgIndeksu) {
    const k = kat.kolory.find((c) => c.indeks === indeks);
    if (!k || k.modelId !== model.id) {
      ostrzezenia.push(`Kolor ${indeks} nie ma indeksu dla modelu ${model.nazwa}.`);
      continue;
    }
    const wlasny = p.koloryWlasne?.[indeks];
    if (k.naZamowienie && !wlasny) ostrzezenia.push(`Kolor na zamówienie (${indeks}) nie ma wpisanej nazwy i RAL.`);
    pozycje.push({
      indeks, ilosc, jednostka: 'szt.', rodzaj: 'plytka',
      nazwa: nazwaPlytkiExcel(model, k, wlasny),
      kolor: opisKoloruExcel(model, k, wlasny),
      ekran: wlasny?.ekran ?? k.ekran,
    });
  }
  pozycje.sort((a, b) => b.ilosc - a.ilosc);

  const ko = kat.kolorObrzezy; // „grafitowy”
  const kz = ko.replace(/y$/, 'e'); // „grafitowe”
  pozycje.push(
    { indeks: model.obrzezeMeskie, nazwa: `Obrzeże męskie ${model.nazwa} ${kz}`, kolor: ko, ilosc: ilosci.obrzezaMeskie, jednostka: 'szt.', rodzaj: 'obrzeze' },
    { indeks: model.obrzezeZenskie, nazwa: `Obrzeże żeńskie ${model.nazwa} ${kz}`, kolor: ko, ilosc: ilosci.obrzezaZenskie, jednostka: 'szt.', rodzaj: 'obrzeze' },
    { indeks: model.naroznik, nazwa: `Narożnik ${model.nazwa} ${ko}`, kolor: ko, ilosc: ilosci.narozniki, jednostka: 'szt.', rodzaj: 'naroznik' },
  );
  return { pozycje, plytkiRazem: ilosci.plytkiRazem, ilosci, ostrzezenia };
}
