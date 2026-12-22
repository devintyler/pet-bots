// Lets Node run the visual test's drawing code: the page finds three.js through its import map, Node through this.
import { registerHooks } from 'node:module';
const at = (p) => new URL(`../visual-test/vendor/${p}`, import.meta.url).href;
const VENDOR = {
  three: at('three/three.module.js'),
  delaunator: at('delaunator/index.js'),
  'robust-predicates': at('robust-predicates/index.js'),
};
const OURS = /\/(visual-test|story-test)\/(?!node_modules)/;
registerHooks({
  resolve: (name, ctx, next) => (VENDOR[name] ? { url: VENDOR[name], format: 'module', shortCircuit: true } : next(name, ctx)),
  // the drawing code has no package.json that says it is made of modules
  load: (url, ctx, next) => next(url, OURS.test(url) && url.endsWith('.js') ? { ...ctx, format: 'module' } : ctx),
});
