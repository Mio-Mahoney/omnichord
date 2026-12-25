// Takes kept in the browser's local storage: the working take (so a reload does not lose it) and
// the saved takes. Takes are small (positions and note numbers), so local storage is plenty.

import { parseTakeFile, takeToFile, type Take } from './take';

const WORKING_KEY = 'online-omnichord:take:v1';
const LIBRARY_KEY = 'online-omnichord:takes:v1';
/** Where a saved-takes list that cannot be read at all is kept before a new list replaces it. */
const UNREADABLE_LIBRARY_KEY = 'online-omnichord:takes:v1:unreadable';

export interface SavedTake {
  readonly id: string;
  readonly name: string;
  readonly savedAt: string;
  readonly take: Take;
}

/**
 * The saved takes this version can read, and how many it cannot: damaged, or saved by a newer version.
 * Those stay in storage untouched. `'all'` means the list itself cannot be read.
 */
export interface TakeLibrary {
  readonly takes: SavedTake[];
  readonly unreadable: number | 'all';
}

export class TakeStorage {
  private readonly storage: Storage | null;

  constructor(storage: Storage | null = defaultStorage()) {
    this.storage = storage;
  }

  loadWorking(): Take | null {
    return this.read(WORKING_KEY, (data) => parseTakeFile(data)?.take ?? null);
  }

  /**
   * Whether a working take is stored that cannot be read (damaged, or from a newer version). It is
   * left in place until the next loop replaces it.
   */
  workingIsUnreadable(): boolean {
    try {
      const raw = this.storage?.getItem(WORKING_KEY);
      return raw != null && parseTakeFile(parseJson(raw)) === null;
    } catch {
      return false;
    }
  }

  /** Saves (or with null, removes) the working take. Failure is not fatal: it is a convenience. */
  saveWorking(take: Take | null): void {
    try {
      if (take) this.storage?.setItem(WORKING_KEY, JSON.stringify(takeToFile(take, 'Working take')));
      else this.storage?.removeItem(WORKING_KEY);
    } catch {
      // Storage full or unavailable.
    }
  }

  list(): SavedTake[] {
    return this.library().takes;
  }

  library(): TakeLibrary {
    let raw: string | null;
    try {
      raw = this.storage?.getItem(LIBRARY_KEY) ?? null;
    } catch {
      return { takes: [], unreadable: 0 };
    }
    if (raw === null) return { takes: [], unreadable: 0 };
    const data = parseJson(raw);
    if (!Array.isArray(data)) return { takes: [], unreadable: 'all' };
    const takes: SavedTake[] = [];
    let unreadable = 0;
    for (const entry of data as unknown[]) {
      const { id, file } = isRecord(entry) ? entry : {};
      const parsed = parseTakeFile(file);
      if (typeof id === 'string' && parsed) takes.push({ id, ...parsed });
      else unreadable++;
    }
    return { takes, unreadable };
  }

  /** Saves a take under a name. Throws if storage is full or unavailable. */
  save(take: Take, name: string): SavedTake {
    if (!this.storage) throw new Error('This browser does not allow saving.');
    const file = takeToFile(take, name);
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const entries = this.rawEntries();
    entries.push({ id, file });
    this.keepUnreadableList();
    this.storage.setItem(LIBRARY_KEY, JSON.stringify(entries));
    return { id, name, savedAt: file.savedAt, take };
  }

  rename(id: string, name: string): void {
    const entries = this.rawEntries().map((e) =>
      isEntry(e, id) && isRecord(e.file) ? { ...e, file: { ...e.file, name } } : e,
    );
    this.storage?.setItem(LIBRARY_KEY, JSON.stringify(entries));
  }

  remove(id: string): void {
    const entries = this.rawEntries().filter((e) => !isEntry(e, id));
    this.storage?.setItem(LIBRARY_KEY, JSON.stringify(entries));
  }

  /** The next free default name: "Take 1", "Take 2" ... */
  nextName(prefix = 'Take'): string {
    const used = new Set(this.list().map((t) => t.name));
    let n = 1;
    while (used.has(`${prefix} ${n}`)) n++;
    return `${prefix} ${n}`;
  }

  /**
   * The library as stored, including entries this version cannot read (written by a newer version,
   * or damaged): changing one entry must not drop the others.
   */
  private rawEntries(): unknown[] {
    const data = this.read(LIBRARY_KEY, (d) => d);
    return Array.isArray(data) ? (data as unknown[]) : [];
  }

  /**
   * A list that cannot be read at all is replaced by the next save, so it is first copied aside
   * (once), not lost.
   */
  private keepUnreadableList(): void {
    const raw = this.storage?.getItem(LIBRARY_KEY);
    if (raw == null || Array.isArray(parseJson(raw))) return;
    if (this.storage?.getItem(UNREADABLE_LIBRARY_KEY) == null)
      this.storage?.setItem(UNREADABLE_LIBRARY_KEY, raw);
  }

  private read<T>(key: string, parse: (data: unknown) => T): T | null {
    try {
      const raw = this.storage?.getItem(key);
      return raw ? parse(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** The value stored as JSON text, or undefined when the text is not JSON. */
function parseJson(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return undefined;
  }
}

function isEntry(entry: unknown, id: string): entry is Record<string, unknown> {
  return isRecord(entry) && entry.id === id;
}

function defaultStorage(): Storage | null {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}
