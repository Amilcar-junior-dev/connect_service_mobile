import { generateSlug, slugCandidates } from './slug';

describe('slug', () => {
  it('[TDD-13] gera endereço sem acento nem símbolo', () => {
    expect(generateSlug('  Barbearia do Zé & Cia ')).toBe('barbearia-do-ze-cia');
    expect(generateSlug('-- Studio -- Ana --')).toBe('studio-ana');
  });

  it('[TDD-11] sugere cinco endereços, começando pelo nome puro', () => {
    expect(slugCandidates('Barbearia Central')).toEqual([
      'barbearia-central',
      'barbearia-central-2',
      'barbearia-central-3',
      'barbearia-central-4',
      'barbearia-central-5',
    ]);
  });

  it('[TDD-13] nunca sugere palavra reservada nem endereço vazio', () => {
    expect(slugCandidates('Download')).not.toContain('download');
    expect(slugCandidates('Download')).toHaveLength(5);
    expect(slugCandidates('💈')[0]).toBe('empresa');
    expect(slugCandidates('X')[0]).toBe('empresa-x');
  });
});
