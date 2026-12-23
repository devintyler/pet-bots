// Opus, behind a small face that a pretend model has too (pretend.ts).
import fs from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import { KEY_FILE, KEY_NAME } from './limits.ts';
import type { Usage } from './money.ts';
import type { Request } from './prompts.ts';

export type Reply = { stop: string | null; content: Anthropic.ContentBlock[]; usage: Usage };
export type Model = {
  /** Only what a real model made may ever get into the world. */
  readonly real: boolean;
  ask(request: Request): Promise<Reply>;
};

/** What went wrong, in the two senses that matter: may it have cost money, and is it worth trying again? */
export class CallFailed extends Error {
  billed: boolean;
  again: boolean;
  constructor(message: string, { billed, again }: { billed: boolean; again: boolean }) {
    super(message);
    this.billed = billed;
    this.again = again;
  }
}

/** Takes one line out of the file and looks at nothing else in it. The key is never printed, stored or put in a message. */
export function readKey(file = KEY_FILE): string {
  const line = fs.readFileSync(file, 'utf8').split('\n').find((l) => l.startsWith(`${KEY_NAME}=`));
  const key = line?.slice(KEY_NAME.length + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
  if (!key) throw new Error(`${KEY_NAME} is not in ${file}. No other key is tried.`);
  return key;
}

export class Opus implements Model {
  readonly real = true;
  #client: Anthropic;
  #name: string;
  /** `name` is the exact name of the model. It is configuration, so it is handed in. */
  constructor(name: string, key: string, baseURL = 'https://api.anthropic.com') {
    this.#name = name;
    // Everything is given here, and the SDK's own places to look are emptied, so it cannot find another key or sign-in.
    for (const variable of Object.keys(process.env)) if (variable.startsWith('ANTHROPIC_')) delete process.env[variable];
    // It must not try again by itself: every try has to pass the money locks.
    this.#client = new Anthropic({ apiKey: key, authToken: null, baseURL, maxRetries: 0, timeout: 10 * 60 * 1000 });
  }
  async ask(request: Request): Promise<Reply> {
    try {
      const m = await this.#client.messages.stream({ model: this.#name, ...request }).finalMessage();
      // the locks count with this model's price
      if (!m.model.startsWith(this.#name)) throw new CallFailed(`somebody else answered: ${m.model}`, { billed: true, again: false });
      return { stop: m.stop_reason, content: m.content, usage: m.usage };
    } catch (e) {
      if (e instanceof CallFailed) throw e;
      if (e instanceof Anthropic.RateLimitError || e instanceof Anthropic.InternalServerError) throw new CallFailed(`the API is busy (${e.status})`, { billed: false, again: true });
      if (e instanceof Anthropic.APIError && e.status) throw new CallFailed(`the API refused the request (${e.status})`, { billed: false, again: false });
      throw new CallFailed('the connection broke', { billed: true, again: true }); // it may have been answering already
    }
  }
}
