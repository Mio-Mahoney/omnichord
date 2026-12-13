// Takes kept in the browser's local storage: the working take (so a reload does not lose it) and
// the saved takes. Takes are small (positions and note numbers), so local storage is plenty.

import { parseTakeFile, takeToFile, type Take } from './take';

const WORKING_KEY = 'online-omnichord:take:v1';
const LIBRARY_KEY = 'online-omnichord:takes:v1';

export interface SavedTake {
  readonly id: string;
  readonly name: string;
  readonly savedAt: string;
  readonly take: Take;
}

export class TakeStorage {
  private readonly storage: Storage | null;

  constructor(storage: Storage | null = defaultStorage()) {
    this.storage = storage;
  }

  loadWorking(): Take | null {
    return this.read(WORKING_KEY, (data) => parseTakeFile(data)?.take ?? null);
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
    return (
      this.read(LIBRARY_KEY, (data) => {
        if (!Array.isArray(data)) return [];
        const takes: SavedTake[] = [];
        for (const entry of data as unknown[]) {
          if (typeof entry !== 'object' || entry === null) continue;
          const { id, file } = entry as { id?: unknown; file?: unknown };
          const parsed = parseTakeFile(file);
          if (typeof id === 'string' && parsed) takes.push({ id, ...parsed });
        }
        return takes;
      }) ?? []
    );
  }

  /** Saves a take under a name. Throws if storage is full or unavailable. */
  save(take: Take, name: string): SavedTake {
    if (!this.storage) throw new Error('This browser does not allow saving.');
    const file = takeToFile(take, name);
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const entries = this.rawEntries();
    entries.push({ id, file });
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
  nextName(): string {
    const used = new Set(this.list().map((t) => t.name));
    let n = 1;
    while (used.has(`Take ${n}`)) n++;
    return `Take ${n}`;
  }

  /**
   * The library as stored, including entries this version cannot read (written by a newer version,
   * or damaged): changing one entry must not drop the others.
   */
  private rawEntries(): unknown[] {
    const data = this.read(LIBRARY_KEY, (d) => d);
    return Array.isArray(data) ? (data as unknown[]) : [];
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
