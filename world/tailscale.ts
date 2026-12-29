// The owner's own Tailscale devices are let in without typing anything.
//
// What this does and does not do: a connection that arrives on a Tailscale address of this machine, from a Tailscale peer
// that belongs to the same Tailscale user as this machine, counts as the owner's own device. The only thing that follows
// is that the server hands that browser the ordinary owner cookie when it asks for the page itself (server.ts). Nothing is
// trusted by address afterwards: words such as /tell still need the cookie, which is SameSite=Strict.
//
// Everything that is not clearly the owner's own device means "not recognised": another user's device, a device shared in
// from another tailnet, a tagged device (a server or a gateway has no person), a connection from loopback or the home
// network or from a proxy (`tailscale serve` arrives from loopback), and every error, timeout or odd answer of the
// daemon. Headers such as X-Forwarded-For are never read here. Nothing about a device is logged or sent to a page.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

/** Runs `tailscale` with these arguments and gives back what it printed; throws on any failure. */
export type Ask = (args: string[]) => Promise<string>;

const SECOND = 1000;
const REMEMBER = 30 * SECOND; // an answer, yes or no, is kept this long
const REMEMBERED = 50; // addresses kept at most
const AT_ONCE = 2; // lookups side by side at most; others are "not recognised" for now, and not remembered

/** The real daemon, asked without a shell and with a short timeout, beside the game and not in it. */
export const askTailscale: Ask = (args) =>
  new Promise((ok, fail) => {
    execFile('tailscale', args, { timeout: 2 * SECOND, maxBuffer: 1024 * 1024, windowsHide: true }, (error, out) => (error ? fail(error) : ok(out)));
  });

/** This is an address Tailscale hands out (100.64.0.0/10 or fd7a:115c:a1e0::/48), written the way Node writes it; else null. */
export function tailscaleAddress(given: string | undefined): string | null {
  if (!given || given.includes('%')) return null;
  const plain = given.toLowerCase().replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, ''); // an IPv4 address seen through an IPv6 socket
  if (net.isIPv4(plain)) {
    const [a, b] = plain.split('.').map(Number);
    return a === 100 && b >= 64 && b <= 127 ? plain : null;
  }
  return net.isIPv6(plain) && plain.startsWith('fd7a:115c:a1e0:') ? plain : null;
}

type Said = { at: number; ok: boolean };

export class OwnDevices {
  private file: string;
  private ask: Ask;
  private clock: () => number;
  private said = new Map<string, Said>();
  private working = new Map<string, Promise<boolean>>();

  /** The switch is a file in the data folder: while it is there, nobody is recognised. */
  constructor(folder: string, ask: Ask = askTailscale, clock: () => number = Date.now) {
    this.file = path.join(folder, 'no-own-devices');
    this.ask = ask;
    this.clock = clock;
  }
  get on(): boolean {
    return !fs.existsSync(this.file);
  }
  set on(value: boolean) {
    if (value) fs.rmSync(this.file, { force: true });
    else fs.writeFileSync(this.file, 'Tailscale devices are not recognised while this file is here.\n', { mode: 0o600 });
    this.said.clear();
  }

  /** Is this connection, from `remote` to `local` (both as the socket says), one of the owner's own devices? Never throws. */
  async recognises(remote: string | undefined, local: string | undefined): Promise<boolean> {
    try {
      if (!this.on) return false;
      const from = tailscaleAddress(remote), to = tailscaleAddress(local);
      if (!from || !to) return false; // loopback, the home network and the rest do not even ask the daemon
      const key = `${from}>${to}`, now = this.clock(), known = this.said.get(key);
      if (known && now - known.at < REMEMBER) return known.ok;
      const going = this.working.get(key);
      if (going) return await going;
      if (this.working.size >= AT_ONCE) return false;
      const work = this.look(from, to).then(
        (ok) => this.keep(key, ok),
        () => this.keep(key, false),
      );
      this.working.set(key, work);
      work.finally(() => this.working.delete(key));
      return await work;
    } catch {
      return false;
    }
  }
  private keep(key: string, ok: boolean): boolean {
    this.said.delete(key);
    this.said.set(key, { at: this.clock(), ok });
    if (this.said.size > REMEMBERED) this.said.delete(this.said.keys().next().value!);
    return ok;
  }
  /** Both of the daemon's views have to agree: `status` for this machine and the peer, `whois` for who owns the peer. */
  private async look(from: string, to: string): Promise<boolean> {
    const [status, whois] = await Promise.all([this.ask(['status', '--json']), this.ask(['whois', '--json', from])]);
    const state = JSON.parse(status), who = JSON.parse(whois);
    const self = state?.Self, user = self?.UserID;
    if (state?.BackendState !== 'Running' || !Number.isInteger(user) || user <= 0) return false;
    if (!none(self.Tags) || !has(self.TailscaleIPs, to)) return false; // a tagged machine has no person; and this machine must own the address
    const peers: unknown[] = Object.values(state.Peer ?? {});
    const peer = peers.find((p: any) => has(p?.TailscaleIPs, from)) as any;
    if (!peer || peer.UserID !== user || peer.ShareeNode === true || !none(peer.Tags)) return false;
    const node = who?.Node;
    return node?.User === user && who?.UserProfile?.ID === user && none(node.Tags) && !node.Sharer && addressesOf(node).includes(from);
  }
}

const none = (tags: unknown): boolean => tags === undefined || tags === null || (Array.isArray(tags) && tags.length === 0);
const has = (list: unknown, address: string): boolean => Array.isArray(list) && list.includes(address);
const addressesOf = (node: any): string[] => (Array.isArray(node?.Addresses) ? node.Addresses.map((a: unknown) => String(a).replace(/\/\d+$/, '')) : []);
