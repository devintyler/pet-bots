// The real models. Only what the owner starts on purpose imports this file: the trial, and later the world's own start.
import type { ModelName } from '../../shared/settings.ts';
import { claude } from './claude.ts';
import { deepseek } from './deepseek.ts';
import { readKey } from './key.ts';
import type { Asker } from './question.ts';

/** `keys` is the .env file. A missing key stops here, and not in the middle of the night. */
export const realModels = (keys: string): Partial<Record<ModelName, Asker>> => ({
  haiku: claude(readKey('PETS_CLAUDE_KEY', keys)),
  deepseek: deepseek(readKey('DEEPSEEK_API_KEY', keys)),
});
