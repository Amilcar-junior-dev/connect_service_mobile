/** Versões antigas gravaram fotos como caminho do aparelho (file://), que não abre em outro lugar. */
export const remoteImage = (url?: string | null): string => (url?.startsWith('http') ? url : '');
