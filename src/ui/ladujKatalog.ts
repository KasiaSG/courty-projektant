// Wczytanie katalogu w przeglądarce z plików wbudowanych w aplikację.
import plytkiUrl from '../../dane/Płytki - indeksy.xlsx?url';
import obrzezaUrl from '../../dane/Obrzeża - indeksy.xlsx?url';
import konfiguracja from '../../dane/konfiguracja.json';
import { zbudujKatalog, type Katalog, type Konfiguracja } from '../catalog/katalog';
import { wczytajListeZasobow } from '../catalog/xlsx';

const pobierz = async (url: string) => (await fetch(url)).arrayBuffer();

export async function ladujKatalog(): Promise<Katalog> {
  const [p, o] = await Promise.all([pobierz(plytkiUrl), pobierz(obrzezaUrl)]);
  return zbudujKatalog(
    await wczytajListeZasobow(p),
    await wczytajListeZasobow(o),
    konfiguracja as unknown as Konfiguracja,
  );
}
