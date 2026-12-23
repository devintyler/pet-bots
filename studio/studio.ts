// The studio draws a creature without a screen: a Firefox without a window opens page/sheet.html, which runs the same
// drawing code as the home.
import { visit } from '../draw/look/firefox.ts';
import type { CreatureRecord } from '../shared/creature.ts';

/** `problems`: what the soak test found. Empty means that it may live here. */
export type Drawn = { png: Buffer; problems: string[] };
export type Studio = { draw(record: CreatureRecord, partner: CreatureRecord): Promise<Drawn> };
export class StudioFailed extends Error {}

const PATIENCE = 240; // seconds; about 20 to 40 are normal on the mini PC
const MOST = 6; // problems that are passed on: one broken part can give dozens

export const firefoxStudio: Studio = {
  async draw(record, partner) {
    // Behind the #, so that it stays in the browser and may be as long as it likes.
    const asked = encodeURIComponent(JSON.stringify({ record, partner }));
    const { png, text, error } = await visit(`/studio/page/sheet.html#${asked}`, PATIENCE);
    if (error || !png || !text) throw new StudioFailed(`the studio could not draw it: ${error ?? 'nothing came back'}`);
    return { png: Buffer.from(png.split(',')[1], 'base64'), problems: (JSON.parse(text) as string[]).slice(0, MOST) };
  },
};
