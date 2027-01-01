/**
 * Uygulama genelinde kullanılan tüm renk sabitleri.
 * Kaynak: AGENTS.md
 * Hiçbir bileşen bu dosya dışında raw hex string kullanmaz.
 */
export const colors = {
  // Arka planlar
  background: '#F6F1E7',
  cardBg: '#FFFDF8',
  glassBg: 'rgba(246,241,231,0.75)',
  glassBgNoBlur: 'rgba(246,241,231,0.94)', // Android: bulanıklık yok, arkadaki yazılar okunmasın
  bottomNavBg: '#12352B',
  // Metin
  textPrimary: '#12352B',
  textSecondary: '#4F6158',
  textMuted: '#6F7B73',
  // Vurgu & sınır
  accent: '#12352B',
  onAccent: '#F6F1E7', // koyu yeşil üzerindeki metin ve simge
  plate: '#E8DDC7', // logodaki tabak beji
  onAccentMuted: 'rgba(232,221,199,0.55)',
  border: 'rgba(255,255,255,0.5)',
  borderSubtle: 'rgba(18,53,43,0.10)',
  // Besin değeri renkleri
  nutrientProtein: '#2F6B57',
  nutrientCarbs: '#B5853A',
  nutrientFats: '#7D8F4E',
  nutrientFiber: '#5E8C7F',
  // Favoriler
  favoriteActive: '#12352B',
  favoriteInactive: '#6F7B73',
  // Katmanlar
  backdrop: 'rgba(10,32,25,0.45)',
  sheetBg: '#FAF7F0',
  photoShadeStart: 'rgba(10,32,25,0.05)',
  photoShadeEnd: 'rgba(10,32,25,0.86)',
  photoShadeTop: 'rgba(10,32,25,0.50)',
  // Hata — uyarılar fark edilsin diye yeşil palete dahil edilmez
  errorText: '#B3261E',
  errorBg: '#FFF5F3',
  errorBorder: '#F2C9C4',
} as const;

export type ColorKey = keyof typeof colors;
