# Courty – projektant boisk: zasady dla Claude

Aplikacja przeglądarkowa (TypeScript + React + Vite) do projektowania boisk z płytek modułowych Courty firmy Sport Grupa. Wynik: arkusz PDF (A3) z rzutem na siatce płytek, liniami, wymiarami, zestawieniem i tabelką oraz Excel z zestawieniem.

Pełne ustalenia są w projekcie claude.ai „Schematy boisk” (dokument „Specyfikacja wyniku: projekt boiska z płytek” i plik „03 Wiedza i ustalenia.md”). Gdy ich nie widzisz, poniższe zasady obowiązują.

## Współpraca
- Odpowiadaj po polsku, prosto, pełnymi zdaniami; zaczynaj od wyniku albo pytania. Pytania numeruj.
- Decyzje techniczne podejmuj sam z krótkim uzasadnieniem. O sprawy branżowe (płytki, kolory, montaż, magazyn, inwestor) pytaj Kasię.
- Nie zgaduj danych materiałowych (indeksy, kolory, RAL, wymiary płytek): bierz je z `dane/` albo pytaj.
- Każdą nową decyzję zapisz (specyfikacja / „Wiedza i ustalenia” / ten plik) i powiedz, co dopisałeś.

## Dane
- `dane/Płytki - indeksy.xlsx`, `dane/Obrzeża - indeksy.xlsx`: listy zasobów z programu magazynowego, czytane bez przeróbek.
- `dane/konfiguracja.json`: modele, pomijane indeksy, nazwy kolorów, kolory ekranowe, farby. Palety płytek i farb muszą być rozszerzalne bez zmian w kodzie.
- Nowy indeks bez wpisu w konfiguracji dostaje nazwę koloru i kolor ekranowy z wpisu o tym samym RAL (np. Courty Basic w palecie Courty 2).
- Pomijaj Courty 3 (M-20-280-*), Courty Flex 4 (M-20-300-*) i M-20-260-018.

## Zasady liczenia (testy w `tests/`)
- Model projektu w całych płytkach; cm = liczba płytek × bok płytki modelu (C1/C2 25,62; CF 30,55; CB 32,86). Obrzeże: 5 cm, Flex 8 cm.
- Zestawienie zawsze pełne i bez zapasu. Obrzeża = boki płytek na krawędzi obrysu, w zestawieniu po połowie męskie i żeńskie. Narożniki tylko w narożach wypukłych.
- Kontrole: Warszawa 16 850 / 532 / 8, Przemyśl 3234 / 238 / 4, Białoruś 6322 / 334 / 4, Żyrardów 10 560 / 424 / 4.
- Nazwa w Excelu: „Courty 2 szary RAL 7040”; Flex sama nazwa koloru; obrzeża i narożniki bez RAL („Obrzeże męskie Courty 2 grafitowe”); kolor „bez RAL” = na zamówienie z nazwą i RAL od projektanta.
- Tytuł: główny prostokąt (bez występów) z obrzeżem, zaokrąglony do pół metra.
- Arkusz: tabelka w dwóch częściach obok siebie (niska, więcej miejsca na rysunek); logo firmy z `dane/logo-firmy.svg`; „Opracował” = osoba robiąca dany projekt (bez wartości domyślnej). Wymiary kontrolne linii (np. 490, 580, 360, R675, wymiary boiska) na jednym boisku każdego sportu; logo inwestora z wymiarami w cm i odległością od krawędzi głównego prostokąta (11.12.2026). Logo inwestora: SVG, PDF i AI (zgodny z PDF) przez pdf.js 3.x SVGGraphics; EPS nieobsługiwany (wymagałby Ghostscript) – komunikat, żeby zapisać jako PDF/SVG.
- Dwa arkusze PDF: „projekt” (A3, pełny, wykonawczy) i „wizualizacja 2D” (A4) dla inwestora: rzut w kolorach z liniami, wyposażeniem i logo, bez siatki, wymiarów, zestawienia i legendy linii; ta sama ramka i tabelka, podtytuł WIZUALIZACJA 2D (11.12.2026). Płytki jednego koloru rysowane jedną ścieżką (bez pasków na styku rzędów w PDF). Dłuższy bok nawierzchni zawsze równolegle do dłuższego boku kartki (rysunek obracany o 90°, tytuł bez zmian).
- Excel = „Zlecenie wydania materiału z magazynu” (A4, nr dokumentu wpisuje magazyn, kolumny Wydano/Uwagi, podpisy) + arkusz „Dane”. Bez importu do programu magazynowego – magazyn przepisuje ręcznie (11.12.2026).

## Linie
- 5 cm, ciągłe lub przerywane, kolor farby zawsze wybiera projektant; legenda kolorów na arkuszu. Metrów linii nie liczymy.
- Dopasowanie do siatki: parzysta liczba płytek → oś boiska na łączeniu płytek, nieparzysta → przez środek płytki. Każda linia prosta na najbliższym łączeniu albo środku płytki, symetrycznie względem osi (maks. 6,4 cm). Łuki: środek dopasowany, promień wg przepisów.
- Linia, która wypada przy granicy dwóch kolorów płytek (do pół płytki, potwierdzone), leży dokładnie na łączeniu płytek na tej granicy; końce sąsiednich linii i łuki idą za nią.
- Sporty: koszykówka (2 układy; pełne boisko + strefa kosza), siatkówka, piłka ręczna, badminton, tenis, pickleball. Znaczniki FIBA przy polu trzech sekund rysujemy.
- Zmniejszanie boisk (11.12.2026, wzór Przemyśl): (1) elementy przy koszu, bramce i siatce wg przepisów, zmienia się tylko długość i szerokość; (2) linie i łuki, które się nie mieszczą, ucinane na granicy boiska, na węższym boisku łuk za 3 pkt bez prostych odcinków; (3) linie ograniczające do pół płytki od krawędzi nawierzchni nie są malowane; (4) ostrzeżenie zamiast skalowania. Linia i koło środkowe – przełącznik w karcie boiska.
- Linia końcowa dodatkowego kosza nie jest malowana, gdy pokrywa się z linią innego boiska; przy jedynym boisku (3x3) jest malowana.
- Kosz: tylko tablica z obręczą (bez podstawy). Wysięg kosza (różne długości) – kolejny etap. Słupki: położenie ustala projektant (tuleje montuje firma).

## Polecenia
- `npm test` – testy (vitest), `npx tsc --noEmit` – typy, `npm run dev` – podgląd, `npm run build` – jeden plik HTML w `dist/`.
