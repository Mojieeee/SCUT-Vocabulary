// 在源码目录执行 node --test test.mjs，仅读取题库，不写入练习进度。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import {
  ABC, readLibrary, indexBooks, initialState, makeSession, metric, right,
  judge, judgeAll, finishSession, validBooks, validateState,
} from './core.mjs';

const read = name => readFileSync(new URL(name, import.meta.url));
const files = Array.from({length: 10}, (_, i) => 'problemSet/unit_' + (i + 1) + '.json');
const raw = files.map(read);
const source = raw.map(data => JSON.parse(data.toString('utf8')));
const books = readLibrary(raw.map(data => data.toString('base64')));
const db = indexBooks(books);
const ids = [...db.keys()];
const copy = obj => JSON.parse(JSON.stringify(obj));
const correct = id => 'ABCD'.indexOf(db.get(id).answer);
const incorrect = id => (correct(id) + 1) % 4;

// 固定随机序列，便于重放题序和选项位置。
function withSeed(fn) {
  const original = Math.random;
  let seed = 2025;
  try {
    Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2 ** 32);
    return fn();
  } finally {
    Math.random = original;
  }
}

test('10 份题库校验值、570 道题的题干、选项顺序和答案与原始 JSON 一致', () => {
  const hashes = new Map(read('manifest.sha256').toString().trim().split(/\r?\n/).map(row => {
    const [hash, name] = row.split(/\s+/);
    return [name, hash];
  }));
  assert.equal(hashes.size, 10);
  assert.equal(ABC, 'ABCD');
  assert.equal(db.size, 570);
  raw.forEach((data, i) => {
    assert.equal(createHash('sha256').update(data).digest('hex'), hashes.get(files[i]));
    assert.equal(books[i].problems.length, i === 9 ? 30 : 60);
    source[i].problems.forEach((p, j) => {
      const key = (i + 1) + '.' + (j + 1);
      const {problem, choices, answer} = db.get(key);
      assert.deepEqual({problem, choices, answer}, p, key);
      assert.equal(choices.length, 4);
      assert.match(answer, /^[A-D]$/);
    });
  });
});

test('全部 570 道题分别选择 A、B、C、D，每题恰有一个正确选项', () => {
  const state = initialState(books);
  const counts = [];
  for (let pick = 0; pick < 4; pick++) {
    const s = makeSession('全题库', ids);
    s.picks.fill(pick);
    assert.equal(judgeAll(state, s, db), 570);
    for (const [i, id] of ids.entries()) {
      assert.equal(right(s, i, db), pick === correct(id), id);
    }
    assert.equal(judgeAll(state, s, db), 0);
    counts.push(metric(s, db).correct);
  }
  assert.deepEqual(counts, [128, 165, 148, 129]);
  assert.equal(state.wrong.length, 570);
  assert.deepEqual(new Set(state.wrong), new Set(ids));
});

test('乱序练习按原选项判分，切换题序和选项顺序不改题库', () => {
  const state = initialState(books);
  const pool = ids.slice();
  const s = withSeed(() => makeSession('混合练习', pool, {type:'mix', random:true, shuffle:true}));
  assert.deepEqual(pool, ids);
  assert.notDeepEqual(s.ids, ids);
  assert.deepEqual(new Set(s.ids), new Set(ids));
  assert.equal(new Set(s.order.map(row => row.join(''))).size, 24);
  for (const [i, id] of s.ids.entries()) {
    const order = s.order[i];
    assert.deepEqual(order.slice().sort(), [0,1,2,3]);
    const displayedAnswer = order.indexOf(correct(id));
    const key = (displayedAnswer + i % 2) % 4;
    s.picks[i] = order[key];
    assert.equal(judge(state, s, i, db), true);
    assert.equal(right(s, i, db), i % 2 === 0);
    assert.equal(judge(state, s, i, db), false);
  }
  assert.deepEqual(metric(s, db), {correct:285, wrong:285, pending:0, done:570, empty:0, rate:50});
  assert.deepEqual([...db], [...indexBooks(readLibrary(raw.map(data => data.toString('base64'))))]);
});

test('抽题数量边界、无放回抽取和重复抽取', () => {
  for (const count of [0, -1, 1.5, NaN, 571, '1']) {
    assert.throws(() => makeSession('越界', ids, {count}));
  }
  assert.throws(() => makeSession('空题单', []));
  assert.throws(() => makeSession('数量不足', ['1.1'], {count:2}));
  const subset = withSeed(() => makeSession('抽题', ids, {count:45, random:true}));
  assert.equal(new Set(subset.ids).size, 45);
  assert.ok(subset.ids.every(id => db.has(id)));
  const repeated = makeSession('重复抽题', ['1.1'], {count:3, repeat:true});
  assert.deepEqual(repeated.ids, ['1.1','1.1','1.1']);
  assert.equal(repeated.random, true);
  repeated.picks[0] = 1;
  assert.deepEqual(repeated.picks, [1,-1,-1]);
});

test('手动判题区分未答、待判和已判，交卷只统计已答题', () => {
  const state = initialState(books);
  state.prefs.auto = false;
  const original = state.live[0];
  const s = makeSession('试卷', ids.slice(0,4));
  state.live.unshift(s);
  assert.equal(judge(state, s, 3, db), false);
  s.picks = [correct(ids[0]), incorrect(ids[1]), correct(ids[2]), -1];
  judge(state, s, 0, db);
  assert.deepEqual(metric(s, db), {correct:1, wrong:0, pending:2, done:1, empty:1, rate:100});
  assert.equal(finishSession(state, db), s);
  assert.deepEqual(metric(s, db), {correct:2, wrong:1, pending:0, done:3, empty:1, rate:67});
  assert.deepEqual(state.wrong, [ids[1]]);
  assert.deepEqual(state.live, [original]);
  assert.deepEqual(state.history, [s]);
  assert.equal(validateState(copy(state), books), true);
});

test('错题本去重，重练答对移除，提前交卷保留未答和再次答错的原题', () => {
  const state = initialState(books);
  const pool = ids.slice(0,3);
  const original = makeSession('初练', pool);
  original.picks = pool.map(incorrect);
  judgeAll(state, original, db);
  assert.equal(state.wrong.length, 3);
  const retry = makeSession('错题本', state.wrong, {type:'wrong'});
  const [solved, missed, skipped] = retry.ids;
  state.live = [retry];
  retry.picks = [correct(solved), incorrect(missed), -1];
  finishSession(state, db);
  assert.deepEqual(state.wrong, [missed, skipped]);
  assert.deepEqual(retry.ids, [solved, missed, skipped]);
  assert.deepEqual(retry.marks, [true, true, false]);
  assert.equal(finishSession(state, db), undefined);
  assert.equal(state.history.length, 1);
  assert.equal(validateState(copy(state), books), true);
  state.prefs.collect = false;
  const next = makeSession('普通练习', [solved, missed]);
  next.picks = [incorrect(solved), correct(missed)];
  judgeAll(state, next, db);
  assert.deepEqual(state.wrong, [missed, skipped]);
});

const q = {id:'q1', problem:'自建题 ___', choices:['a','b','c','d'], answer:'C'};
const deck = {id:'c1', name:'自建题单', problems:[q]};

test('自建题单独立判题，删除后仍能用保留的题目回顾历史', () => {
  const state = initialState(books);
  state.custom = [copy(deck)];
  assert.equal(validBooks(state.custom), true);
  const index = indexBooks([...books, ...state.custom]);
  const key = 'c1.q1';
  const s = makeSession(deck.name, [key], {units:['c1']});
  state.live = [s];
  state.star = [key];
  s.picks[0] = 2;
  finishSession(state, index);
  assert.equal(metric(s, index).rate, 100);
  assert.equal(validateState(copy(state), books), true);
  state.custom = [];
  assert.equal(validateState(copy(state), books), false);
  state.retired[key] = index.get(key);
  assert.equal(validateState(copy(state), books), true);
  state.custom = [deck];
  assert.equal(validateState(copy(state), books), false);
  assert.equal(db.size, 570);
});

test('拒绝非法题单编号、重号、空选项、越界长度和错误答案', () => {
  assert.equal(validBooks([]), true);
  assert.equal(validBooks([deck, deck]), false);
  for (const diff of [{id:'1'}, {name:' '}, {name:'字'.repeat(37)}, {problems:[]}, {problems:[q,q]}]) {
    assert.equal(validBooks([{...deck,...diff}]), false);
  }
  for (const diff of [{id:'1'}, {answer:'E'}, {problem:' '}, {problem:'a'.repeat(5001)},
    {choices:['a','b','c']}, {choices:['a',' ','c','d']}, {choices:['a','b','c','d'.repeat(1001)]}]) {
    assert.equal(validBooks([{...deck,problems:[{...q,...diff}]}]), false);
  }
});

test('存档往返保留练习顺序、选项映射、待判答案、进度和收藏，损坏引用会被拒绝', () => {
  const st = initialState(books);
  const s = withSeed(() => makeSession('混合', ids, {type:'mix', count:20, random:true, shuffle:true}));
  st.live.unshift(s);
  s.i = 7;
  s.seconds = 101;
  s.picks[7] = s.order[7][1];
  st.star = [s.ids[7]];
  const restored = copy(st);
  assert.equal(validateState(restored, books), true);
  assert.deepEqual(restored, st);
  for (const damage of [
    a => a.custom = [null], a => a.custom = [{...deck, problems:[null]}],
    a => a.live.push(null), a => a.history.push(null), a => a.retired['c1.q1'] = null,
    a => a.version = 1, a => a.prefs.theme = 'other', a => a.prefs.shuffle = 1,
    a => a.star.push('11.1'), a => a.wrong.push('10.31'), a => a.live[0].ids[0] = '1.61',
    a => a.live[0].i = 20, a => a.live[0].seconds = -1, a => a.live[0].order[0] = [0,1,2,2],
    a => a.live[0].marks[0] = true, a => a.live[0].picks.pop(), a => a.live[0].picks[0] = 4,
    a => a.history.push(a.live.pop()), a => a.retired['1.1'] = q,
  ]) {
    const bad = copy(st);
    damage(bad);
    assert.equal(validateState(bad, books), false, damage.toString());
  }
});
