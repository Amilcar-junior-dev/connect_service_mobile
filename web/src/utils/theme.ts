import { contrastRatio, readableOn } from '@app/contrast';

const DEFAULT_COLOR = '#0b1b2b';
const WHITE = '#ffffff';
/** 4,5 é o mínimo para texto; a folga cobre o texto sobre o fundo claro da própria cor. */
const TEXT_CONTRAST = 5.6;

const channels = (color: string): number[] => [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16));
const toHex = (values: number[]): string =>
  `#${values.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;

export interface Theme {
  color: string;
  onColor: string;
  text: string;
  soft: string;
}

/** Cores da página. Só aceita "#RRGGBB"; qualquer outro texto vira a cor padrão. */
export function themeFrom(value: string | null | undefined): Theme {
  const color = value && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : DEFAULT_COLOR;
  let text = color;
  while (contrastRatio(text, WHITE) < TEXT_CONTRAST) text = toHex(channels(text).map((channel) => channel * 0.93));
  return { color, onColor: readableOn(color), text, soft: toHex(channels(color).map((channel) => channel * 0.11 + 255 * 0.89)) };
}
