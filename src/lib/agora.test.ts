import { SITE } from '@/config/site';
import { buildShareText as paraula } from '@/games/paraula/logic';
import { buildShareText as connexions } from '@/games/connexions/logic';
import { buildShareText as fils } from '@/games/fils/logic';
import { buildShareText as fondaria } from '@/games/fondaria/logic';
import { buildShareText as mini } from '@/games/mini/logic';
import { agoraComposeUrl, buildAgoraText, shareToAgora, type AgoraEnv } from './agora';

describe('buildAgoraText · Paraula', () => {
  const state = { guesses: ['PLATA', 'TERRA'], status: 'won' as const };
  const text = buildAgoraText(paraula(3, state, 'TERRA', `${SITE.url}/paraula`));

  it('diu Jocmot #número i el resultat', () => {
    expect(text.split('\n')[0]).toBe('Jocmot #3 · Paraula 2/6');
  });
  it('porta la graella d’emojis correcta', () => {
    // PLATA contra TERRA, i després TERRA: tot verd.
    const rows = text.split('\n').filter((l) => /^[🟩🟨⬜]+$/u.test(l));
    expect(rows).toEqual(['⬜⬜⬜🟨🟩', '🟩🟩🟩🟩🟩']);
  });
  it('no desvela la paraula ni cap lletra de la solució', () => {
    expect(text.toUpperCase()).not.toContain('TERRA');
    // Les úniques lletres són les de la capçalera i l’enllaç.
    const body = text.split('\n').slice(1).join('\n');
    expect(body.replace(SITE.url, '')).not.toMatch(/[A-Za-zÀ-ÿ]/);
  });
  it('acaba amb l’enllaç a jocmot.cat', () => {
    expect(text.trimEnd().endsWith(SITE.url)).toBe(true);
  });
  it('mostra X si no s’ha encertat', () => {
    const lost = {
      guesses: ['PLATA', 'PLATA', 'PLATA', 'PLATA', 'PLATA', 'PLATA'],
      status: 'lost' as const,
    };
    expect(buildAgoraText(paraula(9, lost, 'TERRA', SITE.url)).split('\n')[0]).toBe(
      'Jocmot #9 · Paraula X/6',
    );
  });
});

describe('buildAgoraText · altres jocs', () => {
  it('Fils: descarta el tema (pista) i només deixa emojis', () => {
    const state = { log: ['theme', 'hint', 'theme', 'spangram'] } as never;
    const puzzle = { theme: 'TEMA-SECRET' } as never;
    const t = buildAgoraText(fils(4, state, puzzle, SITE.url));
    expect(t).not.toContain('TEMA-SECRET');
    expect(t.split('\n')[0]).toBe('Jocmot #4 · Fils');
  });
  it('Connexions: només emojis de nivell', () => {
    const puzzle = {
      groups: [0, 1, 2, 3].map((level) => ({
        level,
        title: 'T' + level,
        words: ['a', 'b', 'c', 'd'].map((w) => w + level),
      })),
    } as never;
    const state = {
      attempts: [
        ['a0', 'b0', 'c0', 'd0'],
        ['a1', 'b1', 'c1', 'd1'],
      ],
    } as never;
    const t = buildAgoraText(connexions(5, state, puzzle, SITE.url));
    expect(t.split('\n')[0]).toBe('Jocmot #5 · Connexions');
    expect(t).not.toMatch(/[a-d][0-3]/);
  });
  it('Mini i Fondària: capçalera amb el resultat', () => {
    const m = buildAgoraText(
      mini(6, { status: 'won', elapsedSeconds: 83 } as never, SITE.url, () => '1:23'),
    );
    expect(m.split('\n')[0]).toBe('Jocmot #6 · Mini resolt en 1:23 ⏱️');
    const f = buildAgoraText(fondaria(7, { answers: [] } as never, SITE.url));
    expect(f.split('\n')[0]).toMatch(/^Jocmot #7 · Fondària · \d+ m$/);
  });
  it('si el text no té el format esperat, no en deixa passar cap línia de text', () => {
    const t = buildAgoraText('qualsevol cosa\nla solució és TERRA\n🟩🟩');
    expect(t).not.toContain('TERRA');
    expect(t).toBe(`Jocmot\n\n🟩🟩\n\n${SITE.url}`);
  });
});

describe('agoraComposeUrl', () => {
  it('codifica el text i apunta a /compose?text=', () => {
    const url = agoraComposeUrl('Jocmot #3 · Paraula 2/6\n\n🟩');
    expect(url.startsWith('https://agora-net.eu/compose?text=')).toBe(true);
    expect(new URL(url).searchParams.get('text')).toBe('Jocmot #3 · Paraula 2/6\n\n🟩');
  });
});

describe('shareToAgora', () => {
  const env = (o: Partial<AgoraEnv>): AgoraEnv & { copied: string[] } => {
    const copied: string[] = [];
    return {
      open: () => ({}),
      ping: async () => {},
      copy: async (t) => void copied.push(t),
      ...o,
      copied,
    };
  };
  it('obre Agora si respon', async () => {
    const e = env({});
    expect(await shareToAgora('hola', e)).toBe('opened');
    expect(e.copied).toEqual([]);
  });
  it('copia el text si el navegador bloqueja la pestanya', async () => {
    const e = env({ open: () => null });
    expect(await shareToAgora('hola', e)).toBe('copied');
    expect(e.copied).toEqual(['hola']);
  });
  it('copia el text si Agora no respon', async () => {
    const e = env({ ping: async () => Promise.reject(new Error('offline')) });
    expect(await shareToAgora('hola', e)).toBe('copied');
    expect(e.copied).toEqual(['hola']);
  });
  it('diu failed si ni es pot copiar', async () => {
    const e = env({ open: () => null, copy: async () => Promise.reject(new Error('no')) });
    expect(await shareToAgora('hola', e)).toBe('failed');
  });
});
