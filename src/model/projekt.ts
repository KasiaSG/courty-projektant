// Model projektu. Wszystkie położenia i rozmiary w całych płytkach.
// Oś x w prawo, oś y w dół, (0,0) = lewy górny róg siatki.

export interface ProstokatPlytek {
  x: number;
  y: number;
  w: number; // liczba płytek w poziomie
  h: number; // liczba płytek w pionie
}

/** Obrys budujemy kolejnymi operacjami: dodaj prostokąt / odejmij prostokąt.
 *  Pierwsza operacja „dodaj” to główny prostokąt boiska (z niego liczony jest wymiar w tytule). */
export interface OperacjaObrysu extends ProstokatPlytek {
  tryb: 'dodaj' | 'odejmij';
  /** Kolor płytek dodanego pola (np. występu). Brak = kolor tła. Główny prostokąt ma zawsze kolor tła. */
  indeks?: string;
}

/** Strefa koloru: prostokąt płytek w jednym kolorze. Późniejsze strefy przykrywają wcześniejsze. */
export interface Strefa extends ProstokatPlytek {
  indeks: string; // indeks magazynowy koloru płytki
  opis?: string; // np. „pole gry”, „pole trzech sekund”
}

/** Boisko (szablon linii jednego sportu) położone na nawierzchni. */
export interface Boisko {
  sport: import('../sporty/szablony').SportId;
  /** Środek boiska w pół-płytkach (parzyste = łączenie płytek, nieparzyste = środek płytki). */
  x2: number;
  y2: number;
  /** Obrót w stopniach; 0 = długość boiska wzdłuż osi x rysunku. */
  obrot: 0 | 90 | 180 | 270;
  farba: string; // id farby z konfiguracji albo z farbyWlasne
  dlugosc?: number; // cm, gdy boisko zmniejszone
  szerokosc?: number;
  slupki?: number; // odległość słupków od linii bocznej, cm
  /** Zablokowane boisko: nie da się go złapać, przesunąć, zmienić rozmiaru ani ustawień linii. */
  zablokowane?: boolean;
  /** Bez linii i koła środkowego (przełącznik). */
  bezSrodka?: boolean;
  ukryte?: boolean;
}

export interface FarbaWlasna {
  id: string;
  nazwa: string;
  ekran: string;
}

/** Logo inwestora malowane z szablonu na nawierzchni. */
export interface LogoInwestora {
  nazwa: string; // nazwa pliku
  svg: string; // treść pliku SVG (oczyszczana przy rysowaniu)
  x2: number; // środek w pół-płytkach
  y2: number;
  szerokoscCm: number;
  obrot: 0 | 90 | 180 | 270;
}

/** Dane arkusza (tabelka rysunkowa i ustawienia wydruku). Wszystkie pola opcjonalne. */
export interface DaneArkusza {
  orientacja?: 'pozioma' | 'pionowa';
  wersja?: number; // „Courty 2 - wersja N” w lewym górnym rogu
  miejscowosc?: string; // do tytułu „Plan boiska 34.5x31 Warszawa”
  podtytul?: string; // np. „RZUT POGLĄDOWY”, „PLAN ROZMIESZCZENIA BOISK”
  inwestor?: string;
  adresBudowy?: string;
  przedmiot?: string;
  autor?: string;
  data?: string; // tekst, np. 11.12.2026
  nrRysunku?: string;
  historia?: { wersja: string; data: string; opis: string }[];
  /** Na arkuszu drugi widok rzutu bez siatki płytek (dla inwestora). */
  widokBezSiatki?: boolean;
}

export interface Projekt {
  modelId: string;
  kolorTla: string; // indeks koloru płytek poza strefami
  obrys: OperacjaObrysu[];
  strefy: Strefa[];
  /** Dla indeksów „na zamówienie”: kolor wpisany przez projektanta. */
  koloryWlasne?: Record<string, { kolor: string; ral: string | null; ekran: string }>;
  boiska?: Boisko[];
  farbyWlasne?: FarbaWlasna[];
  arkusz?: DaneArkusza;
  logo?: LogoInwestora;
}
