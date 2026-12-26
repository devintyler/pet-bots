// New words for a model are written into the prompt files, and are not sent until the owner has read them and said yes.
// This is the switch for each. While it is false, what is sent is to the letter what it was.
//
// To switch one on: set it to true, run `node mind/tools/prompts-file.ts` (PROMPTS.md then shows what is sent), and start
// the home anew. The words themselves are in scene.ts and night.ts, under the same names.
export const APPROVED = {
  /** Trial 1, prompt A: the scene answer carries `upto`, the line for whoever watches. */
  line: false,
  /** Trial 1, prompt J: a scene starts from what they are doing. With it the moment says what each is busy with. */
  fromWhereTheyAre: false,
  /** Trial 3, the dream part of prompt C: the night also answers with a dream. Without it code picks the dreams. */
  dreams: false,
};
export type Approved = typeof APPROVED;
