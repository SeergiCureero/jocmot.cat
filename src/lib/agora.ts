/**
 * Compartir a Agora (agora-net.eu), la xarxa social europea i de codi obert.
 *
 * Agora no té cap API pública ni OAuth: no es publica per compte de ningú ni s'enllaça cap
 * compte. Només s'obre la pàgina de redacció d'Agora amb el text ja escrit
 * (`https://agora-net.eu/compose?text=…`) i la persona el publica ella mateixa.
 */
import { SITE } from '@/config/site';

/** Adreça de la pàgina de redacció d'Agora. Rep el text al paràmetre `text`. */
export const AGORA_COMPOSE_URL = 'https://agora-net.eu/compose';

/** Línia sense res més que emojis (la graella): és segur, no pot dur cap lletra. */
const EMOJI_ONLY = /^[\p{Extended_Pictographic}\p{Emoji_Component}‍️\s]*$/u;
const HEADER = /^(.+?) #(\d+)(.*)$/;

/**
 * Converteix el text de compartir d'un joc (p. ex. "Paraula #3 2/6 + graella + enllaç") en el
 * text per a Agora:
 *
 *   Jocmot #3 · Paraula 2/6
 *
 *   🟩⬜🟨…
 *
 *   https://jocmot.cat
 *
 * Sense spoilers per construcció: només es conserva la capçalera (nom, número i resultat) i
 * les línies que són només emojis. Qualsevol altra línia (p. ex. el tema de Fils) es descarta.
 */
export function buildAgoraText(shareText: string): string {
  const [first = '', ...rest] = shareText.split('\n');
  const m = HEADER.exec(first.trim());
  const head = m ? `Jocmot #${m[2]} · ${m[1]}${m[3].trimEnd()}` : 'Jocmot';
  const grid = rest.map((l) => l.trim()).filter((l) => l && EMOJI_ONLY.test(l));
  return [head, ...(grid.length ? ['', grid.join('\n')] : []), '', SITE.url].join('\n');
}

/** Adreça completa per obrir a Agora, amb el text codificat. */
export function agoraComposeUrl(text: string): string {
  return `${AGORA_COMPOSE_URL}?text=${encodeURIComponent(text)}`;
}

export type AgoraOutcome = 'opened' | 'copied' | 'failed';

/** Dependències del navegador (es poden substituir als tests). */
export interface AgoraEnv {
  open: (url: string) => unknown;
  /** Comprova que Agora respon. Ha de fallar si no hi ha resposta. */
  ping: (origin: string) => Promise<void>;
  copy: (text: string) => Promise<void>;
}

const browserEnv: AgoraEnv = {
  open: (url) => window.open(url, '_blank', 'noopener,noreferrer'),
  // Petició sense dades nostres (ni el text) i sense galetes; només saber si el servidor respon.
  ping: async (origin) => {
    await fetch(origin, {
      method: 'HEAD',
      mode: 'no-cors',
      credentials: 'omit',
      cache: 'no-store',
      signal: AbortSignal.timeout(4000),
    });
  },
  copy: (text) => navigator.clipboard.writeText(text),
};

/**
 * Obre Agora en una pestanya nova amb el text preparat. Si el navegador bloqueja la pestanya o
 * Agora no respon, copia el text al porta-retalls perquè es pugui enganxar on sigui.
 * Cal cridar-la directament des d'un clic (si no, el navegador bloqueja la pestanya).
 */
export async function shareToAgora(
  text: string,
  env: AgoraEnv = browserEnv,
): Promise<AgoraOutcome> {
  const fallback = async (): Promise<AgoraOutcome> => {
    try {
      await env.copy(text);
      return 'copied';
    } catch {
      return 'failed';
    }
  };
  let tab: unknown = null;
  try {
    tab = env.open(agoraComposeUrl(text));
  } catch {
    /* es tracta com a pestanya bloquejada */
  }
  if (!tab) return fallback();
  try {
    await env.ping(new URL(AGORA_COMPOSE_URL).origin);
    return 'opened';
  } catch {
    return fallback();
  }
}
