// Every sound the tree page starts, with when and from where, and the level at the output, inside Deep for a while:
// `node sounds-log.ts OUT [seconds]`. Each start of an oscillator or a buffer is logged with the line of code that started
// it; the output is watched by an analyser (overall, and below 200 Hz where a thump lives) every 25 ms. Prints the
// sources by line, and for each loud moment below 200 Hz the sounds that started just before it.
import http from 'node:http';
import fs from 'node:fs';
const W = new URL('../../..', import.meta.url).pathname.replace(/\/$/, '');
const { sendFile } = await import(W + '/tools/serve.ts');
const { openBrowser, pause } = await import(W + '/home/tools/browser.ts');
const [out, secondsArg = '180', extra = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const server = http.createServer((a, b) => sendFile(a.url ?? '/', b));
await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
const base = `http://127.0.0.1:${(server.address() as any).port}/home/tree/`;
const b = await openBrowser({ width: 1280, height: 720 });
await b.open(`${base}?look=deep&start=ring&rooms=7${extra}`);
for (let i = 0; i < 120 && !(await b.run('return typeof tree !== "undefined"')); i++) await pause(300);
await b.run(`
  window.heard = { starts: [], levels: [] };
  const where = () => (new Error().stack || '').split('\\n').slice(2, 6).map((l) => l.replace(/^.*\\/home\\//, '').replace(/\\?[^:]*/, '')).join(' < ');
  const start = AudioScheduledSourceNode.prototype.start;
  AudioScheduledSourceNode.prototype.start = function (when = 0, ...rest) {
    const what = this instanceof OscillatorNode ? this.type + ' ' + Math.round(this.frequency.value) + 'Hz' : this instanceof AudioBufferSourceNode ? 'buffer ' + (this.buffer ? this.buffer.duration.toFixed(2) + 's' : '') + (this.loop ? ' loop' : '') : 'other';
    heard.starts.push({ at: Math.max(when, this.context.currentTime), what, from: where() });
    return start.call(this, when, ...rest);
  };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && !to.context.__probe) {
      const a = to.context.createAnalyser(); a.fftSize = 2048; connect.call(this, a); to.context.__probe = a;
      const bins = new Float32Array(a.frequencyBinCount), wave = new Float32Array(a.fftSize), hzPer = to.context.sampleRate / a.fftSize;
      setInterval(() => {
        a.getFloatFrequencyData(bins); a.getFloatTimeDomainData(wave);
        let low = 0; for (let i = 1; i * hzPer < 200; i++) low += 10 ** (bins[i] / 10);
        const rms = Math.sqrt(wave.reduce((s, v) => s + v * v, 0) / wave.length);
        heard.levels.push({ at: to.context.currentTime, low: 10 * Math.log10(low + 1e-12), rms: 20 * Math.log10(rms + 1e-9) });
      }, 25);
    }
    return connect.call(this, to, ...rest);
  };
  await tree.sound.wake();
  return 1;`);
const seconds = Number(secondsArg);
await pause(seconds * 1000);
const heard = await b.run('return heard');
fs.writeFileSync(`${out}/sounds-log.json`, JSON.stringify(heard));
const by = new Map<string, number>();
for (const s of heard.starts) by.set(`${s.what.replace(/\d+Hz/, (m: string) => m)} | ${s.from.split(' < ')[0]}`, (by.get(`${s.what.replace(/\d+Hz/, (m: string) => m)} | ${s.from.split(' < ')[0]}`) ?? 0) + 1);
console.log(`${heard.starts.length} starts in ${seconds} s; by kind and line (first 40):`);
for (const [k, n] of [...by].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(String(n).padStart(5), k);
const lows = heard.levels.map((l: any) => l.low).sort((a: number, b: number) => a - b), median = lows[Math.floor(lows.length / 2)];
console.log(`below 200 Hz: median ${median.toFixed(1)} dB; loudest moments 8 dB or more above it:`);
let lastAt = -9;
for (const l of heard.levels) {
  if (l.low < median + 8 || l.at - lastAt < 0.5) continue;
  lastAt = l.at;
  const before = heard.starts.filter((s: any) => s.at <= l.at + 0.01 && s.at > l.at - 0.25).map((s: any) => `${s.what} (${s.from.split(' < ').slice(0, 2).join(' < ')})`);
  console.log(`  ${l.at.toFixed(2)} s: low ${l.low.toFixed(1)} dB, all ${l.rms.toFixed(1)} dB <- ${[...new Set(before)].join('; ') || 'nothing started just before'}`);
}
console.log(b.log.filter((l: string) => l.startsWith('error')).slice(-3).join('\n') || 'no errors');
b.close(); server.close(); process.exit(0);
