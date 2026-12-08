# Courty – projektant boisk

Aplikacja przeglądarkowa do projektowania boisk z płytek modułowych Courty (Sport Grupa).
Wynik: arkusz PDF (A3) z rzutem na siatce płytek, liniami, wymiarami, zestawieniem i tabelką
oraz Excel z zestawieniem (indeks, nazwa, kolor, ilość, jednostka).

## Dane (bez zmian w kodzie)
- `dane/Płytki - indeksy.xlsx`, `dane/Obrzeża - indeksy.xlsx` – listy zasobów z programu magazynowego.
- `dane/konfiguracja.json` – modele płytek, pomijane indeksy, nazwy kolorów, kolory ekranowe, farby linii.

Nowy kolor płytki: dopisz wiersz w pliku z indeksami i wpis w `kolory` w konfiguracji.

## Stan
- [x] Katalog materiałów
- [x] Silnik obliczeń: siatka, zestawienie, obrzeża, narożniki, wymiary (testy na wzorach Warszawa, Przemyśl, Białoruś, Żyrardów)
- [x] Edytor obrysu i stref (rysowanie, edycja liczbowa, zestawienie na żywo, zapis i odczyt projektu)
- [ ] Arkusz A3, eksport PDF i Excel
- [x] Szablony linii sportów i wyposażenie (dopasowane do siatki; zmniejszanie boisk czeka na zasadę)
- [ ] Wymiarowanie, logo

## Uruchomienie
```
npm install
npm test
```
