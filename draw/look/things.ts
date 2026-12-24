// Things side by side on one sheet, to look at them before they go into the game. They come behind the # of the address, as a
// list of records, so this page needs to know nothing of where they are from (world/tools/goods-page.ts uses it).
import { WebGLRenderer } from 'three';
import { list, must } from '../../shared/check.ts';
import { ItemRecord } from '../../shared/item.ts';
import { drawPortrait } from '../paint/portrait.ts';
import { ItemDrawing } from '../things/item.ts';
import { report, reportMistakes } from './report.ts';

reportMistakes();
const records = must(list(ItemRecord, { least: 1, most: 200 }), JSON.parse(decodeURIComponent(location.hash.slice(1))), 'the things');
const S = 170, ACROSS = 7, renderer = new WebGLRenderer();
const sheet = document.createElement('canvas'), pen = sheet.getContext('2d')!;
sheet.width = S * ACROSS;
sheet.height = (S + 20) * Math.ceil(records.length / ACROSS);
pen.fillStyle = '#edf4ea';
pen.fillRect(0, 0, sheet.width, sheet.height);
pen.fillStyle = '#1e3b3a';
pen.font = '13px sans-serif';
for (const [i, record] of records.entries()) {
  const view = new ItemDrawing(record), x = (i % ACROSS) * S, y = Math.floor(i / ACROSS) * (S + 20);
  const picture = Object.assign(new Image(), { src: drawPortrait(renderer, view.drawing.mesh, view.frame, S * 2) });
  await picture.decode();
  pen.drawImage(picture, x + 8, y + 4, S - 16, S - 16);
  pen.fillText(record.name, x + 8, y + S + 6);
}
report({ png: sheet.toDataURL('image/png') });
