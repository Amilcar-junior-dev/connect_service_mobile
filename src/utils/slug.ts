const RESERVED = [
  'download', 'login', 'cadastro', 'admin', 'api', 'app',
  'ajuda', 'suporte', 'termos', 'privacidade', 'planos', 'agendar',
];

export const isReservedSlug = (slug: string): boolean => RESERVED.includes(slug);

export const generateSlug = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-|-$/g, '');

/** Cinco endereços para tentar, do nome puro ao sufixo 5. Palavra reservada já começa no sufixo 2. */
export const slugCandidates = (name: string): string[] => {
  const slug = generateSlug(name);
  // A tela de Configurações exige 2 caracteres ou mais
  const base = slug.length < 2 ? ['empresa', slug].filter(Boolean).join('-') : slug;
  const first = RESERVED.includes(base) ? 2 : 1;
  return Array.from({ length: 5 }, (_, index) => {
    const suffix = first + index;
    return suffix === 1 ? base : `${base}-${suffix}`;
  });
};
