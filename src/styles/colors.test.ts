import fs from 'fs';
import path from 'path';
import { SERVICE_COLORS, Theme } from './colors';
import { contrastRatio, readableOn } from '~/utils/contrast';

const files = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? files(full) : [full];
  });

describe('cores', () => {
  const pairs = [
    ['onAction', 'action'],
    ['onAccent', 'accent'],
    ['ink', 'surface'],
    ['muted', 'surface'],
    ['action', 'surface'],
  ] as const;

  it.each(['light', 'dark'] as const)('[TDD-01] textos têm contraste mínimo de 4,5 no tema %s', (scheme) => {
    const { colors } = Theme[scheme];
    const low = pairs.filter(([text, background]) => contrastRatio(colors[text], colors[background]) < 4.5);
    expect(low).toEqual([]);
  });

  it.each(['light', 'dark'] as const)('[TDD-01] variáveis e valores são iguais no tema %s', (scheme) => {
    const source = fs.readFileSync(path.join(__dirname, 'colors.ts'), 'utf8');
    const block = source.split(`${scheme}: {`)[1].split('colors: {')[0];
    const { colors } = Theme[scheme];
    for (const [token, value] of Object.entries(colors)) {
      const name = token.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      expect(block).toContain(`"--color-${name}": "${value.replace(/[^\d ]/g, '')}"`);
    }
  });

  it('[TDD-02] só a barra de abas usa tabBar', () => {
    const src = path.join(__dirname, '..');
    const users = files(src)
      .filter((file) => file.endsWith('.tsx') && !file.includes('.test.'))
      .filter((file) => /(bg|text|border)-tabBar|colors\??\.tabBar/.test(fs.readFileSync(file, 'utf8')))
      .map((file) => path.basename(file));
    expect(users).toEqual(['tabBar.view.tsx']);
  });

  it('[TDD-01] nenhuma tela usa classe de cor que não existe', () => {
    // O NativeWind ignora em silêncio a classe desconhecida, e o texto fica preto
    const notColors = /^(xs|sm|base|lg|xl|left|center|right|t|b|l|r|x|y|solid|dashed|dotted|transparent|white|black)$/;
    const old = ['Button.tsx: primaryBlue', 'CardService.view.tsx: bold', 'ModalNewService.view.tsx: md'];
    const unknown = files(path.join(__dirname, '..'))
      .filter((file) => file.endsWith('.tsx') && !file.includes('.test.'))
      .flatMap((file) => {
        const source = fs.readFileSync(file, 'utf8');
        const names = source.matchAll(/(?<=[\s`'":])(?:text|bg|border)-([a-zA-Z]+(?:-[a-zA-Z]+)*)(?=[\s`'"/])/g);
        return [...names]
          .map(([, name]) => name.replace(/^[tblrxy]-/, ''))
          .filter((name) => !notColors.test(name) && !(name in Theme.light.colors))
          .map((name) => `${path.basename(file)}: ${name}`);
      });
    expect(unknown.filter((item) => !old.includes(item))).toEqual([]);
  });

  it('[TDD-25] nenhuma tela fixa fundo branco', () => {
    const fixed = files(path.join(__dirname, '..'))
      .filter((file) => file.endsWith('.view.tsx'))
      .filter((file) => /backgroundColor: ['"]#f{3,6}['"]/i.test(fs.readFileSync(file, 'utf8')))
      .map((file) => path.basename(file));
    expect(fixed).toEqual([]);
  });

  it('[TDD-21] escolhe texto legível para qualquer cor de serviço', () => {
    expect(readableOn('#FFFFFF')).toBe('#000000');
    expect(readableOn('#000000')).toBe('#FFFFFF');
    const low = SERVICE_COLORS.filter((color) => contrastRatio(readableOn(color), color) < 4.5);
    expect(low).toEqual([]);
  });
});
