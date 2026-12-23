// In a file of its own: week.ts loads prompts-file.ts while it runs, so prompts-file.ts must not load week.ts back.
export const CAP = 1;
