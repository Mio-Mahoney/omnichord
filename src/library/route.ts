// The library's place in the URL hash, so a progression or song can be linked to and the browser's
// Back button works: #/learn, #/learn/songs, #/learn/songs/stand-by-me and so on.

import type { PieceKind } from './library';

export type LearnTab = 'basics' | 'progressions' | 'songs';

export interface LearnRoute {
  readonly tab: LearnTab;
  /** The open progression or song, if any. */
  readonly piece?: { readonly kind: PieceKind; readonly id: string };
}

const TAB_KIND: Readonly<Record<LearnTab, PieceKind | null>> = {
  basics: null,
  progressions: 'progression',
  songs: 'song',
};

/** The library route in a location hash, or null when the hash is not a library page. */
export function parseLearnRoute(hash: string): LearnRoute | null {
  const parts = hash.replace(/^#\/?/, '').split('/');
  if (parts[0] !== 'learn') return null;
  const tab = parts[1];
  if (tab !== 'basics' && tab !== 'progressions' && tab !== 'songs') return { tab: 'basics' };
  const kind = TAB_KIND[tab];
  const id = decodeSegment(parts[2] ?? '');
  return kind && id ? { tab, piece: { kind, id } } : { tab };
}

/** A path segment decoded, or empty when its percent-encoding is malformed (a mistyped or cut-off link). */
function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return '';
  }
}

export function learnHref(tab: LearnTab = 'basics', id?: string): string {
  return id ? `#/learn/${tab}/${encodeURIComponent(id)}` : `#/learn/${tab}`;
}

export function pieceHref(kind: PieceKind, id: string): string {
  return learnHref(kind === 'progression' ? 'progressions' : 'songs', id);
}
