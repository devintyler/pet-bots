// All page text and controls. Plain DOM: a few helpers, then one function per view.
import { DO, FEEL, TOGETHER, giveTo } from './actions.js';
import { FIRST, SECOND, BREAKS } from '../records.js';
import { roll } from '../dice.js';
import { MODES, LOOKS, CAST } from './view-compare.js';

const h = (tag, props = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props))
    k.startsWith('on')
      ? el.addEventListener(k.slice(2), v)
      : k === 'class'
        ? (el.className = v)
        : v !== undefined && v !== null && el.setAttribute(k, v);
  el.append(...kids.filter((x) => x !== null && x !== undefined));
  return el;
};
const button = (text, onclick, cls = '') => h('button', { class: 'b ' + cls, type: 'button', onclick }, text);
const row = (...kids) => h('div', { class: 'row' }, ...kids);
function choice(options, current, onpick) {
  // a row of buttons where one is on
  const r = row(),
    all = [],
    set = (v) => all.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === String(v))));
  for (const [value, text] of options) {
    const b = button(text, () => {
      set(value);
      onpick(value);
    });
    b.dataset.v = value;
    all.push(b);
  }
  r.append(...all);
  set(current);
  r.set = set;
  return r;
}
function slider(label, { min, max, step = 0.01, value, show = (v) => v.toFixed(2) }, oninput) {
  const out = h('output', {}, show(value)),
    input = h('input', {
      type: 'range',
      min,
      max,
      step,
      'aria-label': label,
      oninput: () => {
        out.textContent = show(+input.value);
        oninput(+input.value);
      },
    });
  input.value = value;
  return h('label', { class: 'field' }, h('span', {}, label, out), input);
}
const HOURS = ['Morning', 'Afternoon', 'Golden hour', 'Dusk', 'Night'];

export class Panel {
  constructor(app) {
    this.app = app;
    this.box = document.getElementById('controls');
    this.card = document.getElementById('card');
    this.painted = document.getElementById('painted');
    this.tabs = document.getElementById('tabs');
    for (const [id, text] of [
      ['eggs', 'Eggs'],
      ['compare', 'Compare'],
      ['corner', 'Corner'],
    ]) {
      const b = h('button', { type: 'button', onclick: () => app.show(id) }, text);
      b.dataset.id = id;
      this.tabs.append(b);
    }
    this.batch = 0;
    this.batches = [
      {
        title: 'Twelve written blind',
        about:
          'Each creature is a short record: a name, a few words for the parts, some colours, a temperament. These were written before anything had been drawn, and no record was touched afterwards. The drawing code was tuned while looking at them, though, so the next batch is the fairer test.',
        records: FIRST,
      },
    ];
    if (SECOND.length)
      this.batches.push({
        title: 'Twelve more, untouched',
        about:
          'Written after the drawing code was finished, with odder ideas and some parts the records describe themselves. Shown exactly as they came out.',
        records: SECOND,
      });
    this.batches.push({
      title: 'Four that do not work',
      about:
        'Asked for on purpose, because the record has no words for them. They stay alive and do everything the others do, but they are not what was asked for.',
      records: BREAKS,
    });
  }
  show(name) {
    for (const b of this.tabs.children)
      b.dataset.id === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    this.card.hidden = true;
    this.painted.hidden = true;
    this.box.replaceChildren(...this[name](this.app.view));
    this.box.parentElement.scrollTop = 0;
  }

  // ---- shared: everything a creature can be asked to do ---------------------------------------------------------
  verbs(view, { together = true } = {}) {
    this.who = h('h2', {}, 'Ask them to');
    const all = (fn) => () => view.each(fn);
    return [
      this.who,
      row(...Object.entries(DO).map(([t, fn]) => button(t, all(fn)))),
      h('h2', {}, 'Make them feel'),
      row(
        ...Object.entries(FEEL).map(([t, mood]) =>
          button(
            t,
            all((c) => {
              if (c.stance === 'nap') c.stance = 'stand';
              c.setMood(mood);
            }),
          ),
        ),
      ),
      together ? h('h2', {}, 'Give them something') : null,
      together
        ? row(
            ...Object.entries(TOGETHER).map(([t, fn]) => button(t, all(fn))),
            view.neighbours && this.app.name !== 'compare'
              ? button('Give it to a neighbour', () => {
                  const p = view.neighbours();
                  if (!p.length) this.app.say('There is nobody next to them right now.');
                  p.forEach(([a, b, w]) => giveTo(a, b, w));
                })
              : null,
          )
        : null,
    ].filter(Boolean);
  }
  tuning() {
    const O = this.app.options;
    return [
      h('h2', {}, 'Eyes follow you'),
      choice(
        [
          ['off', 'No'],
          ['pupils', 'Only the pupils'],
          ['full', 'Whole face'],
        ],
        O.follow,
        (v) => {
          O.follow = v;
        },
      ),
      h('h2', {}, 'When they turn round'),
      choice(
        [
          ['card', 'Card flip'],
          ['lead', 'Eyes lead'],
          ['round', 'Face rolls round'],
        ],
        O.turn,
        (v) => {
          O.turn = v;
        },
      ),
      slider(
        'Softness',
        { min: 0, max: 2, value: O.squash, show: (v) => (v < 0.05 ? 'stiff' : v.toFixed(1) + '×') },
        (v) => {
          O.squash = v;
        },
      ),
      slider(
        'Springiness of ears and tails',
        {
          min: 0,
          max: 1,
          value: O.spring,
          show: (v) => (v < 0.03 ? 'firm' : v > 0.97 ? 'loose' : Math.round(v * 100) + '%'),
        },
        (v) => {
          O.spring = v;
        },
      ),
      slider('Speed', { min: 0.1, max: 1.5, value: O.tempo, show: (v) => v.toFixed(2) + '×' }, (v) => {
        O.tempo = v;
      }),
    ];
  }

  // ---- eggs -----------------------------------------------------------------------------------------------------
  eggs(view) {
    view.onSelect = (cell) => {
      if (this.who) this.who.textContent = cell ? `Ask ${cell.record.name} to` : 'Ask them to';
      this.showCard(view, cell);
    };
    const title = h('h1'),
      about = h('p'),
      back = button('Earlier batch', () => go(this.batch - 1)),
      more = button('Hatch more eggs', () => go(this.batch + 1), 'main');
    const go = (i) => {
      if (i < 0) return;
      if (i >= this.batches.length) {
        const n = this.batches.length,
          seed = Math.floor(Math.random() * 1e6);
        this.batches.push({
          title: 'Twelve rolled with dice',
          about:
            'No idea behind these: every part was picked at random, to show how far the drawing reaches and where it gets silly. A language model would do better than dice.',
          records: Array.from({ length: 12 }, (_, k) => roll(seed + k)),
        });
        i = n;
      }
      this.batch = i;
      const b = this.batches[i];
      title.textContent = b.title;
      about.textContent = b.about;
      back.disabled = i === 0;
      view.hatch(b.records, { eggs: !this.app.calm });
    };
    const again = button('Hatch these again', () => view.hatch(this.batches[this.batch].records));
    const own = button('Write your own', () => {
      if (!view.selected) view.select(view.cells[0]);
      this.card.querySelector('textarea').focus();
    });
    if (!view.cells.length) go(this.batch);
    else {
      const b = this.batches[this.batch];
      title.textContent = b.title;
      about.textContent = b.about;
      back.disabled = this.batch === 0;
    }
    return [title, about, row(more), row(back, again, own), ...this.verbs(view), ...this.tuning()];
  }
  showCard(view, cell) {
    this.card.hidden = !cell;
    if (!cell) return;
    const c = cell.creature,
      text = h('textarea', { spellcheck: 'false', 'aria-label': `Record of ${cell.record.name}` });
    text.value = pretty(cell.record);
    const msg = h(
      'p',
      {},
      c.rec.fix?.length
        ? `Repaired on the way in: ${c.rec.fix.join('; ')}.`
        : 'This is all the creature is made from. Change anything and hatch it.',
    );
    const hatch = button(
      'Hatch this record',
      () => {
        let r;
        try {
          r = JSON.parse(text.value);
        } catch (e) {
          msg.textContent = `This is not valid JSON yet: ${e.message}`;
          msg.className = 'bad';
          return;
        }
        view.replace(cell, r);
        view.select(cell);
      },
      'main',
    );
    this.card.replaceChildren(
      h('h2', {}, cell.record.name || 'Nameless'),
      h('p', {}, cell.record.note || ''),
      text,
      msg,
      row(
        hatch,
        button('Close', () => view.select(null)),
      ),
    );
  }

  // ---- compare --------------------------------------------------------------------------------------------------
  compare(view) {
    const title = h('h1'),
      about = h('p'),
      extra = h('div'),
      modes = choice(
        Object.entries(MODES).map(([k, m]) => [k, m.title]),
        view.mode,
        (m) => view.set(m),
      );
    modes.classList.add('wrap');
    const looks = choice(
        Object.keys(LOOKS).map((k) => [k, k]),
        view.look,
        (k) => view.show(k),
      ),
      cast = choice(
        Object.keys(CAST).map((k) => [k, k]),
        'Jelly',
        (k) => view.set(view.mode, CAST[k]()),
      );
    const fill = (m) => {
      modes.set(m);
      title.textContent = MODES[m].title;
      about.textContent = MODES[m].about;
      extra.replaceChildren(
        ...(m === 'painted'
          ? [h('h2', {}, 'The same feeling in both'), looks]
          : MODES[m].own
            ? [h('h2', {}, 'Try it with'), cast]
            : []),
      );
      this.painted.hidden = m !== 'painted';
    };
    view.onMode = fill;
    view.onLook = (look, file) => {
      this.painted.src = './ref/' + file;
      looks.set(look);
      this.asleep = look === 'Asleep';
    };
    view.onFrame = ({ u, cy }) => {
      if (view.mode !== 'painted') return;
      const s = view.spots[0],
        tall = (this.asleep ? 0.72 : 1.27) * u,
        P = this.painted;
      P.style.height = tall + 'px';
      P.style.left = this.app.w / 2 - s.x * u + 'px';
      P.style.top = this.app.h / 2 + (cy + (this.asleep ? 0.04 : 0.055)) * u + 'px';
    };
    fill(view.mode);
    if (view.mode === 'painted') view.onLook(view.look, LOOKS[view.look][0]);
    return [title, about, modes, extra, ...this.verbs(view, { together: true }), ...this.tuning()];
  }

  // ---- corner ---------------------------------------------------------------------------------------------------
  corner(view) {
    view.onSelect = (c) => {
      this.who.textContent = c ? `Ask ${c.rec.name} to` : 'Ask them to';
      rest.hidden = !c;
    };
    const rest = button('Leave them be', () => view.select(null));
    rest.hidden = !view.selected;
    const egg = button(
        '',
        () => {
          if (view.egg) {
            if (view.egg.started) return;
            view.hatchEgg();
          } else view.layEgg();
          label();
        },
        'main',
      ),
      label = () => {
        egg.textContent = view.egg ? 'Hatch the egg' : 'Bring another egg';
      };
    label();
    view.onEgg = label;
    const quiet = choice(
      [
        ['live', 'Do as they please'],
        ['wait', 'Wait for me'],
      ],
      view.quiet ? 'wait' : 'live',
      (v) => {
        view.quiet = v === 'wait';
      },
    );
    return [
      h('h1', {}, 'A corner to live in'),
      h(
        'p',
        {},
        'Left alone, they wander, play, share and nap. Pick one up and drop it, throw the plum, tap the ground to send someone there, or tap the egg.',
      ),
      row(egg, rest),
      quiet,
      slider('Time of day', { min: 0, max: 4, value: view.hour, show: (v) => HOURS[Math.round(v)] }, (v) =>
        view.setHour(v),
      ),
      slider(
        'Blur away from the focus',
        { min: 0, max: 2, value: view.blur ?? 1, show: (v) => (v < 0.02 ? 'off' : v.toFixed(1) + '×') },
        (v) => {
          view.blur = v;
        },
      ),
      slider(
        'Come closer',
        { min: 0, max: 1, value: (1.12 - view.zoomTo) / 0.62, show: (v) => Math.round(v * 100) + '%' },
        (v) => {
          view.zoomTo = 1.12 - v * 0.62;
        },
      ),
      ...this.verbs(view),
      ...this.tuning(),
    ];
  }
}

// JSON, but laid out the way a person would: one line per idea
function pretty(rec) {
  const line = (v) =>
    JSON.stringify(v).replace(/([,:])(?=\S)/g, (m, p, i, s) => {
      const quotes = s.slice(0, i).replace(/\\"/g, '').split('"').length - 1;
      return quotes % 2 ? m : m + ' ';
    });
  return (
    '{\n' +
    Object.entries(rec)
      .map(([k, v]) => `  ${JSON.stringify(k)}: ${line(v)}`)
      .join(',\n') +
    '\n}'
  );
}
