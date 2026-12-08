// Bridge ID and Port ID parsing and comparison. Pure functions, no DOM.

const MAC_PATTERN = /^[0-9a-f]{2}(:[0-9a-f]{2}){5}$/;

/** Parse a MAC written as six lower-case hex octets into a BigInt. */
export function parseMac(mac) {
  if (typeof mac !== 'string' || !MAC_PATTERN.test(mac)) {
    throw new Error(`Invalid MAC address "${mac}": expected six lower-case hex octets`);
  }
  return BigInt('0x' + mac.replaceAll(':', ''));
}

/** Compare Bridge IDs: priority first, then the MAC as a 48-bit number. */
export function compareBid(a, b) {
  if (a.priority !== b.priority) return a.priority < b.priority ? -1 : 1;
  const x = parseMac(a.mac);
  const y = parseMac(b.mac);
  return x < y ? -1 : x > y ? 1 : 0;
}

/** Compare Port IDs: port priority first, then port number. */
export function comparePid(a, b) {
  if (a.priority !== b.priority) return a.priority < b.priority ? -1 : 1;
  return a.number < b.number ? -1 : a.number > b.number ? 1 : 0;
}

/** "128.2" */
export function formatPid(port) {
  return `${port.priority}.${port.number}`;
}

/** "32768 · …:0b" (short form used in feedback). */
export function formatBid(bridge) {
  return `${bridge.priority} · …:${bridge.mac.slice(-2)}`;
}

/** Stable key for one port: "bastion:128.2". */
export function portKey(bridgeId, port) {
  return `${bridgeId}:${formatPid(port)}`;
}
