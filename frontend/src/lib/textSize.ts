/**
 * Reader text size. Older and low-vision users need larger type, and the
 * browser's own zoom is easy to miss. The whole interface is built in rem, so
 * scaling the root size scales everything together.
 */
export type TextSize = 'standard' | 'large' | 'larger';

const KEY = 'hb_text_size';
const ROOT_SIZE: Record<TextSize, string> = { standard: '100%', large: '115%', larger: '130%' };
export const TEXT_SIZES: TextSize[] = ['standard', 'large', 'larger'];
export const TEXT_SIZE_LABEL: Record<TextSize, string> = {
  standard: 'Standard',
  large: 'Large',
  larger: 'Largest',
};

export function getTextSize(): TextSize {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === 'large' || saved === 'larger' ? saved : 'standard';
  } catch {
    return 'standard';
  }
}

export function applyTextSize(size: TextSize): void {
  document.documentElement.style.fontSize = ROOT_SIZE[size];
}

export function saveTextSize(size: TextSize): void {
  try {
    localStorage.setItem(KEY, size);
  } catch {
    /* storage can be unavailable; the size still applies for this visit */
  }
  applyTextSize(size);
}
