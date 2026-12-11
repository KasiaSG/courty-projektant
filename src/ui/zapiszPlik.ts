// Zapis pliku u użytkownika. Na stronie opublikowanej w Claude przez platformę (capability „downloads”),
// lokalnie (plik HTML otwarty z dysku, npm run dev) przez zwykłe pobranie.
export async function zapiszPlik(nazwa: string, dane: string | Blob, typ: string): Promise<'zapisano' | 'odrzucono'> {
  const claude = (window as unknown as { claude?: { use: (n: string) => Promise<unknown> } }).claude;
  const dl = claude
    ? ((await claude.use('downloads')) as { save: (r: { filename: string; data: string | Blob }) => Promise<unknown> } | null)
    : null;
  if (dl) {
    try {
      await dl.save({ filename: nazwa, data: dane });
      return 'zapisano';
    } catch (e) {
      const kod = (e as { code?: string }).code;
      if (kod === 'declined') return 'odrzucono';
      throw new Error(`Nie udało się zapisać pliku (${kod ?? String(e)}).`);
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(dane instanceof Blob ? dane : new Blob([dane], { type: typ }));
  a.download = nazwa;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return 'zapisano';
}
