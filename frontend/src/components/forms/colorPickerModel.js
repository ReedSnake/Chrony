export const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));

export function normalizeHex(value) {
  const match = /^#?([0-9a-f]{6})$/i.exec((value || '').trim());
  return match ? '#' + match[1].toUpperCase() : null;
}

export function hexToHsv(value) {
  const hex = normalizeHex(value) || '#F5BC5A';
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
  let h = 0;
  if (delta) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h = (h * 60 + 360) % 360;
  }
  return { h, s: max === 0 ? 0 : delta / max, v: max };
}

export function hsvToHex({ h, s, v }) {
  h = ((h % 360) + 360) % 360;
  s = clamp(s); v = clamp(v);
  const chroma = v * s;
  const x = chroma * (1 - Math.abs((h / 60) % 2 - 1));
  const m = v - chroma;
  const [r, g, b] = [[chroma,x,0],[x,chroma,0],[0,chroma,x],[0,x,chroma],[x,0,chroma],[chroma,0,x]][Math.floor(h / 60)];
  return '#' + [r,g,b].map(channel => Math.round((channel + m) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}
