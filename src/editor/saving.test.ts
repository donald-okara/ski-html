import assert from 'node:assert/strict';
import { test } from 'node:test';
import { add, begin, redo, undo } from './history';
import { makeSaver, recover, Unreachable, type Disk, type SaverState } from './saving';

test('typing in one box is undone together, until a pause', () => {
  let h = begin('');
  h = add(h, 'a', 'title', 0);
  h = add(h, 'ab', 'title', 500);
  h = add(h, 'abc', 'title', 3000);
  h = add(h, 'abcd', 'notes', 3100);
  h = add(h, 'abcd', '', 3200);
  assert.equal((h = undo(h)).now, 'abc');
  assert.equal((h = undo(h)).now, 'ab');
  assert.equal((h = undo(h)).now, '');
  assert.equal(undo(h), h);
  assert.equal((h = redo(h)).now, 'ab');
  h = add(h, 'x', '', 0);
  assert.equal(redo(h), h, 'a new change ends redo');
});

/** A disk and a server that can stop. */
const setUp = (text = 'one') => {
  let count = 1;
  const disk: Disk = { text, version: 'v1' };
  const up = { on: true, loseReply: false, saves: 0 };
  const put = (next: string | null) => Object.assign(disk, { text: next, version: next === null ? null : `v${++count}` });
  const states: SaverState[] = [];
  const taken: string[] = [];
  const drafts: { kept: { text: string; base: string | null } | null } = { kept: null };
  const saver = makeSaver({
    disk: { ...disk },
    api: {
      read: async (version) => {
        if (!up.on) throw new Unreachable();
        return disk.version === version ? { version } : { ...disk };
      },
      save: async (next, base) => {
        if (!up.on) throw new Unreachable();
        if (disk.version !== base) return { ok: false, ...disk };
        up.saves++;
        put(next);
        if (up.loseReply) throw new Unreachable();
        return { ok: true, version: disk.version! };
      },
    },
    drafts: { put: (kept) => (drafts.kept = kept), clear: () => (drafts.kept = null) },
    onState: (state) => states.push(state),
    onText: (next) => taken.push(next),
  });
  return { saver, disk, up, put, states, taken, drafts, last: () => states.at(-1)! };
};

test('a change is kept in the browser at once, then on the disk', async () => {
  const { saver, disk, drafts, last } = setUp();
  saver.set('two');
  assert.deepEqual(drafts.kept, { text: 'two', base: 'v1' });
  assert.equal(last().status, 'saving');
  assert.equal(await saver.flush(), true);
  assert.equal(disk.text, 'two');
  assert.equal(drafts.kept, null);
  assert.equal(last().status, 'saved');
});

test('nothing is written when nothing changed', async () => {
  const { saver, up } = setUp();
  saver.set('two');
  saver.set('one');
  await saver.flush();
  assert.equal(up.saves, 0);
});

test('a change on the disk is taken when there is nothing unsaved', async () => {
  const { saver, put, taken, disk } = setUp();
  put('theirs');
  await saver.check();
  assert.deepEqual(taken, ['theirs']);
  saver.set('theirs, then mine');
  await saver.flush();
  assert.equal(disk.text, 'theirs, then mine');
});

test('two changes at once stop the saving until someone chooses', async () => {
  for (const choice of ['mine', 'theirs'] as const) {
    const { saver, put, disk, last, taken } = setUp();
    saver.set('mine');
    put('theirs');
    assert.equal(await saver.flush(), false);
    assert.equal(last().status, 'conflict');
    assert.equal(last().theirs, 'theirs');
    saver.set('mine, more');
    assert.equal(await saver.flush(), false);
    assert.equal(disk.text, 'theirs', 'never written over');
    await saver.choose(choice);
    assert.equal(last().status, 'saved');
    assert.equal(disk.text, choice === 'mine' ? 'mine, more' : 'theirs');
    assert.deepEqual(taken, choice === 'mine' ? [] : ['theirs']);
  }
});

test('while the server is stopped the words stay in the browser, and are saved when it is back', async () => {
  const { saver, up, disk, last, drafts } = setUp();
  up.on = false;
  saver.set('two');
  assert.equal(await saver.flush(), false);
  assert.equal(last().status, 'offline');
  assert.equal(drafts.kept?.text, 'two');
  up.on = true;
  await saver.check();
  await saver.flush();
  assert.equal(disk.text, 'two');
  assert.equal(last().status, 'saved');
});

test('a save whose answer was lost is not mistaken for someone else', async () => {
  const { saver, up, disk, last } = setUp();
  up.loseReply = true;
  saver.set('two');
  await saver.flush();
  up.loseReply = false;
  saver.set('three');
  await saver.check();
  await saver.flush();
  assert.equal(disk.text, 'three');
  assert.equal(last().status, 'saved');
});

test('a file that is gone is only put back when asked', async () => {
  const { saver, put, disk, last } = setUp();
  put(null);
  await saver.check();
  assert.equal(last().status, 'gone');
  saver.set('two');
  await saver.flush();
  assert.equal(disk.text, null);
  await saver.choose('mine');
  assert.equal(disk.text, 'two');
});

test('after a crash, unsaved words come back, and never over someone else’s', () => {
  const disk = { text: 'disk', version: 'v5' };
  assert.equal(recover([], disk), null);
  assert.equal(recover([{ text: 'disk', base: 'v1', at: 1 }], disk), null);
  assert.deepEqual(recover([{ text: 'old', base: 'v5', at: 1 }, { text: 'lost', base: 'v5', at: 2 }], disk), { text: 'lost', conflict: false });
  assert.deepEqual(recover([{ text: 'lost', base: 'v4', at: 2 }], disk), { text: 'lost', conflict: true });
});

test('words that come back to a changed file wait for a choice', async () => {
  const { saver, disk, last } = setUp('theirs');
  saver.startConflict('mine');
  assert.equal(await saver.flush(), false);
  assert.equal(last().status, 'conflict');
  await saver.choose('mine');
  assert.equal(disk.text, 'mine');
});
