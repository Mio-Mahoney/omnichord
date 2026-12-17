import { describe, expect, it } from 'vitest';
import { TakeStorage } from './storage';
import type { Take } from './take';

class MemoryStorage implements Storage {
  private readonly map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  clear() {
    this.map.clear();
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  setItem(key: string, value: string) {
    this.map.set(key, value);
  }
}

const take: Take = {
  length: 4,
  bar: 4,
  rhythm: { index: 0, tempo: 101, accompaniment: true },
  chords: [{ at: 0, chord: { root: 'C', quality: 'major' } }],
  layers: [[{ at: 1, midi: 60 }]],
};

describe('TakeStorage', () => {
  it('keeps the working take', () => {
    const storage = new TakeStorage(new MemoryStorage());
    expect(storage.loadWorking()).toBeNull();
    storage.saveWorking(take);
    expect(storage.loadWorking()).toEqual(take);
    storage.saveWorking(null);
    expect(storage.loadWorking()).toBeNull();
  });

  it('saves, names, renames and removes takes', () => {
    const storage = new TakeStorage(new MemoryStorage());
    expect(storage.nextName()).toBe('Take 1');
    const a = storage.save(take, storage.nextName());
    const b = storage.save(take, storage.nextName());
    expect(storage.list().map((t) => t.name)).toEqual(['Take 1', 'Take 2']);
    storage.rename(a.id, 'Verse');
    storage.remove(b.id);
    expect(storage.list().map((t) => [t.name, t.take])).toEqual([['Verse', take]]);
    expect(storage.nextName()).toBe('Take 1');
  });

  it('keeps entries it cannot read when saving, renaming or removing others', () => {
    const memory = new MemoryStorage();
    const future = { id: 'future', file: { format: 'online-omnichord-take', version: 99 } };
    memory.setItem('online-omnichord:takes:v1', JSON.stringify([future]));
    const storage = new TakeStorage(memory);
    const a = storage.save(take, 'A');
    const b = storage.save(take, 'B');
    storage.rename(a.id, 'Verse');
    storage.remove(b.id);
    const stored = JSON.parse(memory.getItem('online-omnichord:takes:v1') ?? '[]') as unknown[];
    expect(stored).toHaveLength(2);
    expect(stored[0]).toEqual(future);
    expect(storage.list().map((t) => t.name)).toEqual(['Verse']);
  });

  it('ignores damaged data', () => {
    const memory = new MemoryStorage();
    memory.setItem('online-omnichord:takes:v1', '[{"id":"x","file":{"format":"nope"}}, 5]');
    memory.setItem('online-omnichord:take:v1', '{not json');
    const storage = new TakeStorage(memory);
    expect(storage.list()).toEqual([]);
    expect(storage.loadWorking()).toBeNull();
  });

  describe('takes it cannot read', () => {
    const file = (name: string, code: string) => ({
      format: 'online-omnichord-take',
      version: 1,
      name,
      savedAt: '2026-12-01T10:00:00.000Z',
      length: 4,
      bar: 4,
      rhythm: null,
      chords: [[0, code]],
      layers: [[[1, 60]]],
    });
    const LIBRARY = 'online-omnichord:takes:v1';
    const WORKING = 'online-omnichord:take:v1';

    it('counts the saved takes it cannot read, and keeps them stored', () => {
      const memory = new MemoryStorage();
      const entries = [
        { id: 'good', file: file('Good', 'C') },
        // Chord codes that match inherited property names.
        { id: 'proto', file: file('Proto', 'C__proto__') },
        { id: 'tostring', file: file('ToString', 'CtoString') },
        { id: 'future', file: { ...file('Future', 'C'), version: 2 } },
        'not an entry',
      ];
      const stored = JSON.stringify(entries);
      memory.setItem(LIBRARY, stored);
      const storage = new TakeStorage(memory);
      const library = storage.library();
      expect(library.takes.map((t) => t.name)).toEqual(['Good']);
      expect(library.unreadable).toBe(4);
      expect(memory.getItem(LIBRARY)).toBe(stored); // reading changes nothing

      storage.save(take, 'New');
      const after = JSON.parse(memory.getItem(LIBRARY) ?? '[]') as unknown[];
      expect(after.slice(0, 5)).toEqual(entries);
      expect(storage.library().unreadable).toBe(4);
    });

    it('still reads old takes with diminished chords, as minor', () => {
      const memory = new MemoryStorage();
      memory.setItem(LIBRARY, JSON.stringify([{ id: 'old', file: file('Old', 'Cdim') }]));
      const library = new TakeStorage(memory).library();
      expect(library.unreadable).toBe(0);
      expect(library.takes[0]?.take.chords[0]?.chord).toEqual({ root: 'C', quality: 'minor' });
    });

    it('has nothing unreadable when every take reads, or none is saved', () => {
      const storage = new TakeStorage(new MemoryStorage());
      expect(storage.library()).toEqual({ takes: [], unreadable: 0 });
      storage.save(take, 'A');
      expect(storage.library().unreadable).toBe(0);
    });

    it('reports a list it cannot read at all, and copies it aside before a save replaces it', () => {
      const memory = new MemoryStorage();
      memory.setItem(LIBRARY, '{not json');
      const storage = new TakeStorage(memory);
      expect(storage.library()).toEqual({ takes: [], unreadable: 'all' });
      storage.save(take, 'A');
      expect(memory.getItem('online-omnichord:takes:v1:unreadable')).toBe('{not json');
      expect(storage.library()).toMatchObject({ unreadable: 0, takes: [{ name: 'A' }] });
    });

    it('tells when the working take cannot be read, until a new one replaces it', () => {
      const memory = new MemoryStorage();
      const storage = new TakeStorage(memory);
      expect(storage.workingIsUnreadable()).toBe(false);
      memory.setItem(WORKING, JSON.stringify(file('Working take', 'C__proto__')));
      expect(storage.loadWorking()).toBeNull();
      expect(storage.workingIsUnreadable()).toBe(true);
      expect(memory.getItem(WORKING)).not.toBeNull(); // left in place
      storage.saveWorking(take);
      expect(storage.workingIsUnreadable()).toBe(false);
    });
  });
});
