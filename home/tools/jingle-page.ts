// Makes the page where the owner chooses the music for a finished room by ear: one file, nothing loaded from anywhere.
//
//   node home/tools/jingle-page.ts > docs/reviews/2027-01-01-room-jingle.html
//
// The sound is the game's own code (home/ceremony/jingle.ts and what it needs), put into the page as it is, through the same levels
// and the same way out as in the game, so that what is chosen is what will be heard.
import fs from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import path from 'node:path';
import { JINGLES, LANDS, NAMES, RECOMMENDED, jingleLength } from '../ceremony/jingle.ts';
import { heartNotes } from '../heart-notes.ts';
import { DEFAULTS } from '../mixer.ts';
import { farewellNotes } from '../music.ts';

const HOME = path.resolve(import.meta.dirname, '..');
/** A module and everything it needs, each as a function that gives back what it exports: enough for the plain modules used here. */
function bundle(entries: string[]): string {
  const done: string[] = [], ids: string[] = [];
  const add = (file: string): number => {
    const known = ids.indexOf(file);
    if (known >= 0) return known;
    let code = stripTypeScriptTypes(fs.readFileSync(file, 'utf8'));
    const needs: string[] = [], gives: string[] = [];
    code = code.replace(/^import\s*\{([^}]*)\}\s*from\s*'([^']+)';/gm, (_, names: string, from: string) => (needs.push(`const {${names.replace(/ as /g, ': ')}} = m${add(path.resolve(path.dirname(file), from))};`), ''));
    code = code.replace(/^export (const|function|class) (\w+)/gm, (_, kind: string, name: string) => (gives.push(name), `${kind} ${name}`));
    if (/^(import|export)\b/m.test(code)) throw new Error(`${file}: an import or export this does not know`);
    code = code.replace(/^\s*\/\/.*$/gm, '').replace(/\n\s*\n+/g, '\n');
    done.push(`const m${ids.length} = (() => { ${needs.join(' ')}\n${code}\nreturn { ${gives.join(', ')} }; })();`);
    return ids.push(file) - 1;
  };
  const last = entries.map((e) => `...m${add(path.join(HOME, e))}`);
  return `${done.join('\n')}\nconst game = { ${last.join(', ')} };`;
}

const level = (c: 'music' | 'things') => ((DEFAULTS.desktop[c] / 100) ** 2 * (DEFAULTS.desktop.overall / 100) ** 2).toFixed(3);
const COLOURS = { a: ['#7f9fc4', '#b5654f', '#ecc98a'], b: ['#7fae7c', '#c98a3f', '#f0d9a6'], c: ['#8f7fb8', '#4f7f8f', '#e8c0cf'], d: ['#c98f86', '#5f8a6a', '#f3dca0'] };
const room = ([wall, rug, cushion]: string[]) => `<svg class="room" viewBox="0 0 120 120" aria-hidden="true">
  <defs><clipPath id="ID"><path d="M14 92V46C14 20 34 8 60 8s46 12 46 38v46z"/></clipPath></defs>
  <g clip-path="url(#ID)"><rect width="120" height="120" fill="#d9b584"/><path d="M26 0v92M40 0v92M54 0v92M68 0v92M82 0v92M96 0v92" stroke="#a97d4c" stroke-width="1"/>
  <circle class="colours" cx="60" cy="96" r="0" fill="${wall}"/><circle cx="60" cy="42" r="13" fill="#bfe0ec" stroke="#6b4527" stroke-width="4"/><path d="M60 30v24M48 42h24" stroke="#6b4527" stroke-width="2"/></g>
  <path d="M14 92V46C14 20 34 8 60 8s46 12 46 38v46" fill="none" stroke="#4a2d18" stroke-width="5"/>
  <ellipse cx="60" cy="94" rx="49" ry="16" fill="#c79a63" stroke="#4a2d18" stroke-width="4"/><ellipse class="rug" cx="60" cy="95" rx="31" ry="9" fill="${rug}"/>
  <path d="M42 91c0-9 36-9 36 0 1 8-37 8-36 0z" fill="${cushion}" stroke="#4a2d18" stroke-width="2"/></svg>`;
const card = (j: (typeof JINGLES)[number], i: number) => `
  <section data-play="${j}" data-long="${jingleLength(j).toFixed(2)}" data-lands="${LANDS.toFixed(2)}">
    ${room(COLOURS[j]).replaceAll('ID', `w${i}`)}
    <div class="say"><h2><b>${j.toUpperCase()}</b> ${NAMES[j].name}${j === RECOMMENDED ? ' <em>my pick</em>' : ''}</h2>
    <p>${NAMES[j].text}</p>
    <p class="when"><strong>When:</strong> it begins as the colours start to spread from the creature's feet, and comes down on its first full chord two seconds later, as the wall is painted and the party begins. ${Math.round(jingleLength(j))} seconds in all.</p></div>
    <button type="button"><span class="sign"></span><span class="word">Play</span></button>
    <div class="line" aria-hidden="true"><i></i><span style="left:${((LANDS / jingleLength(j)) * 100).toFixed(1)}%"></span></div>
  </section>`;
const old = [
  ['heart3', 'The third heart fills', heartNotes(3)], ['heart10', 'The golden tenth heart', heartNotes(10)], ['whirl', 'Two who whirl until they match', null], ['farewell', 'A goodbye', null],
] as const;
const longOf = (id: string) => (id === 'farewell' ? Math.max(...farewellNotes().map((t) => t.at + t.long)) : id === 'whirl' ? 24 : id === 'heart3' ? 4 : 5.5);

process.stdout.write(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Music for a finished room</title>
<style>
  :root { color-scheme: dark; --deep: #1c110a; --wood: #3a2415; --grain: #4b301d; --edge: #6d482b; --ink: #f6e9d2; --soft: #cdb393; --glow: #ffc568; --moss: #8fae6a; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; background: radial-gradient(90% 60% at 50% 0, #4a2d18, transparent 70%), var(--deep); color: var(--ink); font: 400 16px/1.55 'Iowan Old Style', 'Palatino Linotype', Palatino, Georgia, serif; }
  main { max-width: 760px; margin: 0 auto; padding: 36px 18px 70px; }
  h1 { font-size: 32px; line-height: 1.15; font-weight: 500; margin: 0 0 10px; text-wrap: balance; }
  h2 { font-size: 20px; font-weight: 500; margin: 0 0 4px; line-height: 1.25; }
  h2 b { color: var(--glow); font-weight: 500; margin-right: 4px; }
  h2 em { font-size: 14px; color: var(--deep); background: var(--moss); border-radius: 99px; padding: 1px 10px; font-style: normal; white-space: nowrap; }
  p { margin: 0 0 8px; max-width: 62ch; }
  .lead, .when, footer { color: var(--soft); }
  .when { font-size: 15px; }
  .when strong { color: var(--ink); font-weight: 500; }
  section { display: grid; grid-template-columns: 112px 1fr auto; gap: 6px 18px; align-items: center; margin: 16px 0; padding: 16px 18px; border-radius: 22px; background: repeating-linear-gradient(94deg, #0000 0 22px, #0000001a 23px 24px), linear-gradient(var(--grain), var(--wood)); box-shadow: inset 0 1px 0 #ffffff1c, inset 0 0 0 1px var(--edge), 0 10px 24px #0007; transition: box-shadow .4s; }
  section.plays { box-shadow: inset 0 1px 0 #ffffff1c, inset 0 0 0 1px var(--glow), 0 0 34px #ffb04a40; }
  .room { width: 112px; height: 112px; display: block; }
  .rug { opacity: 0; }
  .plays .rug { opacity: 1; transition: opacity .6s; }
  .plays .colours { r: 110px; transition: r 2s ease-in-out; }
  button { font: inherit; min-width: 104px; min-height: 48px; padding: 8px 18px; border: 0; border-radius: 99px; color: #2a1608; background: linear-gradient(#ffd990, #eda944); box-shadow: inset 0 1px 0 #fff9, 0 3px 0 #8d5a20; cursor: pointer; display: inline-flex; gap: 9px; align-items: center; justify-content: center; }
  button:hover { filter: brightness(1.06); }
  button:active { transform: translateY(2px); box-shadow: inset 0 1px 0 #fff9, 0 1px 0 #8d5a20; }
  button:focus-visible { outline: 2px solid var(--ink); outline-offset: 3px; }
  .sign { width: 0; height: 0; border: 7px solid transparent; border-left: 11px solid currentColor; border-right: 0; }
  .plays .sign { width: 11px; height: 11px; border: 0; background: currentColor; border-radius: 2px; }
  .line { grid-column: 1 / -1; position: relative; height: 6px; border-radius: 6px; background: #0005; }
  .line i { position: absolute; inset: 0 auto 0 0; width: 0; border-radius: 6px; background: var(--glow); }
  .line span { position: absolute; top: -3px; bottom: -3px; width: 3px; border-radius: 3px; margin-left: -1px; background: var(--moss); }
  .key i { display: inline-block; width: 3px; height: 13px; border-radius: 3px; background: var(--moss); vertical-align: -1px; margin-right: 5px; }
  .old section { grid-template-columns: 1fr auto; padding: 10px 18px; }
  .old h2 { font-size: 17px; margin: 0; }
  h3 { font-size: 22px; font-weight: 500; margin: 40px 0 2px; }
  footer { margin-top: 34px; font-size: 15px; }
  @media (max-width: 560px) { section { grid-template-columns: 76px 1fr; } .room { width: 76px; height: 76px; align-self: start; } section button { grid-column: 1 / -1; width: 100%; } .old section { grid-template-columns: 1fr; } }
  @media (prefers-reduced-motion: reduce) { .plays .colours, .plays .rug { transition: none; } }
</style>
</head>
<body>
<main>
  <h1>Music for a finished room</h1>
  <p class="lead">Four short pieces for when a room in the old tree is done. Which one should it be? A mix is fine too, such as one with another's ending, or slower, or shorter. The little room shows when its colours come.</p>
  <p class="lead key"><i></i>here the party begins</p>
${JINGLES.map(card).join('')}
  <p class="lead">Why not at the pop itself: the pop has its own sound, and then a breath in which everybody gasps. Music there would cover that, and leave nothing for the colours. It can begin at the pop if you would rather.</p>
  <div class="old"><h3>What the game has now</h3><p class="lead">To compare: as loud here as they are in the game, beside each other.</p>
${old.map(([id, name]) => `  <section data-play="${id}" data-long="${longOf(id).toFixed(2)}"><h2>${name}</h2><button type="button"><span class="sign"></span><span class="word">Play</span></button><div class="line" aria-hidden="true"><i></i></div></section>`).join('\n')}
  </div>
  <footer>Everything is made by the page as it plays; nothing is recorded or loaded.</footer>
</main>
<script>
${bundle(['output.ts', 'music.ts', 'ceremony/jingle.ts'])}
const hearts = ${JSON.stringify(Object.fromEntries(old.flatMap(([id, , notes]) => (notes ? [[id, notes.map((n) => [+n.at.toFixed(3), +n.hz.toFixed(2), n.long, n.loud])]] : []))))};
let audio = null, music = null, things = null, now = null;
/** The hearts' bells, as the game plays them (Sounds.heart). */
function bells(out, when, notes) {
  const all = audio.createGain();
  all.gain.value = 0.5;
  all.connect(out);
  for (const [at, hz, long, loud] of notes) for (const [times, much, share] of [[1, 1, 1], [2.76, 0.3, 0.45], [5.4, 0.12, 0.22]]) {
    const o = audio.createOscillator(), g = audio.createGain(), t = when + at;
    o.frequency.value = hz * times;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud * much, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0005, t + long * share);
    o.connect(g).connect(all);
    o.start(t);
    o.stop(t + long * share + 0.02);
  }
  return () => all.gain.setTargetAtTime(0, audio.currentTime, 0.1);
}
function stop() {
  if (!now) return;
  now.end();
  cancelAnimationFrame(now.frame);
  now.box.classList.remove('plays');
  now.box.querySelector('.word').textContent = 'Play';
  now.box.querySelector('.line i').style.width = '0';
  now = null;
}
async function play(box) {
  if (!audio) {
    audio = new AudioContext();
    const out = game.outputOf(audio);
    music = audio.createGain(); things = audio.createGain();
    music.gain.value = ${level('music')}; things.gain.value = ${level('things')};
    music.connect(out); things.connect(out);
  }
  await audio.resume();
  const id = box.dataset.play, long = Number(box.dataset.long), when = audio.currentTime + 0.08;
  const end = id === 'farewell' ? game.playFarewell(audio, music, when) : id === 'whirl' ? game.playWhirl(audio, music, when, 9 / 0.7) : hearts[id] ? bells(things, when, hearts[id]) : game.playJingle(audio, music, when, id);
  const mine = (now = { box, end, frame: 0 });
  box.classList.add('plays');
  box.querySelector('.word').textContent = 'Stop';
  const step = () => {
    if (now !== mine) return;
    const part = (audio.currentTime - when) / long;
    box.querySelector('.line i').style.width = Math.max(0, Math.min(1, part)) * 100 + '%';
    if (part >= 1) return stop();
    mine.frame = requestAnimationFrame(step);
  };
  step();
}
for (const box of document.querySelectorAll('section')) box.querySelector('button').addEventListener('click', () => { const same = now?.box === box; stop(); if (!same) play(box); });
</script>
</body>
</html>
`);
