// Szablony linii boisk wg przepisów, dopasowane do siatki płytek.
//
// Układ lokalny boiska: początek w środku boiska, oś x wzdłuż długości, oś y wzdłuż szerokości,
// jednostka: cm. Każda współrzędna to OŚ linii (linia ma 5 cm szerokości).
//
// Dopasowanie do siatki (ustalenia 8.12.2026):
// - środek boiska leży na łączeniu płytek albo na środku płytki (położenie w pół-płytkach),
// - każda linia prosta jest przesuwana do najbliższego łączenia albo środka płytki,
//   symetrycznie względem osi boiska, czyli jej odległość od osi zaokrąglamy do pół płytki
//   (przesunięcie maks. ćwierć płytki, 6,4 cm dla C1/C2),
// - łuki i okręgi: środek dopasowany tak samo, promień wg przepisów.

export const SZEROKOSC_LINII = 5; // cm

export type Pkt = [number, number];

export type Linia =
  | {
      typ: 'odcinek'; a: Pkt; b: Pkt; przerywana?: boolean; koncowaKosza?: boolean;
      granicaBoiska?: boolean; // linia boczna/końcowa (pomijana, gdy boisko kończy się na krawędzi nawierzchni)
      srodkowa?: boolean; // linia środkowa (przełącznik)
      poza?: boolean; // celowo poza boiskiem (np. linie zmian) – nie przycinamy
    }
  | { typ: 'luk'; c: Pkt; r: number; od: number; do: number; przerywana?: boolean } // kąty w stopniach
  | { typ: 'okrag'; c: Pkt; r: number; srodkowa?: boolean }
  | { typ: 'pole'; x1: number; x2: number; y1: number; y2: number }; // zamalowany prostokąt (np. strefa neutralna)

export type Sprzet =
  | { typ: 'tablica'; a: Pkt; b: Pkt } // tablica kosza (rzut)
  | { typ: 'obrecz'; c: Pkt; r: number }
  | { typ: 'bramka'; x1: number; x2: number; y1: number; y2: number } // prostokąt kreskowany
  | { typ: 'slupek'; c: Pkt; bok: number }
  | { typ: 'siatka'; a: Pkt; b: Pkt };

export type SportId = 'koszykowka' | 'kosz' | 'kosz3x3' | 'siatkowka' | 'reczna' | 'tenis' | 'badminton' | 'pickleball';

/**
 * Wymiar kontrolny linii (na arkuszu, w cm bez płytek, jak na wzorach: 490, 580, R675).
 * odl: odległość między punktami a i b (osie linii) + dodaj (np. 5 cm, gdy mierzymy po zewnętrznych krawędziach);
 * linia wymiarowa odsunięta o „odsun” cm w stronę wektora (b − a) obróconego o −90°. promien: od środka c do łuku pod kątem „kat”.
 */
export type WymiarKontrolny =
  | { typ: 'odl'; a: Pkt; b: Pkt; dodaj: number; odsun: number }
  | { typ: 'promien'; c: Pkt; r: number; kat: number };

export interface Szablon {
  wymiary: WymiarKontrolny[];
  linie: Linia[];
  sprzet: Sprzet[];
  /** Obrys boiska (zewnętrzne krawędzie linii ograniczających) do zaznaczania i wymiarów. */
  granica: { x1: number; x2: number; y1: number; y2: number };
  /** Ostrzeżenia, gdy elementy wg przepisów nie mieszczą się w boisku. */
  ostrzezenia: string[];
}

/** Ramka przycinania: osie linii ograniczających (linie wewnętrzne nie wychodzą poza nią). */
type Ramka = { x1: number; x2: number; y1: number; y2: number };

export interface OpcjeSzablonu {
  dlugosc?: number;
  szerokosc?: number;
  slupki?: number;
  /** Bez linii i koła środkowego (przełącznik w karcie boiska). */
  bezSrodka?: boolean;
}

export interface OpisSportu {
  id: SportId;
  nazwa: string;
  /** Wymiary przepisowe pola gry w cm (długość × szerokość). */
  dlugosc: number;
  szerokosc: number;
  /** Czy długość i szerokość można zmienić (zmniejszone boisko). */
  zmiennyWymiar: boolean;
  przepisy: string;
}

export const SPORTY: OpisSportu[] = [
  { id: 'koszykowka', nazwa: 'Koszykówka – pełne boisko', dlugosc: 2800, szerokosc: 1500, zmiennyWymiar: true, przepisy: 'FIBA: 28 × 15 m mierzone do wewnętrznej krawędzi linii ograniczających, łuk 6,75 m, pole 4,90 × 5,80 m' },
  { id: 'kosz', nazwa: 'Kosz – strefa pod koszem (dodatkowy kosz)', dlugosc: 0, szerokosc: 1500, zmiennyWymiar: true, przepisy: 'FIBA: pole 4,90 × 5,80 m, łuk 6,75 m. Linia końcowa nie jest malowana, gdy pokrywa się z linią innego boiska. Szerokość = długość linii końcowej (proste łuku 0,90 m od jej końców); boczne = linie boczne od linii końcowej, 0 = bez linii bocznych' },
  { id: 'kosz3x3', nazwa: 'Koszykówka 3x3 (jeden kosz)', dlugosc: 1100, szerokosc: 1500, zmiennyWymiar: true, przepisy: 'FIBA 3x3: 15 × 11 m, pole 4,90 × 5,80 m, łuk 6,75 m; linia końcowa malowana' },
  { id: 'siatkowka', nazwa: 'Siatkówka', dlugosc: 1800, szerokosc: 900, zmiennyWymiar: true, przepisy: 'FIVB: 18 × 9 m z liniami, linie ataku 3 m od osi linii środkowej' },
  { id: 'reczna', nazwa: 'Piłka ręczna', dlugosc: 4000, szerokosc: 2000, zmiennyWymiar: true, przepisy: 'IHF: 40 × 20 m, pole bramkowe 6 m, linia rzutów wolnych 9 m (przerywana), linia 7 m, linia 4 m' },
  { id: 'tenis', nazwa: 'Tenis', dlugosc: 2377, szerokosc: 1097, zmiennyWymiar: true, przepisy: 'ITF: 23,77 × 10,97 m (deblowy), 8,23 m (singlowy), linie serwisowe 6,40 m od siatki' },
  { id: 'badminton', nazwa: 'Badminton', dlugosc: 1340, szerokosc: 610, zmiennyWymiar: true, przepisy: 'BWF: 13,40 × 6,10 m (deblowy), 5,18 m (singlowy), krótka linia serwisu 1,98 m, długa (debel) 0,76 m od linii końcowej' },
  { id: 'pickleball', nazwa: 'Pickleball', dlugosc: 1341, szerokosc: 610, zmiennyWymiar: true, przepisy: 'USA Pickleball: 44 × 20 ft (13,41 × 6,10 m), strefa bez woleja 7 ft (2,13 m)' },
];

/** Domyślna odległość słupków od zewnętrznej krawędzi linii bocznej (cm); tuleje montuje firma wg projektu. */
export const SLUPKI: Partial<Record<SportId, number>> = { siatkowka: 100, tenis: 91.4, badminton: 0, pickleball: 30.5 };

/** Sporty z jednym koszem (strefa pod koszem, 3x3): układ zaczyna się od linii końcowej. */
export const jedenKosz = (id: SportId) => id === 'kosz' || id === 'kosz3x3';

export const opisSportu = (id: SportId) => SPORTY.find((s) => s.id === id)!;

const W = SZEROKOSC_LINII / 2; // pół szerokości linii

/** Funkcja przyciągania: odległość od osi boiska → najbliższa wielokrotność pół płytki. */
export const przyciagnij = (bokCm: number) => (v: number) => (Math.round((v / bokCm) * 2) / 2) * bokCm;

/** Odbicie lustrzane względem osi y (druga połowa boiska). */
function lustro(l: Linia): Linia {
  if (l.typ === 'pole') return { ...l, x1: -l.x2, x2: -l.x1 };
  if (l.typ === 'odcinek') return { ...l, a: [-l.a[0], l.a[1]], b: [-l.b[0], l.b[1]] };
  if (l.typ === 'okrag') return { ...l, c: [-l.c[0], l.c[1]] };
  return { ...l, c: [-l.c[0], l.c[1]], od: 180 - l.do, do: 180 - l.od };
}
function lustroSprzetu(s: Sprzet): Sprzet {
  switch (s.typ) {
    case 'tablica': case 'siatka': return { ...s, a: [-s.a[0], s.a[1]], b: [-s.b[0], s.b[1]] };
    case 'obrecz': case 'slupek': return { ...s, c: [-s.c[0], s.c[1]] };
    case 'bramka': return { ...s, x1: -s.x2, x2: -s.x1 };
  }
}

const prostokat = (X: number, Y: number): Linia[] => [
  { typ: 'odcinek', a: [-X, -Y], b: [X, -Y], granicaBoiska: true }, { typ: 'odcinek', a: [-X, Y], b: [X, Y], granicaBoiska: true },
  { typ: 'odcinek', a: [-X, -Y], b: [-X, Y], granicaBoiska: true }, { typ: 'odcinek', a: [X, -Y], b: [X, Y], granicaBoiska: true },
];

/**
 * Połowa strefy kosza (po stronie +x). E = oś linii końcowej (x), Y3 = oś prostych odcinków
 * linii za 3 punkty; s = przyciąganie do siatki.
 */
function strefaKosza(E: number, krawedzKoncowej: number, Y3: number | null, s: (v: number) => number): { linie: Linia[]; sprzet: Sprzet[]; wymiary: WymiarKontrolny[] } {
  const bx = s(krawedzKoncowej - 157.5); // środek obręczy 1,575 m od wewn. krawędzi linii końcowej
  const tx = krawedzKoncowej - 120; // czoło tablicy 1,20 m od linii końcowej (wyposażenie, nie linia)
  const R3 = 675 - W; // łuk 6,75 m do zewnętrznej krawędzi linii
  const K = s(245 - W); // boki pola 4,90 m (zewnętrzne krawędzie)
  const F = s(krawedzKoncowej - 580 + W); // linia rzutów wolnych: 5,80 m od linii końcowej do zewn. krawędzi
  const linie: Linia[] = [];
  // linia za 3 punkty: proste od linii końcowej do łuku, łuk po stronie środka boiska.
  // Na boisku węższym niż przepisowe (Y3 = null) sam łuk 6,75 m, ucięty na linii bocznej (jak we wzorze Przemyśl).
  if (Y3 === null) {
    linie.push({ typ: 'luk', c: [bx, 0], r: R3, od: 90, do: 270 });
  } else {
    const y3 = Math.min(Y3, R3 - 1);
    const dx = Math.sqrt(R3 * R3 - y3 * y3);
    const kat = (Math.asin(y3 / R3) * 180) / Math.PI;
    linie.push({ typ: 'odcinek', a: [E, -y3], b: [bx - dx, -y3] }, { typ: 'odcinek', a: [E, y3], b: [bx - dx, y3] });
    linie.push({ typ: 'luk', c: [bx, 0], r: R3, od: 180 - kat, do: 180 + kat });
  }
  // pole ograniczone (prostokąt 4,90 × 5,80)
  linie.push({ typ: 'odcinek', a: [E, -K], b: [F, -K] }, { typ: 'odcinek', a: [E, K], b: [F, K] }, { typ: 'odcinek', a: [F, -K], b: [F, K] });
  // półkole rzutów wolnych (r 1,80 do zewn. krawędzi), od strony środka boiska
  linie.push({ typ: 'luk', c: [F, 0], r: 180 - W, od: 90, do: 270 });
  // półkole bez szarży (r 1,25 do wewn. krawędzi) + krótkie proste do linii czoła tablicy
  const rs = 125 + W;
  linie.push({ typ: 'luk', c: [bx, 0], r: rs, od: 90, do: 270 });
  linie.push({ typ: 'odcinek', a: [bx, -rs], b: [tx, -rs] }, { typ: 'odcinek', a: [bx, rs], b: [tx, rs] });
  // Miejsca do zbiórki przy rzutach wolnych (FIBA): od wewn. krawędzi linii końcowej wzdłuż boku pola:
  // znacznik 1,75 m, miejsce 0,85, strefa neutralna 0,40 (zamalowana), miejsce 0,85, znacznik, miejsce 0,85, znacznik.
  // Znaczniki 10 cm na zewnątrz pola, 5 cm szerokości.
  const zx = (d: number) => s(krawedzKoncowej - d); // odległość od linii końcowej → x (dopasowane do siatki)
  for (const zn of [-1, 1]) {
    const y1 = zn * (K + W), y2 = zn * (K + W + 10);
    for (const d of [175 + W, 305 + 85 + W, 305 + 85 + 5 + 85 + W]) linie.push({ typ: 'odcinek', a: [zx(d), y1], b: [zx(d), y2] });
    const n1 = zx(265 + 20) + 20, n2 = n1 - 40; // strefa neutralna 40 cm, środek dopasowany
    linie.push({ typ: 'pole', x1: Math.min(n1, n2), x2: Math.max(n1, n2), y1: Math.min(y1, y2), y2: Math.max(y1, y2) });
  }
  const sprzet: Sprzet[] = [
    { typ: 'tablica', a: [tx, -90], b: [tx, 90] },
    { typ: 'obrecz', c: [bx, 0], r: 22.5 },
  ];
  const wymiary: WymiarKontrolny[] = [
    { typ: 'odl', a: [E, -K], b: [E, K], dodaj: 2 * W, odsun: 90 }, // szerokość pola 490 (za linią końcową)
    { typ: 'odl', a: [E, K], b: [F, K], dodaj: 0, odsun: 70 }, // głębokość pola 580 (od wewn. krawędzi linii końcowej)
    { typ: 'odl', a: [F, -(180 - W)], b: [F, 180 - W], dodaj: 2 * W, odsun: -(180 + 40) }, // półkole 360
    { typ: 'promien', c: [bx, 0], r: R3, kat: 205 }, // R675
  ];
  return { linie, sprzet, wymiary };
}

/** Tworzy szablon boiska. dlugosc/szerokosc w cm – wymiar pola gry wg definicji danego sportu. */
/**
 * Szablon boiska. Zasada zmniejszania (ustalenie 11.12.2026):
 * 1. elementy przy koszu, bramce i siatce zostają wg przepisów, zmienia się tylko długość i szerokość,
 * 2. linie i łuki, które się nie mieszczą, są ucinane na granicy boiska; na węższym boisku łuk za 3 punkty
 *    bez prostych odcinków,
 * 3. linie ograniczające nie są malowane, gdy boisko kończy się na krawędzi nawierzchni (geometria.ts),
 * 4. ostrzeżenie, gdy elementy wg przepisów nie mieszczą się w boisku.
 */
export function szablon(sport: SportId, bokCm: number, opcje: OpcjeSzablonu = {}): Szablon {
  const { t, ramka } = szablonSurowy(sport, bokCm, opcje);
  let linie = t.linie;
  if (opcje.bezSrodka) linie = linie.filter((l) => !(l.typ === 'odcinek' || l.typ === 'okrag') || !l.srodkowa);
  if (ramka) linie = przytnij(linie, ramka);
  const wymiary = t.wymiary.filter((w) => !opcje.bezSrodka || !(w.typ === 'promien' && w.c[0] === 0 && w.c[1] === 0));
  return { ...t, linie, wymiary, ostrzezenia: ostrzezenia(sport, ramka, t.linie) };
}

function szablonSurowy(sport: SportId, bokCm: number, opcje: OpcjeSzablonu): { t: Omit<Szablon, 'ostrzezenia'>; ramka: Ramka | null } {
  const { dlugosc, szerokosc, slupki } = opcje;
  const s = przyciagnij(bokCm);
  const o = opisSportu(sport);
  const L = dlugosc ?? o.dlugosc, S = szerokosc ?? o.szerokosc;
  const wymiary: WymiarKontrolny[] = [];
  const wynik = (t: Omit<Szablon, 'ostrzezenia' | 'wymiary'>, ramka: Ramka | null) => ({ t: { ...t, wymiary }, ramka });
  // wymiary całego boiska (po zewnętrznych krawędziach linii): długość i szerokość
  const calosc = (X: number, Y: number, dodaj = 2 * W) => wymiary.push(
    { typ: 'odl', a: [X, Y], b: [-X, Y], dodaj, odsun: 140 },
    { typ: 'odl', a: [X, -Y], b: [X, Y], dodaj, odsun: 140 },
  );
  const linie: Linia[] = [];
  const sprzet: Sprzet[] = [];
  const polowa = (l: Linia[], sp: Sprzet[] = []) => {
    linie.push(...l, ...l.map(lustro));
    sprzet.push(...sp, ...sp.map(lustroSprzetu));
  };

  switch (sport) {
    case 'koszykowka': {
      // wymiar do wewnętrznej krawędzi linii → oś linii o pół szerokości na zewnątrz
      const X = s(L / 2 + W), Y = s(S / 2 + W);
      linie.push(...prostokat(X, Y));
      linie.push({ typ: 'odcinek', a: [0, -Y], b: [0, Y], srodkowa: true }); // linia środkowa
      linie.push({ typ: 'okrag', c: [0, 0], r: 180 - W, srodkowa: true }); // koło środkowe r 1,80 do zewn. krawędzi
      // proste łuku 0,90 m od linii bocznej przepisowego boiska; na węższym sam łuk
      const k = strefaKosza(X, X - W, S >= o.szerokosc ? s(750 - 90 - W) : null, s);
      polowa(k.linie, k.sprzet);
      wymiary.push(...k.wymiary);
      if (!opcje.bezSrodka) wymiary.push({ typ: 'promien', c: [0, 0], r: 180 - W, kat: 315 }); // koło środkowe R180
      calosc(X, Y, -2 * W); // koszykówka: wymiar do wewnętrznych krawędzi linii
      return wynik({ linie, sprzet, granica: { x1: -X - W, x2: X + W, y1: -Y - W, y2: Y + W } }, { x1: -X, x2: X, y1: -Y, y2: Y });
    }
    case 'kosz':
    case 'kosz3x3': {
      // Dodatkowy kosz: strefa pod koszem bez linii bocznych. Linia końcowa umowna (pod tablicą),
      // środek układu = wewnętrzna krawędź linii końcowej (pod tablicą).
      // Kosz jest po stronie +x, łuk w stronę −x.
      const E = s(W); // oś linii końcowej
      const Y = s(S / 2 + W); // końce linii końcowej = osie linii bocznych
      const k = strefaKosza(E, E - W, S >= 1500 ? s(750 - 90 - W) : null, s);
      linie.push({ typ: 'odcinek', a: [E, -Y], b: [E, Y], koncowaKosza: true });
      if (L > 0) {
        const D = s(E - W - L - W); // linie boczne długości L od wewn. krawędzi linii końcowej
        linie.push({ typ: 'odcinek', a: [E, -Y], b: [D, -Y], granicaBoiska: true }, { typ: 'odcinek', a: [E, Y], b: [D, Y], granicaBoiska: true });
        if (sport === 'kosz3x3') linie.push({ typ: 'odcinek', a: [D, -Y], b: [D, Y], granicaBoiska: true }); // 3x3: boisko zamknięte
      }
      linie.push(...k.linie);
      sprzet.push(...k.sprzet);
      wymiary.push(...k.wymiary);
      const D = L > 0 ? s(E - W - L - W) : -1e9;
      return wynik({ linie, sprzet, granica: { x1: -Math.max(700, L + W), x2: E + W, y1: -Y - W, y2: Y + W } }, { x1: D, x2: E, y1: -Y, y2: Y });
    }
    case 'siatkowka': {
      const X = s(L / 2 - W), Y = s(S / 2 - W); // linie wchodzą w wymiar 18 × 9
      linie.push(...prostokat(X, Y));
      linie.push({ typ: 'odcinek', a: [0, -Y], b: [0, Y] });
      polowa([{ typ: 'odcinek', a: [s(300 - W), -Y], b: [s(300 - W), Y] }]); // linie ataku
      calosc(X, Y);
      wymiary.push({ typ: 'odl', a: [0, -Y], b: [s(300 - W), -Y], dodaj: W, odsun: 90 }); // 300 od osi linii środkowej
      const ys = S / 2 + (slupki ?? 100); // słupki domyślnie 1 m za liniami bocznymi
      sprzet.push({ typ: 'siatka', a: [0, -ys], b: [0, ys] }, { typ: 'slupek', c: [0, -ys], bok: 20 }, { typ: 'slupek', c: [0, ys], bok: 20 });
      return wynik({ linie, sprzet, granica: { x1: -L / 2, x2: L / 2, y1: -S / 2, y2: S / 2 } }, { x1: -X, x2: X, y1: -Y, y2: Y });
    }
    case 'reczna': {
      const X = s(L / 2 - W), Y = s(S / 2 - W);
      linie.push(...prostokat(X, Y));
      linie.push({ typ: 'odcinek', a: [0, -Y], b: [0, Y], srodkowa: true });
      const G = X + W; // zewnętrzna krawędź linii bramkowej (po dopasowaniu)
      const sl = s(150); // słupki bramki (wewn. krawędzie 3 m)
      const r6 = 600 - W, r9 = 900 - W; // promienie do zewn. krawędzi linii
      const polowaRecznej: Linia[] = [
        // pole bramkowe: prosta 3 m + ćwiartki okręgów r 6 m ze środkami w tylnych narożach słupków
        // prosta dopasowana do siatki, środek łuków przesunięty tak, by łuk (promień wg przepisów) się z nią łączył
        { typ: 'odcinek', a: [s(G - r6), -sl], b: [s(G - r6), sl] },
        { typ: 'luk', c: [s(G - r6) + r6, -sl], r: r6, od: 180, do: 270 },
        { typ: 'luk', c: [s(G - r6) + r6, sl], r: r6, od: 90, do: 180 },
        // linia rzutów wolnych 9 m – przerywana
        { typ: 'odcinek', a: [s(G - r9), -sl], b: [s(G - r9), sl], przerywana: true },
        { typ: 'luk', c: [s(G - r9) + r9, -sl], r: r9, od: 180, do: 270, przerywana: true },
        { typ: 'luk', c: [s(G - r9) + r9, sl], r: r9, od: 90, do: 180, przerywana: true },
        // linia 7 m (1 m długości), linia ograniczenia bramkarza 4 m (15 cm)
        { typ: 'odcinek', a: [s(G - 700 + W), -50], b: [s(G - 700 + W), 50] },
        { typ: 'odcinek', a: [s(G - 400 + W), -7.5], b: [s(G - 400 + W), 7.5] },
      ];
      polowa(polowaRecznej, [{ typ: 'bramka', x1: G, x2: G + 100, y1: -sl - 8, y2: sl + 8 }]);
      calosc(X, Y);
      wymiary.push({ typ: 'promien', c: [s(G - r6) + r6, sl], r: r6, kat: 135 }, { typ: 'promien', c: [s(G - r9) + r9, -sl], r: r9, kat: 215 });
      // linie zmian: 15 cm, 4,5 m od linii środkowej, na zewnątrz linii bocznych
      for (const zx of [-s(450), s(450)]) for (const zy of [-1, 1])
        linie.push({ typ: 'odcinek', a: [zx, zy * (Y + W)], b: [zx, zy * (Y + W + 15)], poza: true });
      // łuk 9 m przycinamy do linii bocznych
      return wynik({ linie, sprzet, granica: { x1: -L / 2, x2: L / 2, y1: -S / 2, y2: S / 2 } }, { x1: -X, x2: X, y1: -Y, y2: Y });
    }
    case 'tenis': {
      const X = s(L / 2 - W), Yd = s(S / 2 - W), Ys = s(823 / 2 - W), V = s(640 - W);
      linie.push(...prostokat(X, Yd));
      linie.push({ typ: 'odcinek', a: [-X, -Ys], b: [X, -Ys] }, { typ: 'odcinek', a: [-X, Ys], b: [X, Ys] }); // linie singlowe
      polowa([
        { typ: 'odcinek', a: [V, -Ys], b: [V, Ys] }, // linia serwisowa
        { typ: 'odcinek', a: [X - W - 10, 0], b: [X, 0] }, // znacznik środka 10 cm od wewn. krawędzi linii końcowej
      ]);
      linie.push({ typ: 'odcinek', a: [-V, 0], b: [V, 0] }); // środkowa linia serwisowa
      calosc(X, Yd);
      wymiary.push({ typ: 'odl', a: [0, -Ys], b: [V, -Ys], dodaj: W, odsun: 70 }); // 640 od siatki
      const ys = S / 2 + (slupki ?? 91.4);
      sprzet.push({ typ: 'siatka', a: [0, -ys], b: [0, ys] }, { typ: 'slupek', c: [0, -ys], bok: 15 }, { typ: 'slupek', c: [0, ys], bok: 15 });
      return wynik({ linie, sprzet, granica: { x1: -L / 2, x2: L / 2, y1: -S / 2, y2: S / 2 } }, { x1: -X, x2: X, y1: -Yd, y2: Yd });
    }
    case 'badminton': {
      const X = s(L / 2 - W), Yd = s(S / 2 - W), Ys = s(518 / 2 - W);
      const K = s(198 + W); // krótka linia serwisu: krawędź bliższa siatce 1,98 m od siatki
      const D = s(L / 2 - 76 - W); // długa linia serwisu debla 0,76 m od linii końcowej
      linie.push(...prostokat(X, Yd));
      linie.push({ typ: 'odcinek', a: [-X, -Ys], b: [X, -Ys] }, { typ: 'odcinek', a: [-X, Ys], b: [X, Ys] });
      polowa([
        { typ: 'odcinek', a: [K, -Yd], b: [K, Yd] },
        { typ: 'odcinek', a: [D, -Yd], b: [D, Yd] },
        { typ: 'odcinek', a: [K, 0], b: [X, 0] },
      ]);
      calosc(X, Yd);
      const ys = S / 2 + (slupki ?? 0);
      sprzet.push({ typ: 'siatka', a: [0, -ys], b: [0, ys] }, { typ: 'slupek', c: [0, -ys], bok: 15 }, { typ: 'slupek', c: [0, ys], bok: 15 });
      return wynik({ linie, sprzet, granica: { x1: -L / 2, x2: L / 2, y1: -S / 2, y2: S / 2 } }, { x1: -X, x2: X, y1: -Yd, y2: Yd });
    }
    case 'pickleball': {
      const X = s(L / 2 - W), Y = s(S / 2 - W), N = s(213.4 - W);
      linie.push(...prostokat(X, Y));
      polowa([
        { typ: 'odcinek', a: [N, -Y], b: [N, Y] },
        { typ: 'odcinek', a: [N, 0], b: [X, 0] },
      ]);
      calosc(X, Y);
      const ys = S / 2 + (slupki ?? 30.5);
      sprzet.push({ typ: 'siatka', a: [0, -ys], b: [0, ys] }, { typ: 'slupek', c: [0, -ys], bok: 15 }, { typ: 'slupek', c: [0, ys], bok: 15 });
      return wynik({ linie, sprzet, granica: { x1: -L / 2, x2: L / 2, y1: -S / 2, y2: S / 2 } }, { x1: -X, x2: X, y1: -Y, y2: Y });
    }
  }
}

const EPS = 0.01;

/** Przycina linie do ramki boiska (osie linii ograniczających). Łuki: najdłuższy ciągły fragment w ramce. */
function przytnij(linie: Linia[], r: Ramka): Linia[] {
  const wRamce = (x: number, y: number) => x >= r.x1 - EPS && x <= r.x2 + EPS && y >= r.y1 - EPS && y <= r.y2 + EPS;
  const wynik: Linia[] = [];
  for (const l of linie) {
    if (l.typ === 'odcinek') {
      if (l.poza) { wynik.push(l); continue; }
      const pozioma = Math.abs(l.a[1] - l.b[1]) < EPS;
      if (pozioma) {
        const y = l.a[1];
        if (y < r.y1 - EPS || y > r.y2 + EPS) continue;
        const c = (v: number) => Math.min(Math.max(v, r.x1), r.x2); // zachowujemy kierunek odcinka
        const xa = c(l.a[0]), xb = c(l.b[0]);
        if (Math.abs(xb - xa) > EPS) wynik.push({ ...l, a: [xa, y], b: [xb, y] });
      } else {
        const x = l.a[0];
        if (x < r.x1 - EPS || x > r.x2 + EPS) continue;
        const c = (v: number) => Math.min(Math.max(v, r.y1), r.y2);
        const ya = c(l.a[1]), yb = c(l.b[1]);
        if (Math.abs(yb - ya) > EPS) wynik.push({ ...l, a: [x, ya], b: [x, yb] });
      }
    } else if (l.typ === 'luk' || l.typ === 'okrag') {
      const od = l.typ === 'luk' ? l.od : 0, doo = l.typ === 'luk' ? l.do : 360;
      const n = Math.max(90, Math.ceil(Math.abs(doo - od) * 4));
      const k = (i: number) => od + ((doo - od) * i) / n;
      const wew = Array.from({ length: n + 1 }, (_, i) => {
        const a = (k(i) * Math.PI) / 180;
        return wRamce(l.c[0] + l.r * Math.cos(a), l.c[1] + l.r * Math.sin(a));
      });
      if (wew.every(Boolean)) { wynik.push(l); continue; }
      // najdłuższy ciągły fragment w ramce (dla okręgu z zawinięciem przez 0°)
      let best: [number, number] | null = null;
      const N = l.typ === 'okrag' ? 2 * n : n;
      let start = -1;
      for (let i = 0; i <= N; i++) {
        const w = wew[i % (n + 1)] && i <= N;
        if (w && start < 0) start = i;
        if ((!w || i === N) && start >= 0) {
          const end = w ? i : i - 1;
          if (end > start && (!best || end - start > best[1] - best[0])) best = [start, Math.min(end, start + n)];
          start = -1;
        }
      }
      if (best) wynik.push({ typ: 'luk', c: l.c, r: l.r, od: k(best[0]), do: k(best[1]), przerywana: l.typ === 'luk' ? l.przerywana : undefined });
    } else if (l.typ === 'pole') {
      if (wRamce(l.x1, l.y1) && wRamce(l.x2, l.y2)) wynik.push(l);
    }
  }
  return wynik;
}

/** Ostrzeżenia, gdy elementy wg przepisów nie mieszczą się w zmniejszonym boisku (zasada 4). */
function ostrzezenia(sport: SportId, r: Ramka | null, linie: Linia[]): string[] {
  if (!r) return [];
  const w: string[] = [];
  const X = r.x2;
  const luki = linie.filter((l): l is Extract<Linia, { typ: 'luk' }> => l.typ === 'luk');
  const zasieg = (pred: (l: Extract<Linia, { typ: 'luk' }>) => boolean) =>
    Math.min(...luki.filter(pred).map((l) => Math.abs(l.c[0]) - l.r), Infinity);
  if (sport === 'koszykowka') {
    if (zasieg((l) => Math.abs(l.r - (675 - W)) < 1e-6) < 0) w.push('Łuki za 3 punkty obu koszy zachodzą na siebie za linią środkową.');
    if (zasieg((l) => Math.abs(l.r - (180 - W)) < 1e-6 && l.c[0] > 0) < 180) w.push('Półkola rzutów wolnych sięgają koła środkowego.');
  }
  if (sport === 'reczna') {
    if (zasieg((l) => Math.abs(l.r - (600 - W)) < 1e-6) < 0) w.push('Pola bramkowe (6 m) sięgają linii środkowej.');
    else if (zasieg((l) => Math.abs(l.r - (900 - W)) < 1e-6) < 0) w.push('Linie rzutów wolnych (9 m) zachodzą na siebie za linią środkową.');
  }
  if (sport === 'siatkowka' && X < 300) w.push('Linie ataku (3 m) nie mieszczą się w boisku.');
  if (sport === 'tenis' && X < 640) w.push('Linie serwisowe (6,40 m) nie mieszczą się w boisku.');
  if (sport === 'badminton' && X < 200) w.push('Krótkie linie serwisu nie mieszczą się w boisku.');
  if (sport === 'pickleball' && X < 213.4) w.push('Strefa bez woleja (2,13 m) nie mieści się w boisku.');
  return w;
}

/** Punkty łuku (do rysowania i PDF) – łamana co ok. 2 stopnie. */
export function punktyLuku(c: Pkt, r: number, od: number, doo: number): Pkt[] {
  const n = Math.max(8, Math.ceil(Math.abs(doo - od) / 2));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((od + ((doo - od) * i) / n) * Math.PI) / 180;
    return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)] as Pkt;
  });
}
