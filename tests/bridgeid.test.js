import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMac, compareBid, comparePid, formatBid, formatPid, portKey } from '../engine/bridgeid.js';

const b = (priority, mac) => ({ priority, mac });

test('parseMac rejects anything that is not six lower-case hex octets', () => {
  for (const bad of ['02:00:00:00:00', '02:00:00:00:00:0A', '02-00-00-00-00-0a', '', 'zz:00:00:00:00:00', 42]) {
    assert.throws(() => parseMac(bad), /Invalid MAC/);
  }
  assert.equal(parseMac('02:00:00:00:0f:ff'), 0x020000000fffn);
});

test('compareBid compares priority first, then MAC', () => {
  assert.equal(compareBid(b(4096, '02:00:00:00:00:09'), b(61440, '02:00:00:00:00:01')), -1);
  assert.equal(compareBid(b(32768, '02:00:00:00:00:0b'), b(32768, '02:00:00:00:00:0c')), -1);
  assert.equal(compareBid(b(32768, '02:00:00:00:00:0b'), b(32768, '02:00:00:00:00:0b')), 0);
});

test('MACs compare as whole numbers: …:0f:ff < …:1a:00 < …:a0:00', () => {
  const fff = b(32768, '02:00:00:00:0f:ff');
  const a1a = b(32768, '02:00:00:00:1a:00');
  const a00 = b(32768, '02:00:00:00:a0:00');
  assert.equal(compareBid(fff, a1a), -1);
  assert.equal(compareBid(a1a, a00), -1);
  assert.equal(compareBid(fff, a00), -1);
});

test('comparePid compares port priority, then number', () => {
  assert.equal(comparePid({ priority: 128, number: 1 }, { priority: 128, number: 2 }), -1);
  assert.equal(comparePid({ priority: 16, number: 9 }, { priority: 128, number: 1 }), -1);
  assert.equal(comparePid({ priority: 128, number: 2 }, { priority: 128, number: 2 }), 0);
});

test('formatting helpers', () => {
  assert.equal(formatBid(b(32768, '02:00:00:00:00:0b')), '32768 · …:0b');
  assert.equal(formatPid({ priority: 128, number: 2 }), '128.2');
  assert.equal(portKey('bastion', { priority: 128, number: 2 }), 'bastion:128.2');
});
