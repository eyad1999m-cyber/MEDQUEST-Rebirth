// One mp3 per ayah from everyayah.com, named SSSAAA.mp3. The site must be in media-src in public/_headers.
// This sheikh was the fastest of 40 complete recitations there, measured over ten ayahs (2026-12-29).
const folder = "Saood_ash-Shuraym_64kbps";
export const reciter = "الشيخ سعود الشريم";
const three = (n: number) => String(n).padStart(3, "0");
/** Ayah 0 is the basmala, which is ayah 1 of Al-Fatihah. */
export const soundOf = (surah: number, ayah: number) => `https://everyayah.com/data/${folder}/${ayah ? three(surah) + three(ayah) : "001001"}.mp3`;
