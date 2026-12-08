// Browser stand-in for node:assert/strict (only what the Loopfall tests use).
class AssertionError extends Error {}
const show = (v) => { try { return JSON.stringify(v, (k, x) => (typeof x === 'bigint' ? `${x}n` : x)); } catch { return String(v); } };
function fail(message, detail) { throw new AssertionError(message ? `${message} (${detail})` : detail); }

function deepEq(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (a instanceof Set || a instanceof Map) return deepEq([...a], [...b]);
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && deepEq(a[k], b[k]));
}

const assert = (value, message) => assert.ok(value, message);
assert.ok = (value, message) => { if (!value) fail(message, `expected a truthy value, got ${show(value)}`); };
assert.equal = (a, b, message) => { if (!Object.is(a, b)) fail(message, `${show(a)} !== ${show(b)}`); };
assert.notEqual = (a, b, message) => { if (Object.is(a, b)) fail(message, `${show(a)} === ${show(b)}`); };
assert.deepEqual = (a, b, message) => { if (!deepEq(a, b)) fail(message, `${show(a)} is not deep-equal to ${show(b)}`); };
assert.match = (s, re, message) => { if (!re.test(s)) fail(message, `${show(s)} does not match ${re}`); };
assert.doesNotMatch = (s, re, message) => { if (re.test(s)) fail(message, `${show(s)} matches ${re}`); };
assert.throws = (fn, expected, message) => {
  try { fn(); } catch (e) {
    if (expected instanceof RegExp && !expected.test(e.message)) fail(message, `error "${e.message}" does not match ${expected}`);
    return;
  }
  fail(message, 'expected the function to throw');
};
export default assert;
