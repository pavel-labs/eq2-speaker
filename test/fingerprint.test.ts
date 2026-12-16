import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { getTextFingerprint, hasText, isSameText } from '../src/main/fingerprint';

const WIDTH = 500;
const HEIGHT = 600;

function drawStones(shift: number) {
  const stones = [];
  for (let y = -60; y < HEIGHT; y += 30) {
    for (let x = -60; x < WIDTH; x += 44) {
      const color = (x + y) % 3 === 0 ? '#b8a060' : '#7a4a44';
      stones.push(
        `<rect x="${x + shift}" y="${y + shift}" width="40" height="26" fill="${color}"/>`,
      );
    }
  }
  return stones.join('');
}

async function drawGame(shift: number, text?: string) {
  const dialog = text
    ? `<rect x="10" y="10" width="480" height="300" fill="#08080a"/>
       <text x="30" y="80" font-size="18" font-family="sans-serif" fill="#e1c778">${text}</text>`
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <rect width="100%" height="100%" fill="#2a1c1a"/>${drawStones(shift)}${dialog}</svg>`;
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return getTextFingerprint(png);
}

describe('text fingerprint', () => {
  it('finds text only when the dialog is open', async () => {
    expect(hasText(await drawGame(0))).toBe(false);
    expect(hasText(await drawGame(0, 'Will you help me, stranger?'))).toBe(true);
  });

  it('does not react to movement in the game', async () => {
    const first = await drawGame(0, 'Will you help me, stranger?');
    const second = await drawGame(3, 'Will you help me, stranger?');
    expect(isSameText(first, second)).toBe(true);
  });

  it('notices another short line', async () => {
    const first = await drawGame(0, 'Will you help me, stranger?');
    const second = await drawGame(0, 'Thank you! Hurry.');
    expect(isSameText(first, second)).toBe(false);
  });
});
