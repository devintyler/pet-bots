# mind: what the models are asked

Empty until round 2, after the owner has judged round 1.

**Will own:** the prompts, memory (opinions, projects, private games), looking back at night, and the spending: the exact
model behind each short name, its price, the locks on the budget, and `PETS_CLAUDE_KEY`. No other folder reads a key.

**Must keep to**
- Which model does a job, and its backup: `settings.models`, by the rule in `shared/settings.ts`.
- What it gets is a `Situation`, what it gives is a scene that `readScene` accepts.
- Fixed text first and the moment last, so that prompt caching works (`docs/architecture.md`, section 4).
- Start from `spikes/story-test/` (prompt, money lock) and `spikes/creature-test/`; import neither.

**Must not touch:** the other folders. It writes nothing into the world: it answers, and `world/` decides.
