// Katalog materiałów: łączy wiersze z plików xlsx programu magazynowego
// z plikiem konfiguracja.json. Nowe kolory dodaje się w danych, nie w kodzie.

export interface WierszMagazynowy {
  indeks: string;
  nazwaMagazynowa: string;
}

export interface ModelPlytki {
  id: string;
  nazwa: string; // "Courty 2"
  skrot: string; // "C2"
  bokPlytkiCm: number;
  obrzezeCm: number;
  prefiksIndeksu: string;
  obrzezeMeskie: string;
  obrzezeZenskie: string;
  naroznik: string;
  nazwaBezRal?: boolean; // Courty Flex: w Excelu sama nazwa koloru
}

export interface KolorPlytki {
  indeks: string;
  modelId: string;
  kolor: string; // nazwa koloru na arkusz i do Excela
  ral: string | null;
  ekran: string; // kolor na rysunku (#RRGGBB)
  nazwaMagazynowa: string;
  naZamowienie: boolean; // pozycja „bez RAL” = dowolny kolor na zamówienie
}

export interface Farba {
  id: string;
  nazwa: string;
  ekran: string;
}

export interface DaneFirmy {
  nazwa: string;
  adres: string;
  klauzula: string;
}

export interface Konfiguracja {
  modele: ModelPlytki[];
  firma?: DaneFirmy;
  kolorObrzezy: string;
  pomijaneIndeksy: string[];
  pomijanePrefiksy: string[];
  indeksyNaZamowienie: string[];
  kolory: Record<string, { kolor: string; ral: string | null; ekran: string }>;
  farby: Farba[];
}

export interface Katalog {
  modele: ModelPlytki[];
  firma: DaneFirmy;
  kolory: KolorPlytki[];
  farby: Farba[];
  kolorObrzezy: string;
  obrzezaMagazynowe: Map<string, string>; // indeks -> nazwa magazynowa
  ostrzezenia: string[];
}

const KOLOR_DOMYSLNY = '#C8C8C8';

/** Wycina kolor i RAL z nazwy magazynowej, gdy indeksu nie ma w konfiguracji. */
export function kolorZNazwyMagazynowej(nazwa: string): { kolor: string; ral: string | null } {
  const poWymiarze = nazwa.replace(/^.*?\d+x\d+\s*/, '').trim();
  const ral = /RAL\s*(\d{4})/i.exec(poWymiarze);
  const kolor = poWymiarze.replace(/RAL.*$/i, '').replace(/\s+/g, ' ').trim();
  return { kolor: kolor || poWymiarze, ral: ral ? ral[1] : null };
}

export function zbudujKatalog(
  plytki: WierszMagazynowy[],
  obrzeza: WierszMagazynowy[],
  konf: Konfiguracja,
): Katalog {
  const ostrzezenia: string[] = [];
  const kolory: KolorPlytki[] = [];
  const pomin = (indeks: string) =>
    konf.pomijaneIndeksy.includes(indeks) || konf.pomijanePrefiksy.some((p) => indeks.startsWith(p));

  for (const w of plytki) {
    if (pomin(w.indeks)) continue;
    const model = konf.modele.find((m) => w.indeks.startsWith(m.prefiksIndeksu));
    if (!model) {
      ostrzezenia.push(`Indeks ${w.indeks} nie pasuje do żadnego modelu płytek – pominięty.`);
      continue;
    }
    const naZamowienie = konf.indeksyNaZamowienie.includes(w.indeks);
    const auto = kolorZNazwyMagazynowej(w.nazwaMagazynowa);
    // Brak wpisu dla indeksu: bierzemy nazwę koloru i kolor ekranowy z innego indeksu o tym samym RAL
    // (np. nowe kolory Courty Basic = paleta Courty 2). Dzięki temu nowy wiersz w pliku z indeksami
    // wystarczy, bez zmian w konfiguracji.
    const z = konf.kolory[w.indeks] ?? (auto.ral ? Object.values(konf.kolory).find((k) => k.ral === auto.ral) : undefined);
    if (!z && !naZamowienie) {
      ostrzezenia.push(`Indeks ${w.indeks} nie ma wpisu w konfiguracji – nazwa koloru z programu magazynowego, kolor ekranowy szary.`);
    }
    kolory.push({
      indeks: w.indeks,
      modelId: model.id,
      kolor: naZamowienie ? 'na zamówienie' : (z?.kolor ?? auto.kolor),
      ral: naZamowienie ? null : (z ? z.ral : auto.ral),
      ekran: z?.ekran ?? KOLOR_DOMYSLNY,
      nazwaMagazynowa: w.nazwaMagazynowa,
      naZamowienie,
    });
  }

  const obrzezaMagazynowe = new Map(obrzeza.map((w) => [w.indeks, w.nazwaMagazynowa]));
  for (const m of konf.modele) {
    for (const ind of [m.obrzezeMeskie, m.obrzezeZenskie, m.naroznik]) {
      if (!obrzezaMagazynowe.has(ind)) ostrzezenia.push(`Brak indeksu ${ind} (${m.nazwa}) w pliku obrzeży.`);
    }
    if (!kolory.some((k) => k.modelId === m.id)) ostrzezenia.push(`Model ${m.nazwa} nie ma żadnego koloru z indeksem.`);
  }

  return { modele: konf.modele, firma: konf.firma ?? { nazwa: '', adres: '', klauzula: '' }, kolory, farby: konf.farby, kolorObrzezy: konf.kolorObrzezy, obrzezaMagazynowe, ostrzezenia };
}

export function kolorySerii(kat: Katalog, modelId: string): KolorPlytki[] {
  return kat.kolory.filter((k) => k.modelId === modelId);
}

/** Kolor na zamówienie wpisany przez projektanta w projekcie. */
export interface KolorWlasny {
  kolor: string;
  ral: string | null;
  ekran: string;
}

/** Nazwa do Excela, np. „Courty 2 szary RAL 7040”, „Courty Flex niebieski”. */
export function nazwaPlytkiExcel(model: ModelPlytki, k: KolorPlytki, wlasny?: KolorWlasny): string {
  if (k.naZamowienie) {
    const kol = wlasny?.kolor ?? 'kolor do ustalenia';
    const ral = wlasny?.ral ? ` RAL ${wlasny.ral}` : '';
    return `${model.nazwa} ${kol}${ral} (na zamówienie)`;
  }
  if (model.nazwaBezRal || !k.ral) return `${model.nazwa} ${k.kolor}`;
  return `${model.nazwa} ${k.kolor} RAL ${k.ral}`;
}

/** Kolumna „kolor” w Excelu, np. „szary RAL 7040”. */
export function opisKoloruExcel(model: ModelPlytki, k: KolorPlytki, wlasny?: KolorWlasny): string {
  if (k.naZamowienie) {
    const kol = wlasny?.kolor ?? 'do ustalenia';
    return wlasny?.ral ? `${kol} RAL ${wlasny.ral}` : kol;
  }
  return model.nazwaBezRal || !k.ral ? k.kolor : `${k.kolor} RAL ${k.ral}`;
}
