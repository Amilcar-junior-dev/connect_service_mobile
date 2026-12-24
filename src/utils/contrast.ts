/** Aceita "#RRGGBB" e "rgb(r, g, b)". */
const channels = (color: string): number[] =>
  color.startsWith('#')
    ? [1, 3, 5].map((start) => parseInt(color.slice(start, start + 2), 16))
    : (color.match(/\d+/g) ?? []).slice(0, 3).map(Number);

const luminance = (color: string): number => {
  const [red = 0, green = 0, blue = 0] = channels(color).map((value) => {
    const level = value / 255;
    return level <= 0.03928 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

/** Contraste entre duas cores, de 1 a 21. Texto comum pede 4,5 ou mais. */
export const contrastRatio = (first: string, second: string): number => {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
};

const DARK_TEXT = '#000000';
const LIGHT_TEXT = '#FFFFFF';

/** Texto claro ou escuro, o que for mais legível sobre a cor de fundo. */
export const readableOn = (background: string): string =>
  contrastRatio(DARK_TEXT, background) >= contrastRatio(LIGHT_TEXT, background) ? DARK_TEXT : LIGHT_TEXT;
