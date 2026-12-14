/** Hashing and streams: fixed values that must never change in any engine. */
import { describe, expect, it } from 'vitest';
import { h32, mix, rng, sha256, hmacSha256, utf8, hex, streamSeed, draw, worldSeedOf } from '../engine/index.js';

describe('integer hashing', () => {
  it('h32 and mix give the same numbers forever', () => {
    expect([h32('allquery'), h32('allquery', 7), h32(''), mix(1, 2)]).toMatchInlineSnapshot(`
      [
        2372237899,
        3549226132,
        33350994,
        1210163147,
      ]
    `);
  });
  it('rng is mulberry32', () => {
    const r = rng(12345);
    expect([r(), r(), r()]).toMatchInlineSnapshot(`
      [
        0.9797282677609473,
        0.3067522644996643,
        0.484205421525985,
      ]
    `);
  });
});

describe('sha256', () => {
  it('matches the standard test vectors', () => {
    expect(hex(sha256(utf8('')))).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(hex(sha256(utf8('abc')))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(hex(sha256(utf8('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')))).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
  });
  it('HMAC matches RFC 4231 case 2', () => {
    expect(hex(hmacSha256(utf8('Jefe'), utf8('what do ya want for nothing?')))).toBe('5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843');
  });
});

describe('named streams', () => {
  it('each stream is independent of every other', () => {
    const S = worldSeedOf('x');
    expect(streamSeed(S, 'a', 'e', 'p')).not.toBe(streamSeed(S, 'b', 'e', 'p'));
    expect(draw(S, 'room', '0,0,0', 'objects')).toBe(draw(S, 'room', '0,0,0', 'objects'));
  });
});
