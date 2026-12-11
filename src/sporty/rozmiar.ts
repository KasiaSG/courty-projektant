// Zmiana rozmiaru boiska przeciąganiem uchwytów (jak w Photoshopie).
// Przeciągana krawędź przesuwa się o całe płytki, przeciwległa zostaje na miejscu,
// więc środek boiska przesuwa się o pół płytki na każdą płytkę zmiany (zostaje w siatce pół-płytek).
import type { Boisko } from '../model/projekt';
import { jedenKosz, opisSportu } from './szablony';

const MIN_CM = 200;

/**
 * ux, uy: który uchwyt (−1 / 0 / +1 w układzie lokalnym boiska: x wzdłuż długości, y wzdłuż szerokości).
 * dx, dy: przesunięcie myszy w płytkach (układ rysunku). proporcje: Shift przy narożniku.
 */
export function zmienRozmiar(b: Boisko, bokCm: number, ux: number, uy: number, dx: number, dy: number, proporcje: boolean): Boisko {
  const op = opisSportu(b.sport);
  const kat = (b.obrot * Math.PI) / 180;
  const cos = Math.round(Math.cos(kat)), sin = Math.round(Math.sin(kat));
  // przesunięcie myszy w układzie lokalnym boiska (w płytkach)
  const lx = dx * cos + dy * sin;
  const ly = -dx * sin + dy * cos;
  const L = b.dlugosc ?? op.dlugosc, S = b.szerokosc ?? op.szerokosc;
  const kosz = jedenKosz(b.sport);

  // ile płytek dochodzi (na zewnątrz +) w każdym kierunku
  let nx = 0, ny = 0;
  if (kosz) {
    if (ux === -1) nx = Math.round(-lx); // jeden kosz: zmienia się tylko długość linii bocznych (strona −x)
  } else if (ux) nx = Math.round(ux * lx);
  if (uy) ny = Math.round(uy * ly);
  if (proporcje && ux && uy && L > 0 && S > 0 && !(kosz && ux !== -1)) {
    const f = ((L + nx * bokCm) / L + (S + ny * bokCm) / S) / 2;
    nx = Math.round(((f - 1) * L) / bokCm);
    ny = Math.round(((f - 1) * S) / bokCm);
  }
  // minimalny rozmiar
  const minL = kosz ? 0 : MIN_CM;
  while (nx < 0 && L + nx * bokCm < minL) nx++;
  while (ny < 0 && S + ny * bokCm < MIN_CM) ny++;

  const nowy: Boisko = { ...b };
  if (nx) nowy.dlugosc = Math.round((L + nx * bokCm) * 100) / 100;
  if (ny) nowy.szerokosc = Math.round((S + ny * bokCm) * 100) / 100;
  // środek: przesunięcie o pół zmiany w stronę przeciąganej krawędzi (w pół-płytkach = liczba płytek)
  const sx = kosz ? 0 : ux * nx, sy = uy * ny;
  nowy.x2 = b.x2 + sx * cos - sy * sin;
  nowy.y2 = b.y2 + sx * sin + sy * cos;
  return nowy;
}
