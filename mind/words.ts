// How they speak. The owner likes it a little wrong and full of wonder, and that must not depend on which model writes or
// on its mood. So a model writes the *thought*, in short plain words, and code makes it wrong: with the same rules as for
// what they mutter without a model (world/words.ts), so that a creature has one voice and not two.
import { blur } from '../world/words.ts';
import type { Luck } from '../world/luck.ts';

/** How well they speak, 0 to 1. The same as in world/ideas.ts. It will rise when they develop (round 3). */
export const SPEAKS = 0.35;
const MOST_WORDS = 7;
const GROWN = /\b(however|although|because of|therefore|perhaps|actually|indeed|certainly|apologi[sz]e|appreciate|realize|furthermore|absolutely|definitely|situation|opportunity|adventure|delightful|magnificent|treasure)\b/gi;

/**
 * Makes a line sound like somebody who has been in the world for a few days. `own` are words this creature made up: those
 * it says right, always the same way, because they are its own.
 */
export function childlike(line: string, own: string[], luck: Luck, called = ''): string {
  let plain = line
    .replace(/[^\p{L}\p{N}\s'?!.,-]/gu, '') // no quotes, emoji, stage directions in stars
    .replace(called ? wordOf(called) : /$^/, '¤') // the name of the owner: one word that nothing below touches or cuts
    .replace(/[;:,–—]|\.{2,}/g, '.')
    .replace(GROWN, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([.?!])/g, '$1')
    .replace(/^[.\s]+/, '')
    .toLowerCase()
    .replace(/\bi\b/g, 'I')
    .trim();
  // Whole thoughts, as long as they are short enough together; and if already the first is too long, only its beginning.
  const thoughts = plain.match(/[^.?!]+[.?!]*/g) ?? [];
  let kept = '';
  for (const t of thoughts) {
    const more = kept + t;
    if (more.trim().split(' ').length > MOST_WORDS || more.length > 44) break;
    kept = more;
  }
  plain = (kept || plain.split(' ').slice(0, MOST_WORDS).join(' ').slice(0, 44)).trim().replace(/\.$/, '');
  if (!plain) return '';
  // Own words are hidden from the rules behind a sign that no rule touches.
  const hidden: string[] = [];
  for (const word of [...own].sort((a, b) => b.length - a.length)) plain = plain.replace(new RegExp(`(?<![\\p{L}])${word.replace(/[^\p{L}\p{N} -]/gu, '')}(?![\\p{L}])`, 'giu'), () => `§${hidden.push(word) - 1}`);
  const said = blur(luck, plain, SPEAKS).replace(/§(\d)/g, (_, i) => hidden[Number(i)]);
  const whole = said.replaceAll('¤', called);
  return (whole.length > 60 ? said.replaceAll('¤', 'you') : whole).slice(0, 60).trim();
}
const wordOf = (word: string) => new RegExp(`(?<![\\p{L}])${word}(?![\\p{L}])`, 'giu');
