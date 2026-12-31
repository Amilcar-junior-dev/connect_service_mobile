import { formatWithMask, createNumberMask, MaskArray } from 'react-native-mask-input';

export const currencyMaskDef = createNumberMask({
  prefix: ['R', '$', ' '],
  delimiter: '.',
  separator: ',',
  precision: 2,
});

export function formatCurrency(value?: number | string | null): string {
    if (value == null || value === '') return 'R$ 0,00';

    if (typeof value === 'string' && value.includes('R$')) {
        return value;
    }

    const numberFixed = Number(value).toFixed(2);
    const digitsOnly = numberFixed.replace(/\D/g, '');

    const { masked } = formatWithMask({
        text: digitsOnly,
        mask: currencyMaskDef,
    });

    return masked;
}

const digit = /\d/;

/** Máscara de telefone fixo ou celular. Um +55 colado é mantido aqui para o número não ser cortado. */
export function phoneMask(text = ''): MaskArray {
  const digits = text.replace(/\D/g, '');
  // Texto que começa com "(" já está mascarado: ali, 55 é DDD
  const hasCountryCode = !text.startsWith('(') && digits.startsWith('55') && digits.length > 11;
  const isMobile = digits.length - (hasCountryCode ? 2 : 0) > 10;
  return [
    ...(hasCountryCode ? ['+', '5', '5', ' '] : []),
    '(', digit, digit, ')', ' ',
    digit, digit, digit, digit, ...(isMobile ? [digit] : []),
    '-', digit, digit, digit, digit,
  ];
}

/** De "R$ 40,00" para 40. Campo vazio não é zero: devolve nulo. */
export const parseCurrency = (text: string): number | null => {
  const digits = text.replace(/\D/g, '');
  return digits ? Number(digits) / 100 : null;
};
