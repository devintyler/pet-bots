/**
 * A list of numbers that grows, kept the way the graphics wants it. A plain list of this length is slow to fill and to copy,
 * and `push(...several)` costs a call for every number. So room is asked for first, and then written into directly.
 */
export class Numbers {
  all = new Float32Array(1024);
  length = 0;
  /** Room for `n` more at the end. Returns where it begins; `all` may be another array afterwards, so read it after this. */
  room(n: number): number {
    const at = this.length;
    this.length += n;
    if (this.length > this.all.length) {
      const more = new Float32Array(this.length * 2);
      more.set(this.all);
      this.all = more;
    }
    return at;
  }
  /** Only what has been written, as a copy of its own. */
  used(): Float32Array {
    return this.all.slice(0, this.length);
  }
}
