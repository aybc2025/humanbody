// What you see over the inside tour: the text card, the plan of the body, and the markers you can press.
import { STOPS, ROUTE, POINTS } from './inside-data.js';
import { PLAN } from './plan.js';

const T = {
  inside: ['Inside the body', 'בתוך הגוף'], next: ['Next', 'הבא'], prev: ['Back', 'הקודם'], leave: ['Go outside', 'לצאת החוצה'], about: ['About this part', 'על האיבר'], back: ['Back to the view', 'חזרה למבט'],
  hint: ['Drag to look around. Press a ring to move there.', 'גררו כדי להסתכל מסביב. לחצו על טבעת כדי לעבור לשם.'], hint1: ['Drag to look around. Press a dot to read about it.', 'גררו כדי להסתכל מסביב. לחצו על נקודה כדי לקרוא עליה.'], map: ['Plan of the body', 'תוכנית הגוף'], moveTo: ['Go to', 'מעבר אל'],
  only: { f: ['Only in a woman', 'רק אצל אישה'], m: ['Only in a man', 'רק אצל גבר'] }, failed: ['This view did not load. Try again.', 'המבט לא נטען. נסו שוב.'], details: ['Show the text', 'הצגת הטקסט'], retry: ['Try again', 'ניסיון נוסף'],
};
const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

export function createInsideUi({ root, inside, t, parts, icons, small, who, go }) {
  const marks = el('div'), card = el('section'), map = el('div'); marks.id = 'marks'; card.id = 'room'; map.id = 'plan'; card.setAttribute('aria-live', 'polite'); root.append(marks, map, card);
  let point = null, moved = false, planOpen = false, folded = false, failed = null, list = [];
  const route = () => ROUTE.filter(id => !STOPS[id].sex || who() === 'both' || STOPS[id].sex === who() || id === inside.stop), sexOf = () => STOPS[inside.stop]?.sex || (who() === 'm' ? 'm' : 'f');

  function paintCard() {
    const id = inside.stop; if (!id && !failed) { card.innerHTML = ''; return; }
    if (failed) { card.innerHTML = `<h2>${t(T.inside)}</h2><p>${t(T.failed)}</p><div class="row"><button class="plain" type="button" data-room="leave">${t(T.leave)}</button><button class="primary" type="button" data-room="retry">${t(T.retry)}</button></div>`; return; }
    const s = STOPS[id], p = point && POINTS[point], R = route(), i = R.indexOf(id), mini = folded && !p; card.classList.toggle('mini', mini);
    const fold = p ? '' : `<button class="fold" type="button" data-room="fold" aria-expanded="${!mini}" aria-label="${t(T.details)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>`, where = s.sex ? t(T.only[s.sex]) : t(parts[s.part].n);
    card.innerHTML = fold + (p ? `<p class="where">${t(s.t)}</p><h2>${t(p.t)}</h2><p>${t(p.x)}</p><div class="row"><button class="primary" type="button" data-room="close">${t(T.back)}</button></div>`
      : `<p class="where">${where}</p><h2>${t(s.t)}</h2><p>${t(s.x)}</p>${moved ? '' : `<p class="hint">${t(Object.keys(s.to).length ? T.hint : T.hint1)}</p>`}<div class="row"><button class="plain about" type="button" data-go="${s.part}">${t(T.about)}</button><button class="plain" type="button" data-room="prev"${i > 0 ? '' : ' disabled'}>${t(T.prev)}</button><button class="primary" type="button" data-room="next">${t(i === R.length - 1 ? T.leave : T.next)}</button></div>`);
  }
  function paintMap() {
    const pl = PLAN[sexOf()], cur = inside.stop;
    map.innerHTML = `<button type="button" class="ghost" data-room="plan" aria-expanded="${planOpen}">${icons.map}<span>${t(T.map)}</span></button><button type="button" class="ghost" data-room="leave">${icons.close}<span>${t(T.leave)}</span></button>
      <div class="sheet"${planOpen || !small.matches ? '' : ' hidden'}><svg viewBox="-31 -2 62 104" role="group" aria-label="${t(T.map)}" direction="ltr"><path class="body" d="${pl.path}"/>
      ${Object.entries(pl.dots).map(([id, [x, y]]) => `<a href="#inside-${id}" class="${id === cur ? 'on' : ''}" aria-label="${t(STOPS[id].t)}"${id === cur ? ' aria-current="true"' : ''}><title>${t(STOPS[id].t)}</title><circle class="hit" cx="${x}" cy="${y}" r="2.6"/><circle cx="${x}" cy="${y}" r="${id === cur ? 1.9 : 1.25}"/></a>`).join('')}</svg><p>${cur ? t(STOPS[cur].t) : ''}</p></div>`;
  }
  function add(id, kind, text, prefix, d) { const b = el('button', kind); b.type = 'button'; b.dir = 'auto'; b.dataset[kind] = id; const s = el('span'); s.textContent = text; b.append(el('i'), s); if (prefix) b.setAttribute('aria-label', `${prefix} ${text}`); marks.append(b); list.push([id, b, kind, d]); }
  function paintMarks() { marks.textContent = ''; list = []; const id = inside.stop; if (!id) return; for (const [to, d] of Object.entries(STOPS[id].to)) add(to, 'move', t(STOPS[to].t), t(T.moveTo), d); for (const p in POINTS) if (POINTS[p].in === id) add(p, 'info', t(POINTS[p].t), null, POINTS[p].at); }
  const paint = () => { root.hidden = !inside.active && !failed; paintCard(); paintMap(); paintMarks(); };
  async function move(id, aim) { failed = null; try { await inside.go(id, aim); } catch (e) { console.warn(e.message); failed = id; paintCard(); } }
  const ui = {
    paint, moved(id) { point = ui.next && POINTS[ui.next]?.in === id ? ui.next : null; ui.next = null; folded = false; paint(); history.replaceState(null, '', '#inside-' + id); },
    async enter(id, p) { const spot = POINTS[p]?.in === id ? p : null; ui.next = spot; failed = null; planOpen = false; root.hidden = false; try { await (inside.active ? inside.go(id, spot && POINTS[spot].at) : inside.enter(id, spot && POINTS[spot].at)); if (inside.stop === id) { point = spot; } } catch (e) { console.warn(e.message); failed = id; } paint(); },
    leave() { inside.leave(); failed = null; point = null; root.hidden = true; marks.textContent = ''; list = []; },
    escape() { if (point) { point = null; paintCard(); } else go('home'); },
    frame() {
      const W = root.clientWidth, H = root.clientHeight, v = ui.v ||= {}, busy = inside.moving(), boxes = [], blocked = [card, ...map.children].map(e => e.getBoundingClientRect()).filter(r => r.width);
      inside.lift = small.matches && blocked[0] ? (H - 64 - blocked[0].top) / 2 : 0;
      for (const [id, b, kind, d] of list) {
        inside.project(d, v); let on = !busy && v.z < 1 && v.x > 12 && v.x < W - 12 && v.y > 70 && v.y < H - 12 && !blocked.some(r => v.y > r.top - 46 && v.y < r.bottom + 14 && v.x > r.left - 14 && v.x < r.right + 14);
        if (on && kind === 'info') on = !boxes.some(q => v.x > q[0] - 12 && v.x < q[2] + 12 && v.y > q[1] - 12 && v.y < q[3] + 12);
        b.classList.toggle('on', on); if (!on) continue; if (kind === 'move') boxes.push([v.x - 26, v.y - 26, v.x + 26, v.y + 26]); b.style.transform = `translate(${v.x.toFixed(1)}px,${v.y.toFixed(1)}px)`; b.classList.toggle('sel', id === point);
        const w = b._w ||= b.lastChild.offsetWidth, r = kind === 'move' ? 28 : 18, y = v.y + r + 1, box = [v.x - w / 2 - 4, y, v.x + w / 2 + 4, y + 30], clash = box[0] < 0 || box[2] > W || blocked.some(q => box[0] < q.right && box[2] > q.left && box[1] < q.bottom && box[3] > q.top) || boxes.some(q => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1]);
        if (!clash) boxes.push(box); b.classList.toggle('mute', clash);
      }
    },
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.move) { moved = true; move(d.move); }
    else if (d.info) { point = point === d.info ? null : d.info; paintCard(); if (point) inside.lookAt(POINTS[point].at); }
    else if (d.room === 'close') { point = null; paintCard(); } else if (d.room === 'leave') go('home'); else if (d.room === 'retry') ui.enter(failed);
    else if (d.room === 'fold') { folded = !folded; paintCard(); card.querySelector('.fold').focus(); }
    else if (d.room === 'plan') { planOpen = !planOpen; paintMap(); if (planOpen && !point) { folded = true; paintCard(); } map.querySelector('[data-room=plan]').focus(); }
    else if (d.room === 'prev' || d.room === 'next') { moved = true; const R = route(), i = R.indexOf(inside.stop) + (d.room === 'next' ? 1 : -1); if (i >= R.length) go('home'); else if (i >= 0) move(R[i]); }
  });
  // On a phone the card covers much of the view, so it folds away when the person starts looking around
  root.parentNode.addEventListener('pointermove', e => { if (small.matches && inside.active && !folded && !point && !failed && e.target.tagName === 'CANVAS' && e.buttons) { moved = folded = true; paintCard(); } });
  return ui;
}
export const firstStop = ROUTE[0], isStop = id => id in STOPS, stopFor = part => Object.keys(STOPS).find(s => STOPS[s].part === part) || { lungs: 'airsacs', arteries: 'capillary', bronchi: 'fork', veins: 'capillary', nerves: 'brain', cerebellum: 'brain', brainstem: 'brain', palate: 'mouth', tonsils: 'mouth', teeth: 'mouth' }[part];
