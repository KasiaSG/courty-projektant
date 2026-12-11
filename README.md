# Courty – projektant boisk

Aplikacja przeglądarkowa do projektowania boisk z płytek modułowych Courty (Sport Grupa).
Wynik: arkusz PDF (A3) z rzutem na siatce płytek, liniami, wymiarami, zestawieniem i tabelką
oraz Excel z zestawieniem (indeks, nazwa, kolor, ilość, jednostka).

## Dane (bez zmian w kodzie)
- `dane/Płytki - indeksy.xlsx`, `dane/Obrzeża - indeksy.xlsx` – listy zasobów z programu magazynowego.
- `dane/konfiguracja.json` – modele płytek, pomijane indeksy, nazwy kolorów, kolory ekranowe, farby linii.

Nowy kolor płytki: wystarczy dopisać wiersz w pliku z indeksami. Jeśli w nazwie jest RAL, który ma już inny model (np. Courty Basic w kolorach Courty 2), nazwa koloru i kolor na ekranie biorą się z konfiguracji automatycznie. Kolor bez RAL albo z nowym RAL: dopisz też wpis w `kolory` w konfiguracji.

## Stan
- [x] Katalog materiałów
- [x] Silnik obliczeń: siatka, zestawienie, obrzeża, narożniki, wymiary (testy na wzorach Warszawa, Przemyśl, Białoruś, Żyrardów)
- [x] Edytor obrysu i stref (rysowanie, edycja liczbowa, zestawienie na żywo, zapis i odczyt projektu)
- [x] Arkusz A3 (poziomo i pionowo, opcjonalny widok bez siatki), eksport PDF i Excel
- [x] Szablony linii sportów i wyposażenie (dopasowane do siatki; zmniejszanie boisk czeka na zasadę)
- [x] Wymiary kontrolne linii, logo inwestora (SVG), logo Sport Grupa w tabelce

## Uruchomienie
```
npm install
npm test
```
