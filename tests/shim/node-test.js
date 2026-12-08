// Browser stand-in for node:test (only what the Loopfall tests use).
export const registered = [];
export function test(name, fn) {
  registered.push({ name, fn });
}
export const describe = (name, fn) => fn();
