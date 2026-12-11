import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { kolorySerii, type Katalog } from '../catalog/katalog';
import { zbudujSiatke } from '../calc/siatka';
import { zestawienie as policzZestawienie } from '../calc/zestawienie';
import { formatCm, tytulProjektu, wymiaryCalkowite, etykietaWymiaru } from '../calc/wymiary';
import type { Boisko, OperacjaObrysu, Projekt, ProstokatPlytek, Strefa } from '../model/projekt';
import { boiskoNaRysunku, usunZbedneLinieKoncowe } from '../sporty/geometria';
import { SLUPKI, SPORTY, jedenKosz, opisSportu, type SportId } from '../sporty/szablony';
import { nowyProjekt, wzorWarszawa } from '../wzory';
import { ladujKatalog } from './ladujKatalog';
import { Rzut, type Narzedzie } from './Rzut';
import { zapiszPlik } from './zapiszPlik';
import { Arkusz } from '../arkusz/Arkusz';
import { arkuszDoPdf, zestawienieDoExcela } from '../arkusz/eksport';
import type { DaneArkusza } from '../model/projekt';
import { osadzSvg, polozenieLogo } from '../arkusz/svg';
import { pdfDoSvg } from '../arkusz/pdfDoSvg';

type Zazn = { rodzaj: 'obrys' | 'strefa' | 'boisko'; i: number } | null;
type Zakladka = 'nawierzchnia' | 'boiska' | 'arkusz';

const NARZEDZIA: { id: Narzedzie; nazwa: string; opis: string }[] = [
  { id: 'wybierz', nazwa: 'Przesuwanie', opis: 'Przeciągnij, żeby przesunąć widok; kółko myszy powiększa' },
  { id: 'dodaj', nazwa: 'Dodaj obrys', opis: 'Przeciągnij, żeby dodać płytki (np. występ)' },
  { id: 'odejmij', nazwa: 'Usuń płytki', opis: 'Przeciągnij, żeby usunąć płytki (np. wcięcie)' },
  { id: 'strefa', nazwa: 'Strefa koloru', opis: 'Przeciągnij, żeby pomalować prostokąt płytek wybranym kolorem' },
];

const fmtSzt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');

function Liczba({ v, on, min }: { v: number; on: (n: number) => void; min?: number }) {
  return (
    <input type="number" value={v} min={min} step={1}
      onChange={(e) => { const n = Math.round(Number(e.target.value)); if (e.target.value !== '' && Number.isFinite(n) && (min === undefined || n >= min)) on(n); }} />
  );
}

function PolaProstokata<T extends ProstokatPlytek>({ r, upd }: { r: T; upd: (f: (r: T) => void) => void }) {
  return (
    <span className="pola">
      x<Liczba v={r.x} on={(n) => upd((q) => (q.x = n))} /> y<Liczba v={r.y} on={(n) => upd((q) => (q.y = n))} />
      szer.<Liczba v={r.w} min={1} on={(n) => upd((q) => (q.w = n))} /> wys.<Liczba v={r.h} min={1} on={(n) => upd((q) => (q.h = n))} />
    </span>
  );
}

export function App() {
  const [katalog, setKatalog] = useState<Katalog | null>(null);
  const [blad, setBlad] = useState<string | null>(null);
  const [{ historia, poz }, setStan] = useState({ historia: [structuredClone(wzorWarszawa)] as Projekt[], poz: 0 });
  const projekt = historia[poz];
  const [narzedzie, setNarzedzie] = useState<Narzedzie>('wybierz');
  const [kolorStrefy, setKolorStrefy] = useState('M-20-270-005');
  const [pokazSiatke, setPokazSiatke] = useState(true);
  const [zazn, setZazn] = useState<Zazn>(null);
  const [komunikat, setKomunikat] = useState<string | null>(null);
  const [spacja, setSpacja] = useState(false);
  const [zakladka, setZakladka] = useState<Zakladka>('nawierzchnia');
  const [nowySport, setNowySport] = useState<SportId>('koszykowka');
  const arkuszRef = useRef<SVGSVGElement>(null);
  const wizRef = useRef<SVGSVGElement>(null);
  const [wariant, setWariant] = useState<'projekt' | 'wizualizacja'>('projekt');
  const [eksportuje, setEksportuje] = useState(false);

  // Przytrzymanie spacji włącza przesuwanie widoku (jak w Photoshopie).
  useEffect(() => {
    const wPolu = (e: KeyboardEvent) => ['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName);
    const dol = (e: KeyboardEvent) => { if (e.code === 'Space' && !wPolu(e)) { e.preventDefault(); setSpacja(true); } };
    const gora = (e: KeyboardEvent) => { if (e.code === 'Space') setSpacja(false); };
    const blur = () => setSpacja(false);
    window.addEventListener('keydown', dol); window.addEventListener('keyup', gora); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', dol); window.removeEventListener('keyup', gora); window.removeEventListener('blur', blur); };
  }, []);

  useEffect(() => { ladujKatalog().then(setKatalog, (e) => setBlad(String(e))); }, []);

  const zmien = useCallback((f: (p: Projekt) => Projekt) => {
    setStan(({ historia: h, poz: i }) => {
      const nowa = [...h.slice(0, i + 1), f(structuredClone(h[i]))].slice(-100);
      return { historia: nowa, poz: nowa.length - 1 };
    });
  }, []);
  const cofnij = () => setStan((s) => ({ ...s, poz: Math.max(0, s.poz - 1) }));
  const ponow = () => setStan((s) => ({ ...s, poz: Math.min(s.historia.length - 1, s.poz + 1) }));

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const pole = ['INPUT', 'SELECT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName);
      // Strzałki przesuwają zaznaczone boisko o pół płytki (z Shift o 5 płytek).
      if (!pole && zazn?.rodzaj === 'boisko' && e.key.startsWith('Arrow') && !projekt.boiska?.[zazn.i]?.zablokowane) {
        e.preventDefault();
        const k = e.shiftKey ? 10 : 1;
        const [dx, dy] = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key] ?? [0, 0];
        zmien((p) => { const b = p.boiska![zazn.i]; b.x2 += dx; b.y2 += dy; return p; });
        return;
      }
      if (!(e.ctrlKey || e.metaKey) || pole) return;
      if (e.key === 'z') { e.preventDefault(); e.shiftKey ? ponow() : cofnij(); }
      if (e.key === 'y') { e.preventDefault(); ponow(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const model = katalog?.modele.find((m) => m.id === projekt.modelId);
  const kolory = useMemo(() => (katalog ? kolorySerii(katalog, projekt.modelId) : []), [katalog, projekt.modelId]);

  const wynik = useMemo(() => {
    if (!katalog || !model) return null;
    try {
      const siatka = zbudujSiatke(projekt);
      return { siatka, zest: policzZestawienie(projekt, katalog), wym: wymiaryCalkowite(siatka, model) };
    } catch (e) { return { blad: String(e) }; }
  }, [projekt, katalog, model]);

  if (blad) return <div className="komunikat">Nie udało się wczytać katalogu: {blad}</div>;
  if (!katalog || !model || !wynik) return <div className="komunikat">Wczytuję katalog materiałów…</div>;

  const narysuj = (r: ProstokatPlytek) => {
    if (narzedzie === 'strefa') {
      zmien((p) => { p.strefy.push({ ...r, indeks: kolorStrefy }); return p; });
      setZazn({ rodzaj: 'strefa', i: projekt.strefy.length });
    } else if (narzedzie === 'dodaj' || narzedzie === 'odejmij') {
      zmien((p) => { p.obrys.push({ ...r, tryb: narzedzie }); return p; });
      setZazn({ rodzaj: 'obrys', i: projekt.obrys.length });
    }
  };

  const zmienModel = (id: string) => zmien((p) => {
    const kol = kolorySerii(katalog, id);
    const zamien = (ind: string) => {
      if (kol.some((k) => k.indeks === ind)) return ind;
      const stary = katalog.kolory.find((k) => k.indeks === ind);
      return (kol.find((k) => stary && k.ral && k.ral === stary.ral) ?? kol.find((k) => stary && k.kolor === stary.kolor) ?? kol[0]).indeks;
    };
    p.modelId = id;
    p.kolorTla = zamien(p.kolorTla);
    p.strefy.forEach((s) => (s.indeks = zamien(s.indeks)));
    p.obrys.forEach((o) => { if (o.indeks) o.indeks = zamien(o.indeks); });
    return p;
  });

  const dodajBoisko = () => {
    // Cel: zaznaczona strefa / pole obrysu, inaczej główny prostokąt. Środek prostokąta w pół-płytkach
    // = 2x + w: parzysta liczba płytek daje oś na łączeniu, nieparzysta na środku płytki.
    const cel: ProstokatPlytek | undefined =
      (zazn?.rodzaj === 'strefa' && projekt.strefy[zazn.i]) || (zazn?.rodzaj === 'obrys' && projekt.obrys[zazn.i]) || glowny;
    const r = cel ?? { x: 0, y: 0, w: 10, h: 10 };
    const uzyte = new Set(boiska.map((b) => b.farba));
    const b: Boisko = {
      sport: nowySport, x2: 2 * r.x + r.w, y2: 2 * r.y + r.h,
      obrot: r.h > r.w ? 90 : 0,
      farba: (farby.find((f) => !uzyte.has(f.id)) ?? farby[0]).id,
    };
    // Jeden kosz: linia końcowa wzdłuż dłuższego boku pola (tablica przy tej krawędzi).
    if (jedenKosz(nowySport)) {
      // linia końcowa na środku pierwszego rzędu płytek, żeby cała leżała na nawierzchni
      if (r.w >= r.h) { b.obrot = 270; b.y2 = 2 * r.y + 1; } else { b.obrot = 0; b.x2 = 2 * (r.x + r.w) - 1; }
    }
    zmien((p) => { (p.boiska ??= []).push(b); return p; });
    setZazn({ rodzaj: 'boisko', i: boiska.length });
  };
  const zmienBoisko = (i: number, f: (b: Boisko) => void) => zmien((p) => { f(p.boiska![i]); return p; });
  // Kolor niestandardowy na życzenie klienta: dopisywany do projektu, nazwę i kolor ekranowy zmienia się w karcie boiska.
  const dodajFarbe = (i: number) => {
    const id = `wlasna-${Date.now()}`;
    zmien((p) => { (p.farbyWlasne ??= []).push({ id, nazwa: 'niestandardowy', ekran: '#3a7bd5' }); p.boiska![i].farba = id; return p; });
  };

  const zapisz = async () => {
    const nazwa = `boisko ${tytulProjektu(projekt.obrys, model)}.json`;
    const tresc = JSON.stringify({ format: 'courty-boisko', wersja: 1, projekt }, null, 2);
    try { await zapiszPlik(nazwa, tresc, 'application/json'); } catch (e) { setKomunikat(String((e as Error).message)); }
  };
  const otworz = async (f: File) => {
    try {
      const d = JSON.parse(await f.text());
      const p: Projekt = d.projekt ?? d;
      if (!Array.isArray(p.obrys) || !Array.isArray(p.strefy)) throw new Error('to nie jest plik projektu boiska');
      zmien(() => p);
      setZazn(null);
    } catch (e) { setKomunikat(`Nie udało się otworzyć pliku: ${e instanceof Error ? e.message : e}`); }
  };

  const kolorNazwa = (ind: string) => {
    const k = katalog.kolory.find((c) => c.indeks === ind);
    if (!k) return ind;
    if (k.naZamowienie) return `na zamówienie${projekt.koloryWlasne?.[ind] ? `: ${projekt.koloryWlasne[ind].kolor}` : ''}`;
    return k.ral ? `${k.kolor} RAL ${k.ral}` : k.kolor;
  };
  const ekran = (ind: string) => projekt.koloryWlasne?.[ind]?.ekran ?? katalog.kolory.find((k) => k.indeks === ind)?.ekran ?? '#ccc';
  const naZamowienie = [...new Set([projekt.kolorTla, ...projekt.obrys.flatMap((o) => (o.indeks ? [o.indeks] : [])), ...projekt.strefy.map((s) => s.indeks)])]
    .filter((ind) => katalog.kolory.find((k) => k.indeks === ind)?.naZamowienie);

  const wyborKoloru = (value: string, onChange: (v: string) => void) => (
    <span className="wyborKoloru">
      <i style={{ background: ekran(value) }} />
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {kolory.map((k) => <option key={k.indeks} value={k.indeks}>{kolorNazwa(k.indeks)} · {k.indeks}</option>)}
      </select>
    </span>
  );

  const farby = [...katalog.farby, ...(projekt.farbyWlasne ?? [])];
  const farba = (id: string) => farby.find((f) => f.id === id) ?? { id, nazwa: id, ekran: '#ffffff' };
  const boiska = projekt.boiska ?? [];
  const geometrie = usunZbedneLinieKoncowe(boiska.map((b) => (b.ukryte ? null : boiskoNaRysunku(b, model.bokPlytkiCm, 'siatka' in wynik ? wynik.siatka : undefined))));
  const boiskaGeo = geometrie.map((g, i) => (g ? { geo: g, kolor: farba(boiska[i].farba).ekran } : null));
  const zest = 'zest' in wynik ? wynik.zest : null;
  const logoDane = (() => {
    if (!projekt.logo) return null;
    try {
      const o = osadzSvg(projekt.logo.svg);
      return { ...o, ...polozenieLogo(projekt.logo, o, model.bokPlytkiCm) };
    } catch { return null; }
  })();
  const legenda = [...new Set(boiska.filter((b) => !b.ukryte).map((b) => b.farba))].map((f) => ({
    nazwa: farba(f).nazwa, ekran: farba(f).ekran,
    sporty: [...new Set(boiska.filter((b) => b.farba === f && !b.ukryte).map((b) => opisSportu(b.sport).nazwa.split(' – ')[0].split(' (')[0]))],
  }));
  const nazwaPliku = `Plan boiska ${tytulProjektu(projekt.obrys, model)}${projekt.arkusz?.miejscowosc ? ' ' + projekt.arkusz.miejscowosc : ''}`.replace(/[^\p{L}\p{N} ._-]/gu, '');
  const wym = 'wym' in wynik ? wynik.wym : null;
  const glowny = projekt.obrys.find((o) => o.tryb === 'dodaj');

  return (
    <div className="aplikacja">
      <header>
        <div className="marka">Courty <b>projektant boisk</b></div>
        <div className="tytul">
          {model.nazwa} · Plan boiska {tytulProjektu(projekt.obrys, model)}
        </div>
        {komunikat && <div className="ostrzezenie" onClick={() => setKomunikat(null)}>⚠ {komunikat}</div>}
        <div className="akcje">
          <button onClick={cofnij} disabled={poz === 0} title="Ctrl+Z">Cofnij</button>
          <button onClick={ponow} disabled={poz >= historia.length - 1} title="Ctrl+Y">Ponów</button>
          <span className="sep" />
          <button onClick={() => { zmien(() => nowyProjekt()); setZazn(null); }}>Nowy</button>
          <button onClick={() => { zmien(() => structuredClone(wzorWarszawa)); setZazn(null); }}>Wzór Warszawa</button>
          <label className="przycisk">Otwórz…<input type="file" accept=".boisko,.json" hidden onChange={(e) => e.target.files?.[0] && otworz(e.target.files[0])} /></label>
          <button className="glowny" onClick={zapisz}>Zapisz projekt</button>
        </div>
      </header>

      <aside className="lewy">
        <div className="zakladki">
          <button className={zakladka === 'nawierzchnia' ? 'aktywny' : ''} onClick={() => setZakladka('nawierzchnia')}>Nawierzchnia</button>
          <button className={zakladka === 'boiska' ? 'aktywny' : ''} onClick={() => setZakladka('boiska')}>Boiska i linie{boiska.length ? ` (${boiska.length})` : ''}</button>
          <button className={zakladka === 'arkusz' ? 'aktywny' : ''} onClick={() => setZakladka('arkusz')}>Arkusz</button>
        </div>
        {zakladka === 'boiska' && (
          <>
            <section>
              <h3>Dodaj boisko</h3>
              <div className="dodajBoisko">
                <select value={nowySport} onChange={(e) => setNowySport(e.target.value as SportId)}>
                  {SPORTY.map((sp) => <option key={sp.id} value={sp.id}>{sp.nazwa}</option>)}
                </select>
                <button className="glowny" onClick={dodajBoisko}>Dodaj</button>
              </div>
              <p className="maly">Boisko staje na środku zaznaczonego pola (np. pola gry z sekcji „Kolory płytek”), a gdy nic nie jest zaznaczone, na środku głównego prostokąta. Linie są dopasowane do siatki: każda leży na łączeniu albo na środku płytki. Boisko łapiesz myszą i przeciągasz na miejsce. Rozmiar zmieniasz, ciągnąc za uchwyty na rogach i krawędziach (o całe płytki; róg z Shift zachowuje proporcje). Przycisk ⧉ powiela boisko, a kłódka 🔒 blokuje gotowe boisko, żeby nie przesunąć go przy dokładaniu kolejnych; poprawki robisz polami x i y albo strzałkami (pół płytki, z Shift 5 płytek). Widok przesuwasz z przytrzymaną spacją. Linie, które wypadają przy granicy dwóch kolorów płytek, przechodzą dokładnie na tę granicę.</p>
              <p className="maly">{opisSportu(nowySport).przepisy}.</p>
            </section>
            <section>
              <h3>Logo inwestora</h3>
              {!projekt.logo && (
                <>
                  <label className="przycisk">Wczytaj logo (SVG, PDF, AI)…<input type="file" accept=".svg,image/svg+xml,.pdf,application/pdf,.ai,.eps" hidden onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    try {
                      const rozsz = f.name.toLowerCase().split('.').pop();
                      if (rozsz === 'eps') throw new Error('pliku EPS nie da się odczytać w przeglądarce. Zapisz logo jako PDF, AI (zgodny z PDF) albo SVG.');
                      const tekst = rozsz === 'pdf' || rozsz === 'ai' ? await pdfDoSvg(await f.arrayBuffer()) : await f.text();
                      const o = osadzSvg(tekst);
                      const r = glowny ?? { x: 0, y: 0, w: 10, h: 10 };
                      const szer = Math.round(Math.min(400, (Math.min(r.w, r.h) * model.bokPlytkiCm) / 3));
                      zmien((p) => { p.logo = { nazwa: f.name, svg: tekst, x2: 2 * r.x + r.w, y2: 2 * r.y + r.h, szerokoscCm: szer, obrot: 0 }; return p; });
                      void o;
                    } catch (err) { setKomunikat(`Nie udało się wczytać logo: ${(err as Error).message}`); }
                  }} /></label>
                  <p className="maly">Plik wektorowy SVG, PDF albo AI (zapisany ze zgodnością z PDF – tak zapisuje Illustrator domyślnie). EPS trzeba najpierw zapisać jako PDF. Napisy w logo najlepiej zamienić na krzywe. Logo staje na środku głównego prostokąta; wielkość i miejsce ustawiasz poniżej. Logo jest malowane z szablonu, a ekipa liczy z rysunku, na których płytkach leży.</p>
                </>
              )}
              {projekt.logo && (() => {
                const l = projekt.logo;
                const ust = (f: (q: NonNullable<Projekt['logo']>) => void) => zmien((p) => { f(p.logo!); return p; });
                return (
                  <div className="element">
                    <div className="naglowek"><b>{l.nazwa}</b><button className="usun" title="Usuń logo" onClick={() => zmien((p) => { delete p.logo; return p; })}>×</button></div>
                    {!logoDane && <p className="ostrzezenie">⚠ Nie udało się odczytać pliku SVG.</p>}
                    <span className="pola dwa">
                      szer. [cm]<input type="number" min={10} step={1} value={l.szerokoscCm} onChange={(e) => e.target.value !== '' && ust((q) => { q.szerokoscCm = Math.max(10, Number(e.target.value)); })} />
                      wys. [cm]<input type="number" disabled value={logoDane ? Math.round(logoDane.wysCm) : ''} />
                    </span>
                    <span className="pola dwa">
                      środek x<input type="number" step={0.5} value={l.x2 / 2} onChange={(e) => e.target.value !== '' && ust((q) => { q.x2 = Math.round(Number(e.target.value) * 2); })} />
                      y<input type="number" step={0.5} value={l.y2 / 2} onChange={(e) => e.target.value !== '' && ust((q) => { q.y2 = Math.round(Number(e.target.value) * 2); })} />
                    </span>
                    <div className="wiersz">Obrót
                      <span className="przyciski">
                        {([0, 90, 180, 270] as const).map((o) => <button key={o} className={l.obrot === o ? 'aktywny' : ''} onClick={() => ust((q) => { q.obrot = o; })}>{o}°</button>)}
                      </span>
                    </div>
                    {glowny && <button onClick={() => ust((q) => { q.x2 = 2 * glowny.x + glowny.w; q.y2 = 2 * glowny.y + glowny.h; })}>Na środek głównego prostokąta</button>}
                    {logoDane && <p className="maly">Logo leży na płytkach: w poziomie od {Math.floor(logoDane.x1) + 1} do {Math.ceil(logoDane.x2)}, w pionie od {Math.floor(logoDane.y1) + 1} do {Math.ceil(logoDane.y2)} (licząc od lewego górnego rogu siatki).</p>}
                  </div>
                );
              })()}
            </section>
            <section>
              <h3>Boiska na nawierzchni</h3>
              {boiska.length === 0 && <p className="maly">Brak boisk. Wybierz sport i kliknij „Dodaj”.</p>}
              {boiska.map((b, i) => {
                const op = opisSportu(b.sport);
                const wlasna = projekt.farbyWlasne?.find((f) => f.id === b.farba);
                return (
                  <div key={i} className={`element ${zazn?.rodzaj === 'boisko' && zazn.i === i ? 'wybrany' : ''} ${b.zablokowane ? 'zablokowany' : ''}`} onClick={() => setZazn({ rodzaj: 'boisko', i })} onFocus={() => setZazn({ rodzaj: 'boisko', i })}>
                    <div className="naglowek">
                      <b>{op.nazwa}</b>
                      <label className="maly" title="Ukryj na rysunku"><input type="checkbox" checked={!b.ukryte} onChange={(e) => zmienBoisko(i, (q) => (q.ukryte = !e.target.checked))} /> widoczne</label>
                      <button className={`klodka ${b.zablokowane ? 'aktywny' : ''}`} title={b.zablokowane ? 'Odblokuj boisko' : 'Zablokuj boisko (nie da się go przesunąć ani zmienić)'}
                        onClick={(e) => { e.stopPropagation(); zmienBoisko(i, (q) => { if (q.zablokowane) delete q.zablokowane; else q.zablokowane = true; }); }}>
                        {b.zablokowane ? '🔒' : '🔓'}
                      </button>
                      <button title="Powiel boisko (kopia obok, z tymi samymi wymiarami i farbą)" onClick={(e) => {
                        e.stopPropagation();
                        zmien((p) => { const k = structuredClone(p.boiska![i]); delete k.zablokowane; k.x2 += 10; k.y2 += 10; p.boiska!.splice(i + 1, 0, k); return p; });
                        setZazn({ rodzaj: 'boisko', i: i + 1 });
                      }}>⧉</button>
                      <button className="usun" title={b.zablokowane ? 'Najpierw odblokuj boisko' : 'Usuń'} disabled={b.zablokowane} onClick={(e) => { e.stopPropagation(); zmien((p) => (p.boiska!.splice(i, 1), p)); setZazn(null); }}>×</button>
                    </div>
                    {b.zablokowane && <p className="maly">Boisko zablokowane: nie można go złapać, przesunąć ani zmienić. Odblokujesz je kłódką.</p>}
                    <fieldset className="blokada" disabled={!!b.zablokowane}>
                    <label className="wiersz">Farba linii
                      <span className="wyborKoloru">
                        <i style={{ background: farba(b.farba).ekran }} />
                        <select value={b.farba} onChange={(e) => (e.target.value === '+' ? dodajFarbe(i) : zmienBoisko(i, (q) => (q.farba = e.target.value)))}>
                          {farby.map((f) => <option key={f.id} value={f.id}>{f.nazwa}</option>)}
                          <option value="+">+ kolor niestandardowy…</option>
                        </select>
                      </span>
                    </label>
                    {wlasna && (
                      <div className="naZamowienie">
                        <input value={wlasna.nazwa} placeholder="nazwa koloru" onChange={(e) => zmien((p) => { p.farbyWlasne!.find((f) => f.id === wlasna.id)!.nazwa = e.target.value; return p; })} />
                        <span />
                        <input type="color" value={wlasna.ekran} title="kolor na ekranie" onChange={(e) => zmien((p) => { p.farbyWlasne!.find((f) => f.id === wlasna.id)!.ekran = e.target.value; return p; })} />
                      </div>
                    )}
                    <div className="wiersz">Obrót
                      <span className="przyciski">
                        {([0, 90, 180, 270] as const).map((o) => (
                          <button key={o} className={b.obrot === o ? 'aktywny' : ''} onClick={() => zmienBoisko(i, (q) => (q.obrot = o))}>{o}°</button>
                        ))}
                      </span>
                    </div>
                    <span className="pola dwa">
                      środek x<input type="number" step={0.5} value={b.x2 / 2} onChange={(e) => e.target.value !== '' && zmienBoisko(i, (q) => (q.x2 = Math.round(Number(e.target.value) * 2)))} />
                      y<input type="number" step={0.5} value={b.y2 / 2} onChange={(e) => e.target.value !== '' && zmienBoisko(i, (q) => (q.y2 = Math.round(Number(e.target.value) * 2)))} />
                    </span>
                    {glowny && <button onClick={() => zmienBoisko(i, (q) => { q.x2 = 2 * glowny.x + glowny.w; q.y2 = 2 * glowny.y + glowny.h; })}>Na środek głównego prostokąta</button>}
                    <p className="maly">Środek {b.x2 % 2 === 0 ? 'na łączeniu płytek' : 'na środku płytki'} (x), {b.y2 % 2 === 0 ? 'na łączeniu płytek' : 'na środku płytki'} (y).</p>
                    <span className="pola dwa">
                      {jedenKosz(b.sport) ? 'szer. [cm]' : 'dł. [cm]'}<input type="number" step={1} value={jedenKosz(b.sport) ? b.szerokosc ?? op.szerokosc : b.dlugosc ?? op.dlugosc}
                        onChange={(e) => e.target.value !== '' && zmienBoisko(i, (q) => { const v = Number(e.target.value); if (jedenKosz(q.sport)) q.szerokosc = v === op.szerokosc ? undefined : v; else q.dlugosc = v === op.dlugosc ? undefined : v; })} />
                      {jedenKosz(b.sport) ? 'boczne [cm]' : 'szer. [cm]'}<input type="number" step={1} min={0} value={jedenKosz(b.sport) ? b.dlugosc ?? op.dlugosc : b.szerokosc ?? op.szerokosc}
                        onChange={(e) => e.target.value !== '' && zmienBoisko(i, (q) => { const v = Number(e.target.value); if (jedenKosz(q.sport)) q.dlugosc = v === op.dlugosc ? undefined : v; else q.szerokosc = v === op.szerokosc ? undefined : v; })} />
                    </span>
                    {(b.sport === 'koszykowka' || b.sport === 'reczna') && (
                      <label className="wiersz przelacznik"><input type="checkbox" checked={!b.bezSrodka} onChange={(e) => zmienBoisko(i, (q) => { if (e.target.checked) delete q.bezSrodka; else q.bezSrodka = true; })} />
                        {b.sport === 'koszykowka' ? 'Linia i koło środkowe' : 'Linia środkowa'}</label>
                    )}
                    {boiskaGeo[i]?.geo.ostrzezenia.map((o, k) => <p key={k} className="ostrzezenie">⚠ {o}</p>)}
                    {jedenKosz(b.sport) && <p className="maly">Szerokość = długość linii końcowej (proste łuku 0,90 m od jej końców; przy szerokości poniżej 15 m sam łuk). „Boczne” = długość linii bocznych od linii końcowej, 0 = bez linii bocznych.</p>}
                    {SLUPKI[b.sport] !== undefined && (
                      <span className="pola dwa">
                        słupki od linii [cm]<input type="number" step={1} value={b.slupki ?? SLUPKI[b.sport]}
                          onChange={(e) => e.target.value !== '' && zmienBoisko(i, (q) => { const v = Number(e.target.value); q.slupki = v === SLUPKI[q.sport] ? undefined : v; })} />
                      </span>
                    )}
                    {(b.dlugosc !== undefined || b.szerokosc !== undefined || b.slupki !== undefined) && (
                      <button onClick={() => zmienBoisko(i, (q) => { delete q.dlugosc; delete q.szerokosc; delete q.slupki; })}>Wymiary wg przepisów</button>
                    )}
                    {!jedenKosz(b.sport) && (b.dlugosc !== undefined || b.szerokosc !== undefined) && <p className="maly">Zmniejszone boisko: pola przy koszu, bramce i siatce oraz łuki zostają wg przepisów i są ucinane na granicy boiska. Linie ograniczające przy samej krawędzi nawierzchni (do pół płytki) nie są malowane.</p>}
                    </fieldset>
                  </div>
                );
              })}
            </section>
          </>
        )}
        {zakladka === 'arkusz' && (() => {
          const a = projekt.arkusz ?? {};
          const ust = (f: (q: DaneArkusza) => void) => zmien((p) => { p.arkusz ??= {}; f(p.arkusz); return p; });
          const pole = (et: string, klucz: 'miejscowosc' | 'podtytul' | 'inwestor' | 'adresBudowy' | 'przedmiot' | 'autor' | 'data' | 'nrRysunku', ph = '') => (
            <label className="poleArkusza">{et}<input value={a[klucz] ?? ''} placeholder={ph} onChange={(e) => ust((q) => { q[klucz] = e.target.value || undefined; })} /></label>
          );
          const hist = a.historia ?? [];
          return (
            <>
              <section>
                <h3>Eksport</h3>
                <div className="eksport">
                  {(['projekt', 'wizualizacja'] as const).map((w) => (
                    <button key={w} className={w === 'projekt' ? 'glowny' : ''} disabled={eksportuje} onClick={async () => {
                      const el = (w === 'projekt' ? arkuszRef : wizRef).current;
                      if (!el) return;
                      setEksportuje(true);
                      try { await zapiszPlik(`${nazwaPliku} - ${w === 'projekt' ? 'projekt' : 'wizualizacja 2D'}.pdf`, await arkuszDoPdf(el), 'application/pdf'); }
                      catch (e) { setKomunikat(`Nie udało się utworzyć PDF: ${(e as Error).message}`); }
                      finally { setEksportuje(false); }
                    }}>{eksportuje ? 'Tworzę PDF…' : w === 'projekt' ? 'PDF – projekt' : 'PDF – wizualizacja 2D'}</button>
                  ))}
                  <button disabled={!zest} onClick={async () => {
                    try {
                      const a = projekt.arkusz ?? {};
                      const blob = await zestawienieDoExcela(zest!, {
                        tytul: nazwaPliku, model: model.nazwa, wersja: a.wersja, nrRysunku: a.nrRysunku,
                        inwestor: a.inwestor, adresBudowy: a.adresBudowy, wystawil: a.autor, firma: katalog.firma,
                      });
                      await zapiszPlik(`Wydanie z magazynu ${nazwaPliku}.xlsx`, blob, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                    }
                    catch (e) { setKomunikat(`Nie udało się utworzyć pliku Excel: ${(e as Error).message}`); }
                  }}>Dokument wydania (Excel)</button>
                </div>
                <p className="maly">„Projekt” to arkusz wykonawczy (siatka, wymiary, linie, zestawienie). „Wizualizacja 2D” to wersja dla inwestora: samo boisko w kolorach z liniami i logo, bez siatki, wymiarów i zestawienia. Excel to zlecenie wydania z magazynu do druku na A4 (z kolumną „Wydano” i podpisami); arkusz „Dane” ma same pozycje do kopiowania.</p>
              </section>
              <section>
                <h3>Arkusz</h3>
                <div className="wiersz">Podgląd
                  <span className="przyciski">
                    <button className={wariant === 'projekt' ? 'aktywny' : ''} onClick={() => setWariant('projekt')}>Projekt</button>
                    <button className={wariant === 'wizualizacja' ? 'aktywny' : ''} onClick={() => setWariant('wizualizacja')}>Wizualizacja 2D</button>
                  </span>
                </div>
                <div className="wiersz">Układ
                  <span className="przyciski">
                    <button className={a.orientacja !== 'pionowa' ? 'aktywny' : ''} onClick={() => ust((q) => { delete q.orientacja; })}>A3 poziomo</button>
                    <button className={a.orientacja === 'pionowa' ? 'aktywny' : ''} onClick={() => ust((q) => { q.orientacja = 'pionowa'; })}>A3 pionowo</button>
                  </span>
                </div>
                <label className="wiersz przelacznik"><input type="checkbox" checked={!!a.widokBezSiatki} onChange={(e) => ust((q) => { if (e.target.checked) q.widokBezSiatki = true; else delete q.widokBezSiatki; })} /> Na projekcie dodatkowy widok bez siatki</label>
                <label className="poleArkusza">Wersja projektu<input type="number" min={1} step={1} value={a.wersja ?? 1} onChange={(e) => e.target.value !== '' && ust((q) => { q.wersja = Math.max(1, Math.round(Number(e.target.value))); })} /></label>
                {pole('Miejscowość (do tytułu)', 'miejscowosc', 'np. Warszawa')}
                {pole('Podtytuł', 'podtytul', 'RZUT POGLĄDOWY')}
                <p className="maly">Tytuł: Plan boiska {tytulProjektu(projekt.obrys, model)}{a.miejscowosc ? ` ${a.miejscowosc}` : ''}</p>
              </section>
              <section>
                <h3>Tabelka rysunkowa</h3>
                {pole('Inwestor', 'inwestor')}
                {pole('Adres budowy', 'adresBudowy')}
                {pole('Przedmiot', 'przedmiot')}
                {pole('Opracował', 'autor', 'np. mgr inż. B. Duda')}
                {pole('Data', 'data', new Date().toLocaleDateString('pl-PL'))}
                {pole('Nr rysunku', 'nrRysunku')}
              </section>
              <section>
                <h3>Historia zmian</h3>
                {hist.map((h, i) => (
                  <div key={i} className="historia">
                    <input value={h.wersja} placeholder="wer." onChange={(e) => ust((q) => { q.historia![i].wersja = e.target.value; })} />
                    <input value={h.data} placeholder="data" onChange={(e) => ust((q) => { q.historia![i].data = e.target.value; })} />
                    <input value={h.opis} placeholder="opis zmiany" onChange={(e) => ust((q) => { q.historia![i].opis = e.target.value; })} />
                    <button className="usun" title="Usuń" onClick={() => ust((q) => { q.historia!.splice(i, 1); })}>×</button>
                  </div>
                ))}
                <button onClick={() => ust((q) => { (q.historia ??= []).push({ wersja: String(a.wersja ?? 1), data: new Date().toLocaleDateString('pl-PL'), opis: '' }); })}>+ Dodaj zmianę</button>
              </section>
            </>
          );
        })()}
        {zakladka === 'nawierzchnia' && (<>
        <section>
          <h3>Płytki</h3>
          <label className="wiersz">Model
            <select value={projekt.modelId} onChange={(e) => zmienModel(e.target.value)}>
              {katalog.modele.map((m) => <option key={m.id} value={m.id}>{m.nazwa} ({m.bokPlytkiCm.toString().replace('.', ',')} cm)</option>)}
            </select>
          </label>
          <label className="wiersz" title="Kolor głównego prostokąta i pól bez własnego koloru">Kolor tła
            {wyborKoloru(projekt.kolorTla, (v) => zmien((p) => ((p.kolorTla = v), p)))}
          </label>
          {naZamowienie.map((ind) => {
            const w = projekt.koloryWlasne?.[ind] ?? { kolor: '', ral: '', ekran: '#888888' };
            const ust = (f: (q: { kolor: string; ral: string | null; ekran: string }) => void) =>
              zmien((p) => { const q = { ...w }; f(q); p.koloryWlasne = { ...p.koloryWlasne, [ind]: q }; return p; });
            return (
              <div key={ind} className="naZamowienie">
                <div className="maly">Kolor na zamówienie ({ind})</div>
                <input placeholder="nazwa koloru" value={w.kolor} onChange={(e) => ust((q) => (q.kolor = e.target.value))} />
                <input placeholder="RAL" value={w.ral ?? ''} onChange={(e) => ust((q) => (q.ral = e.target.value || null))} />
                <input type="color" value={w.ekran} onChange={(e) => ust((q) => (q.ekran = e.target.value))} title="kolor na ekranie" />
              </div>
            );
          })}
        </section>

        <section>
          <h3>Rysowanie</h3>
          <div className="narzedzia">
            {NARZEDZIA.map((n) => (
              <button key={n.id} className={narzedzie === n.id ? 'aktywny' : ''} onClick={() => setNarzedzie(n.id)} title={n.opis}>{n.nazwa}</button>
            ))}
          </div>
          {narzedzie === 'strefa' && (
            <label className="wiersz">Kolor strefy {wyborKoloru(kolorStrefy, setKolorStrefy)}</label>
          )}
          <p className="maly">{NARZEDZIA.find((n) => n.id === narzedzie)!.opis}. Wszystko przyciąga się do całych płytek. Przytrzymaj spację, żeby przesuwać widok.</p>
          <label className="wiersz przelacznik"><input type="checkbox" checked={pokazSiatke} onChange={(e) => setPokazSiatke(e.target.checked)} /> Pokaż siatkę płytek</label>
        </section>

        <section>
          <h3>Obrys nawierzchni</h3>
          <p className="maly">Kształt nawierzchni, czyli gdzie leżą płytki. Pierwszy prostokąt to główne boisko (z niego liczony jest tytuł). Kolejne dodają płytki (występy) albo je odejmują. Kolory ustawiasz w sekcji „Kolory płytek”.</p>
          {projekt.obrys.map((o, i) => (
            <div key={i} className={`element ${zazn?.rodzaj === 'obrys' && zazn.i === i ? 'wybrany' : ''}`} onClick={() => setZazn({ rodzaj: 'obrys', i })} onFocus={() => setZazn({ rodzaj: 'obrys', i })}>
              <div className="naglowek">
                <b>{o === glowny ? 'Główny prostokąt' : o.tryb === 'dodaj' ? 'Dodaj' : 'Odejmij'}</b>
                <span className="maly">{o.w}×{o.h}</span>
                {projekt.obrys.length > 1 && <button className="usun" title="Usuń" onClick={(e) => { e.stopPropagation(); zmien((p) => (p.obrys.splice(i, 1), p)); setZazn(null); }}>×</button>}
              </div>
              <PolaProstokata r={o} upd={(f: (r: OperacjaObrysu) => void) => zmien((p) => (f(p.obrys[i]), p))} />
            </div>
          ))}
        </section>

        <section>
          <h3>Kolory płytek</h3>
          <p className="maly">Główny prostokąt ma kolor tła (sekcja „Płytki”). Pola dodane w obrysie mają tu swój kolor; ich wymiar zmieniasz w obrysie. Strefy (pola gry, pasy, pola trzech sekund) leżą na wierzchu, późniejsza przykrywa wcześniejszą.</p>
          {projekt.obrys.map((o, i) => o.tryb !== 'dodaj' || o === glowny ? null : (
            <div key={`o${i}`} className={`element wystep ${zazn?.rodzaj === 'obrys' && zazn.i === i ? 'wybrany' : ''}`} onClick={() => setZazn({ rodzaj: 'obrys', i })} onFocus={() => setZazn({ rodzaj: 'obrys', i })}>
              <div className="naglowek"><b>Pole z obrysu</b><span className="maly">{o.w}×{o.h}, x {o.x}, y {o.y}</span></div>
              {wyborKoloru(o.indeks ?? projekt.kolorTla, (v) => zmien((p) => ((p.obrys[i].indeks = v), p)))}
            </div>
          ))}
          {projekt.strefy.length === 0 && <p className="maly">Brak stref – pola w swoich kolorach z obrysu.</p>}
          {projekt.strefy.map((s, i) => (
            <div key={i} className={`element ${zazn?.rodzaj === 'strefa' && zazn.i === i ? 'wybrany' : ''}`} onClick={() => setZazn({ rodzaj: 'strefa', i })} onFocus={() => setZazn({ rodzaj: 'strefa', i })}>
              <div className="naglowek">
                <input className="opis" placeholder="opis strefy" value={s.opis ?? ''} onChange={(e) => zmien((p) => ((p.strefy[i].opis = e.target.value), p))} />
                <span className="maly">{s.w}×{s.h}</span>
                <button title="Wyżej" disabled={i === 0} onClick={(e) => { e.stopPropagation(); zmien((p) => { [p.strefy[i - 1], p.strefy[i]] = [p.strefy[i], p.strefy[i - 1]]; return p; }); setZazn({ rodzaj: 'strefa', i: i - 1 }); }}>↑</button>
                <button title="Niżej" disabled={i === projekt.strefy.length - 1} onClick={(e) => { e.stopPropagation(); zmien((p) => { [p.strefy[i + 1], p.strefy[i]] = [p.strefy[i], p.strefy[i + 1]]; return p; }); setZazn({ rodzaj: 'strefa', i: i + 1 }); }}>↓</button>
                <button className="usun" title="Usuń" onClick={(e) => { e.stopPropagation(); zmien((p) => (p.strefy.splice(i, 1), p)); setZazn(null); }}>×</button>
              </div>
              {wyborKoloru(s.indeks, (v) => zmien((p) => ((p.strefy[i].indeks = v), p)))}
              <PolaProstokata r={s} upd={(f: (r: Strefa) => void) => zmien((p) => (f(p.strefy[i]), p))} />
            </div>
          ))}
        </section>
        </>)}
      </aside>

      <main>
        {zakladka === 'arkusz' && 'siatka' in wynik && wynik.siatka && zest ? (
          <div className="podgladArkusza">
            {(['projekt', 'wizualizacja'] as const).map((w) => (
              <div key={w} className={w === wariant ? 'arkuszWidoczny' : 'arkuszUkryty'}>
            <Arkusz ref={w === 'projekt' ? arkuszRef : wizRef} wariant={w} projekt={projekt} katalog={katalog} model={model} siatka={wynik.siatka} zest={zest}
              boiska={boiskaGeo.flatMap((b, i) => (b ? [{ ...b, kontrolne: boiska.findIndex((q) => !q.ukryte && q.sport === boiska[i].sport) === i }] : []))}
              legenda={legenda} kolorEkranu={ekran} logo={logoDane ?? undefined} glowny={glowny} />
              </div>
            ))}
          </div>
        ) : 'siatka' in wynik && wynik.siatka ? (
          <Rzut projekt={projekt} siatka={wynik.siatka} katalog={katalog} model={model} narzedzie={narzedzie}
            pokazSiatke={pokazSiatke} spacja={spacja} zaznaczenie={zazn}
            boiska={boiskaGeo.flatMap((b, i) => (b ? [{ ...b, i, dane: boiska[i] }] : []))} trybBoisk={zakladka === 'boiska'}
            onWybierzBoisko={(i) => setZazn(i === null ? null : { rodzaj: 'boisko', i })}
            onPrzesunBoisko={(i, dx2, dy2) => zmienBoisko(i, (q) => { q.x2 += dx2; q.y2 += dy2; })}
            onZmienBoisko={(i, nowy) => zmien((p) => { p.boiska![i] = structuredClone(nowy); return p; })}
            logo={logoDane ? { html: logoDane.html, transform: logoDane.transform } : undefined}
            onNarysuj={narysuj} />
        ) : <div className="komunikat">{'blad' in wynik ? wynik.blad : ''}</div>}
      </main>

      <aside className="prawy">
        {boiska.length > 0 && (
          <section>
            <h3>Legenda linii</h3>
            {[...new Set(boiska.map((b) => b.farba))].map((f) => (
              <div key={f} className="legenda">
                <i style={{ background: farba(f).ekran }} />
                <b>{farba(f).nazwa}</b>
                <span>{[...new Set(boiska.filter((b) => b.farba === f).map((b) => opisSportu(b.sport).nazwa.split(' – ')[0]))].join(', ')}</span>
              </div>
            ))}
            <p className="maly">Linie 5 cm, malowane po ułożeniu płytek.</p>
          </section>
        )}
        {wym && glowny && (
          <section>
            <h3>Wymiary</h3>
            <table className="tabela">
              <tbody>
                <tr><td>Główny prostokąt</td><td>{etykietaWymiaru(glowny.w, model)}<br />{etykietaWymiaru(glowny.h, model)}</td></tr>
                <tr><td>Całość bez obrzeża</td><td>{formatCm(wym.bezObrzezaCm.x * 100)} × {formatCm(wym.bezObrzezaCm.y * 100)} cm</td></tr>
                <tr><td>Całość z obrzeżem</td><td>{formatCm(wym.zObrzezemCm.x * 100)} × {formatCm(wym.zObrzezemCm.y * 100)} cm</td></tr>
                <tr><td>Tytuł</td><td><b>{tytulProjektu(projekt.obrys, model)}</b></td></tr>
              </tbody>
            </table>
          </section>
        )}
        {zest && (
          <section>
            <h3>Zestawienie materiałów</h3>
            <table className="tabela zestawienie">
              <thead><tr><th>Indeks</th><th>Nazwa</th><th className="l">Ilość</th></tr></thead>
              <tbody>
                {zest.pozycje.filter((p) => p.rodzaj === 'plytka').map((p) => (
                  <tr key={p.indeks}><td>{p.indeks}</td><td><i className="kropka" style={{ background: p.ekran }} />{p.nazwa}</td><td className="l">{fmtSzt(p.ilosc)} {p.jednostka}</td></tr>
                ))}
                <tr className="razem"><td /><td>Płytki razem</td><td className="l">{fmtSzt(zest.plytkiRazem)} szt.</td></tr>
                {zest.pozycje.filter((p) => p.rodzaj !== 'plytka').map((p) => (
                  <tr key={p.indeks}><td>{p.indeks}</td><td>{p.nazwa}</td><td className="l">{fmtSzt(p.ilosc)} {p.jednostka}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="maly">Ilości dokładnie z rysunku, bez zapasu. Obrzeży razem {fmtSzt(zest.ilosci.obrzeza)} szt.{zest.ilosci.narozaWklesle > 0 && `; ${zest.ilosci.narozaWklesle} naroża wklęsłe docinane na miejscu`}.</p>
            {zest.ostrzezenia.map((o, i) => <p key={i} className="ostrzezenie">⚠ {o}</p>)}
          </section>
        )}
        {katalog.ostrzezenia.length > 0 && (
          <section>{katalog.ostrzezenia.map((o, i) => <p key={i} className="ostrzezenie">⚠ {o}</p>)}</section>
        )}
      </aside>
    </div>
  );
}
