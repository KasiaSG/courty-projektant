import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { zbudujKatalog, kolorySerii, type Konfiguracja } from '../src/catalog/katalog';
import { wczytajListeZasobow } from '../src/catalog/xlsx';
import { zestawienie } from '../src/calc/zestawienie';
import { zbudujSiatke } from '../src/calc/siatka';
import { etykietaWymiaru, tytulProjektu, wymiarTytulu, wymiaryCalkowite } from '../src/calc/wymiary';
import { wzorWarszawa as warszawa } from '../src/wzory';
import type { Projekt } from '../src/model/projekt';

const buf = (p: string) => {
  const b = readFileSync(p);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const konf = JSON.parse(readFileSync('dane/konfiguracja.json', 'utf8')) as Konfiguracja;
const katalog = zbudujKatalog(
  await wczytajListeZasobow(buf('dane/Płytki - indeksy.xlsx')),
  await wczytajListeZasobow(buf('dane/Obrzeża - indeksy.xlsx')),
  konf,
);
const C2 = katalog.modele.find((m) => m.id === 'C2')!;
const SZAFIR = 'M-20-270-012', SZARY = 'M-20-270-010', NIEB = 'M-20-270-005';
const prost = (w: number, h: number, kolor: string): Projekt => ({
  modelId: 'C2', kolorTla: kolor, obrys: [{ tryb: 'dodaj', x: 0, y: 0, w, h }], strefy: [],
});

describe('katalog', () => {
  it('ma kolory wszystkich modeli i pomija Courty 3, Flex 4 i M-20-260-018', () => {
    expect(katalog.ostrzezenia).toEqual([]);
    expect(kolorySerii(katalog, 'C1')).toHaveLength(10);
    expect(kolorySerii(katalog, 'C2')).toHaveLength(19);
    expect(kolorySerii(katalog, 'CF')).toHaveLength(4);
    expect(kolorySerii(katalog, 'CB')).toHaveLength(1);
    expect(katalog.kolory.some((k) => /^M-20-(280|300)-/.test(k.indeks) || k.indeks === 'M-20-260-018')).toBe(false);
  });
});

describe('wzór Warszawa', () => {
  const z = zestawienie(warszawa, katalog);
  const ilosc = (ind: string) => z.pozycje.find((p) => p.indeks === ind)!.ilosc;
  it('zestawienie jak na arkuszu', () => {
    expect(z.plytkiRazem).toBe(16850);
    expect(ilosc(NIEB)).toBe(1672);
    expect(ilosc(SZARY)).toBe(11190);
    expect(ilosc(SZAFIR)).toBe(3988);
    expect(z.ilosci.obrzeza).toBe(532);
    expect(ilosc('M-20-260-009')).toBe(266);
    expect(ilosc('M-20-260-008')).toBe(266);
    expect(ilosc('M-20-260-010')).toBe(8);
    expect(z.ilosci.narozaWklesle).toBe(4);
    expect(z.ostrzezenia).toEqual([]);
  });
  it('nazwy do Excela', () => {
    expect(z.pozycje.find((p) => p.indeks === SZARY)!.nazwa).toBe('Courty 2 szary RAL 7040');
    expect(z.pozycje.find((p) => p.indeks === 'M-20-260-009')!.nazwa).toBe('Obrzeże męskie Courty 2 grafitowe');
    expect(z.pozycje.find((p) => p.indeks === 'M-20-260-010')!.nazwa).toBe('Narożnik Courty 2 grafitowy');
  });
  it('wymiary', () => {
    expect(etykietaWymiaru(59, C2)).toBe('1511,58 [59-szt.C2]');
    expect(etykietaWymiaru(135, C2)).toBe('3458,70 [135-szt.C2]');
    const w = wymiaryCalkowite(zbudujSiatke({ ...warszawa, obrys: [warszawa.obrys[0], warszawa.obrys[1]] }), C2);
    expect(w.zObrzezemCm).toEqual({ x: 3468.7, y: 3238.12 });
  });
  it('tytuł: główny prostokąt bez występów, do pół metra', () => {
    expect(tytulProjektu(warszawa.obrys, C2)).toBe('34.5x31'); // 34,68 × 31,10 m
  });
});

describe('pozostałe wzory', () => {
  it('Przemyśl 77×42', () => {
    const z = zestawienie(prost(77, 42, 'M-20-270-004'), katalog);
    expect([z.plytkiRazem, z.ilosci.obrzeza, z.ilosci.narozniki]).toEqual([3234, 238, 4]);
    const w = wymiaryCalkowite(zbudujSiatke(prost(77, 42, 'M-20-270-004')), C2);
    expect(w.zObrzezemCm).toEqual({ x: 1982.74, y: 1086.04 });
    expect(wymiarTytulu(w.zObrzezemCm.x, w.zObrzezemCm.y)).toBe('20x11');
  });
  it('Białoruś 109×58', () => {
    const z = zestawienie(prost(109, 58, 'M-20-270-003'), katalog);
    expect([z.plytkiRazem, z.ilosci.obrzeza, z.ilosci.narozniki]).toEqual([6322, 334, 4]);
  });
  it('Żyrardów 132×80', () => {
    const z = zestawienie(prost(132, 80, NIEB), katalog);
    expect([z.plytkiRazem, z.ilosci.obrzeza, z.ilosci.narozniki]).toEqual([10560, 424, 4]);
    const w = wymiaryCalkowite(zbudujSiatke(prost(132, 80, NIEB)), C2);
    expect(wymiarTytulu(w.zObrzezemCm.x, w.zObrzezemCm.y)).toBe('34x20.5'); // 33,92 × 20,60 m
  });
});

describe('kolor na zamówienie i Flex', () => {
  it('nazwa koloru na zamówienie', () => {
    const p = prost(10, 10, 'M-20-270-017');
    p.koloryWlasne = { 'M-20-270-017': { kolor: 'zielony butelkowy', ral: '6007', ekran: '#343B29' } };
    expect(zestawienie(p, katalog).pozycje[0].nazwa).toBe('Courty 2 zielony butelkowy RAL 6007 (na zamówienie)');
  });
  it('Flex: sama nazwa koloru, własne obrzeża', () => {
    const z = zestawienie({ ...prost(10, 10, 'M-20-290-001'), modelId: 'CF' }, katalog);
    expect(z.pozycje[0].nazwa).toBe('Courty Flex niebieski');
    expect(z.pozycje.map((p) => p.indeks)).toContain('M-20-290-005');
  });
});

describe('pole dodane w obrysie', () => {
  it('ma własny kolor, a strefy leżą na wierzchu', () => {
    const p = prost(10, 10, SZARY);
    p.obrys.push({ tryb: 'dodaj', x: 10, y: 0, w: 3, h: 4, indeks: NIEB });
    p.strefy.push({ x: 11, y: 0, w: 1, h: 1, indeks: SZAFIR });
    const z = zestawienie(p, katalog);
    const il = (ind: string) => z.pozycje.find((q) => q.indeks === ind)?.ilosc;
    expect([il(SZARY), il(NIEB), il(SZAFIR)]).toEqual([100, 11, 1]);
  });
});

describe('nowe kolory dopisane tylko w pliku z indeksami', () => {
  it('Courty Basic z RAL z palety Courty 2 dostaje nazwę i kolor ekranowy bez zmian w konfiguracji', () => {
    const k = zbudujKatalog(
      [{ indeks: 'M-20-250-001', nazwaMagazynowa: 'Płytka COURTY BASIC pomarańczowa RAL2003' },
       { indeks: 'M-20-250-002', nazwaMagazynowa: 'Płytka modułowa COURTY BASIC, 33x33 szara RAL7040' }],
      [], konf);
    const nowy = k.kolory.find((c) => c.indeks === 'M-20-250-002')!;
    expect([nowy.modelId, nowy.kolor, nowy.ral, nowy.ekran]).toEqual(['CB', 'szary', '7040', '#9DA3A6']);
    expect(k.ostrzezenia.some((o) => o.includes('M-20-250-002'))).toBe(false);
  });
});
