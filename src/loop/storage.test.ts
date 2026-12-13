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
});
