// Wczytanie katalogu w przeglądarce z plików wbudowanych w aplikację.
// Pliki xlsx są wbudowane jako data: URL i dekodowane bez fetch, bo strona
// opublikowana w Claude nie pozwala na żadne zapytania sieciowe.
import plytkiUrl from '../../dane/Płytki - indeksy.xlsx?url';
import obrzezaUrl from '../../dane/Obrzeża - indeksy.xlsx?url';
import konfiguracja from '../../dane/konfiguracja.json';
import { zbudujKatalog, type Katalog, type Konfiguracja } from '../catalog/katalog';
import { wczytajListeZasobow } from '../catalog/xlsx';

async function pobierz(url: string): Promise<ArrayBuffer> {
  const m = /^data:[^,]*;base64,(.*)$/.exec(url);
  if (m) {
    const bin = atob(m[1]);
    const bajty = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bajty[i] = bin.charCodeAt(i);
    return bajty.buffer;
  }
  return (await fetch(url)).arrayBuffer(); // tryb deweloperski (npm run dev)
}

export async function ladujKatalog(): Promise<Katalog> {
  const [p, o] = await Promise.all([pobierz(plytkiUrl), pobierz(obrzezaUrl)]);
  return zbudujKatalog(
    await wczytajListeZasobow(p),
    await wczytajListeZasobow(o),
    konfiguracja as unknown as Konfiguracja,
  );
}
