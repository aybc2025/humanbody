import { PARTS, GROUPS, SYSTEMS, BORN, TIMELINE, AFTER, COMPARE, SAME, FIGURES, MOMENTS, TOUR, SOURCES } from './data.js';
import { createInsideUi, firstStop, isStop, stopFor } from './inside-ui.js';
import { along } from './baby.js';
import { createSearch, searchParts } from './search.js';

const $ = id => document.getElementById(id), body = document.body, html = document.documentElement;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window */ } } };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, small = matchMedia('(max-width: 900px)');
let lang = html.lang === 'he' ? 1 : 0;
const t = v => (Array.isArray(v) ? v[lang] : v), num = (n, d = 0) => new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n);

const T = {
  brand: ['The human body', 'גוף האדם'], other: ['עברית', 'English'], otherLabel: ['החלפה לעברית', 'Switch to English'],
  heroText: ['A woman and a man, inside and out. Drag to turn them, scroll to move closer, and click any part to find out what it does.', 'אישה וגבר, מבפנים ומבחוץ. גררו כדי לסובב, גללו כדי להתקרב, ולחצו על כל חלק כדי לגלות מה הוא עושה.'],
  heroTouch: ['A woman and a man, inside and out. Drag to turn them, pinch to move closer, and tap any part to find out what it does.', 'אישה וגבר, מבפנים ומבחוץ. גררו כדי לסובב, צבטו כדי להתקרב, והקישו על כל חלק כדי לגלות מה הוא עושה.'],
  tour: ['Take the tour', 'לסיור מודרך'], allParts: ['See all parts', 'לכל החלקים'], goInside: ['Go inside', 'כניסה פנימה'], seeInside: ['Look inside', 'מבט מבפנים'],
  parts: ['Parts', 'חלקים'], systems: ['Systems', 'מערכות'], growth: ['Growth', 'גדילה'], compare: ['Compare', 'השוואה'], alive: ['Heartbeat', 'דופק'], data: ['Data', 'נתונים'], inside: ['Inside', 'בפנים'],
  partsT: ['Every part', 'כל החלקים'], systemsT: ['How it works', 'איך זה עובד'], growthT: ['How a body is built', 'איך נבנה גוף'], compareT: ['Woman and man', 'אישה וגבר'], aliveT: ['A working body', 'גוף בפעולה'], dataT: ['The body in numbers', 'הגוף במספרים'], searchT: ['Search results', 'תוצאות החיפוש'],
  close: ['Close', 'סגירה'], bigger: ['Change panel height', 'שינוי גובה החלונית'], prev: ['Previous part', 'החלק הקודם'], next: ['Next part', 'החלק הבא'],
  explode: ['Pull apart', 'פירוק'], labels: ['Labels', 'תוויות'], reset: ['Reset view', 'איפוס תצוגה'], hide: ['Hide controls', 'הסתרת הפקדים'], show: ['Show controls', 'הצגת הפקדים'], view: ['View options', 'אפשרויות תצוגה'],
  f: ['Woman', 'אישה'], m: ['Man', 'גבר'], both: ['Both', 'שניהם'], whoLabel: ['Which body', 'איזה גוף'], layerLabel: ['Layer', 'שכבה'], skin: ['Skin', 'עור'], muscle: ['Muscles', 'שרירים'], vessel: ['Vessels and nerves', 'כלי דם ועצבים'], organ: ['Organs', 'איברים'], bone: ['Bones', 'עצמות'],
  alone: ['Show alone', 'הצגה לבד'], back: ['Show the rest', 'הצגת השאר'], frame: ['Bring into view', 'מיקוד'], partOf: ['Part of', 'חלק מ'],
  only: { f: ['Only in the female body', 'רק בגוף של אישה'], m: ['Only in the male body', 'רק בגוף של גבר'] }, onlyF: ['Only in a woman', 'רק אצל אישה'], onlyM: ['Only in a man', 'רק אצל גבר'],
  search: ['Search parts', 'חיפוש חלקים'], none: ['No part matches that name.', 'לא נמצא חלק בשם הזה.'], find: ['Search', 'חיפוש'], sysLead: ['Choose a system to see only the parts that do the work.', 'בחרו מערכת כדי לראות רק את החלקים שמפעילים אותה.'],
  play: ['Play', 'הפעלה'], pause: ['Pause', 'עצירה'], weekLabel: ['Weeks since fertilisation', 'שבועות מההפריה'], week: ['Week', 'שבוע'], growLead: ['From one cell to a baby. Nearly every organ begins to form in the first eight weeks, and you can watch each one appear.', 'מתא אחד עד תינוק. כמעט כל האיברים מתחילים להיווצר בשמונת השבועות הראשונים, ואפשר לראות כל אחד מהם מופיע.'],
  speed: ['Speed', 'מהירות'], slow: ['Slow', 'איטי'], normal: ['Default', 'רגיל'], fast: ['Fast', 'מהיר'], lookLabel: ['What to show', 'מה להציג'], within: ['See inside', 'מבט פנימה'], outside: ['Outside', 'מבחוץ'], day: ['Day', 'יום'], start: ['Start', 'ההתחלה'], long: ['long', 'אורך'], heavy: ['weight', 'משקל'], about: ['about as long as', 'בערך באורך של'], babyLoad: ['Loading the baby', 'טוען את העובר'], babyFail: ['The baby model did not load. Check your connection and try again.', 'דגם העובר לא נטען. בדקו את החיבור ונסו שוב.'],
  growNote: ['This is a simplified model made for this app, not a scan. The organs are adult ones reshaped to fit, and a few small ones are left out. It is not drawn to scale: the first weeks are enlarged many times. Length is from the top of the head to the bottom, and sizes are averages. Weeks are counted from fertilisation. Doctors usually count from the last period, which adds two weeks.', 'זה דגם מפושט שנבנה לאפליקציה, לא סריקה. האיברים הם של מבוגר והותאמו לגוף הקטן, וכמה איברים קטנים לא מוצגים. הציור לא בקנה מידה: השבועות הראשונים מוגדלים פי כמה וכמה. האורך נמדד מקצה הראש עד הישבן, והמידות הן ממוצעים. השבועות נספרים מההפריה. רופאים סופרים בדרך כלל מהווסת האחרונה, וזה מוסיף שבועיים.'], after: ['After birth', 'אחרי הלידה'],
  cmpLead: ['The two bodies are far more alike than different. These are averages, and people of the same sex differ from each other a lot.', 'שני הגופים דומים הרבה יותר משהם שונים. אלה ממוצעים, ובין אנשים מאותו מין יש הבדלים גדולים.'], cmpAvg: ['Average adult', 'מבוגר ממוצע'], cmpSame: ['What is the same', 'מה זהה'], cmpBones: ['A clue in the bones', 'רמז בעצמות'], cmpBonesT: ['The pelvis is the easiest way to tell a female skeleton from a male one. Compare them here.', 'האגן הוא הדרך הקלה ביותר להבדיל בין שלד של אישה לשלד של גבר. השוו ביניהם כאן.'], cmpShow: ['Compare the hips', 'השוואת האגן'],
  cmpModels: ['The two models come from scans of two real people, so their height and build are theirs alone, not an average.', 'שני הדגמים מבוססים על סריקות של שני אנשים אמיתיים, ולכן הגובה והמבנה הם שלהם בלבד ולא ממוצע.'],
  bpm: ['Heartbeats a minute', 'פעימות לב בדקה'], brm: ['Breaths a minute', 'נשימות בדקה'], out: ['Blood pumped', 'הזרמת דם'], lpm: ['litres a minute', 'ליטר בדקה'], doing: ['What is the body doing?', 'מה הגוף עושה?'], pulse: ['Try your own pulse', 'נסו את הדופק שלכם'], pulseT: ['Find your pulse on your wrist or neck. Tap the button with every beat, and the heart here will match yours.', 'מצאו את הדופק בפרק היד או בצוואר. הקישו על הכפתור בכל פעימה, והלב כאן יפעם בקצב שלכם.'],
  tap: ['Tap with each beat', 'הקישו בכל פעימה'], tapMore: ['Keep going', 'עוד קצת'], yours: ['Your pulse is about', 'הדופק שלכם הוא בערך'], yoursNote: ['Most adults at rest are between 60 and 100. Children are faster, and trained athletes are often slower. This is a rough count, not a medical measurement.', 'אצל רוב המבוגרים במנוחה הדופק הוא בין 60 ל־100. אצל ילדים הוא מהיר יותר, ואצל ספורטאים הוא לרוב איטי יותר. זו ספירה גסה ולא מדידה רפואית.'],
  since: ['Since you opened this page, a resting body has…', 'מאז שפתחתם את הדף, גוף במנוחה…'], sBeats: ['heartbeats', 'פעימות לב'], sBreaths: ['breaths', 'נשימות'], sBlood: ['litres of blood pumped', 'ליטרים של דם שהלב הזרים'], sCells: ['new red blood cells', 'תאי דם אדומים חדשים'],
  detail: ['Picture detail', 'רמת הפירוט'], hd: ['Full', 'מלאה'], lite: ['Light', 'קלה'], detailNote: ['Changing this reloads the models.', 'שינוי יטען את הדגמים מחדש.'], sources: ['Sources and credits', 'מקורות וקרדיטים'],
  credits: ['Skin and organs: 3D Reference Organs from the HuBMAP Human Reference Atlas, version 1.10, made from the Visible Human scans, CC BY 4.0. Bones, muscles, vessels, nerves and a few small organs: Z-Anatomy, based on BodyParts3D, CC BY-SA 4.0. They come from one male atlas and were reshaped to fit each body, so they are close but not exact, above all in the woman. The combined models are shared under CC BY-SA 4.0. The places inside were made for this app and are simplified. Colours are chosen to tell parts apart.', 'העור והאיברים: 3D Reference Organs של HuBMAP Human Reference Atlas, גרסה 1.10, לפי סריקות Visible Human, ברישיון CC BY 4.0. העצמות, השרירים, כלי הדם, העצבים וכמה איברים קטנים: Z-Anatomy, על בסיס BodyParts3D, ברישיון CC BY-SA 4.0. הם באים מאטלס אחד של גבר והותאמו לכל אחד מהגופים, ולכן הם קרובים אבל לא מדויקים לגמרי, בעיקר אצל האישה. הדגמים המשולבים מופצים ברישיון CC BY-SA 4.0. המקומות בפנים נוצרו עבור האפליקציה והם מפושטים. הצבעים נבחרו כדי להבדיל בין חלקים.'],
  notMedical: ['For learning only. It is not medical advice.', 'ללימוד בלבד. זה לא ייעוץ רפואי.'],
  end: ['End tour', 'סיום'], nextS: ['Next', 'הבא'], prevS: ['Back', 'הקודם'], finish: ['Start exploring', 'להתחיל לחקור'],
  noGl: ['This page needs 3D graphics (WebGL 2), and this browser has it turned off or does not support it. Try another browser, or turn on hardware acceleration in the browser settings.', 'הדף הזה דורש גרפיקה תלת־ממדית (WebGL 2), והיא כבויה או לא נתמכת בדפדפן הזה. נסו דפדפן אחר, או הפעילו האצת חומרה בהגדרות הדפדפן.'],
  failed: ['The models did not finish loading. Check your connection and try again.', 'טעינת הדגמים לא הושלמה. בדקו את החיבור ונסו שוב.'], retry: ['Try again', 'ניסיון נוסף'], loading: ['Loading the 3D models', 'טוען את הדגמים התלת־ממדיים'], mb: ['MB', 'מ״ב'], of: ['of', 'מתוך'],
};
const SIZES = { 'models/body-f-hd.bin': 6980440, 'models/body-f-lite.bin': 2924177, 'models/body-m-hd.bin': 6896226, 'models/body-m-lite.bin': 2885671 };

const ico = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  parts: ico('<circle cx="12" cy="4.500" r="2.500"/><path d="M12 7v7M5 10l7-1 7 1M8 21l4-7 4 7"/>'), systems: ico('<path d="M12 3v7.500M12 10.500l-3 2.200M12 10.500l3 2.200M9 7.500C5.500 8.500 3 13.500 3 18c0 2.200 1.500 3 3.300 2.500L8 20c.9-.3 1.300-.9 1.300-1.900V8.200c0-.5-.1-.8-.3-.7zM15 7.500c3.500 1 6 6 6 10.500 0 2.200-1.500 3-3.300 2.500L16 20c-.9-.3-1.300-.9-1.300-1.900V8.200c0-.5.1-.8.3-.7z"/>'), growth: ico('<circle cx="12" cy="13" r="7.500"/><path d="M4.600 11.600a1.900 1.900 0 0 0 0 3.300M19.400 11.600a1.900 1.900 0 0 1 0 3.300M9.400 12.500v.1M14.600 12.500v.1M9.700 16c1.400 1.200 3.200 1.200 4.600 0M12 5.500c-1.600-.8-1.400-3.200.4-3.200 1.200 0 1.600 1.300.7 1.900"/>'),
  compare: ico('<circle cx="7.500" cy="5" r="2"/><path d="M7.500 8 4.500 15h6zM6.500 15v6M8.500 15v6"/><circle cx="16.500" cy="5" r="2"/><path d="M14 8.500h5v6h-5zM15.300 14.500V21M17.700 14.500V21"/>'), alive: ico('<path d="M2 12h5l2-5 4 11 3-8 1.500 2H22"/>'), data: ico('<path d="M4 20V11M10 20V4M16 20v-7M22 20H2"/>'), inside: ico('<path d="M3 12c3-5 6-7 9-7s6 2 9 7c-3 5-6 7-9 7s-6-2-9-7z"/><circle cx="12" cy="12" r="3"/>'),
  close: ico('<path d="m6 6 12 12M18 6 6 18"/>'), left: `<span class="flip">${ico('<path d="m15 5-7 7 7 7"/>')}</span>`, right: `<span class="flip">${ico('<path d="m9 5 7 7-7 7"/>')}</span>`, up: ico('<path d="m5 15 7-7 7 7"/>'), map: ico('<circle cx="12" cy="4.500" r="2.500"/><path d="M8 9h8v6h-1.500V22h-5v-7H8z"/>'), search: ico('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>'),
  view: ico('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'), play: ico('<path d="M8 5v14l11-7z" fill="currentColor"/>'), pause: ico('<path d="M8 5v14M16 5v14"/>'),
};
const SECTIONS = ['parts', 'systems', 'growth', 'compare', 'alive', 'data'], ORDER = GROUPS.flatMap(g => g.ids), LAYERS = ['skin', 'muscle', 'vessel', 'organ', 'bone'];
let S = null, view = { sec: null, part: null, sys: null }, week = 0, playing = false, labelsOn = !small.matches, exploded = 0, who = 'both', tour = -1, tall = false, lastSec = 'parts', idle = true, inside = null, rooms = null, indoors = false, moment = 'rest', ownBpm = null, taps = [];
const opened = Date.now(), lite = (store.get('body-detail') || (small.matches || navigator.deviceMemory && navigator.deviceMemory < 6 ? 'lite' : 'hd')) === 'lite';

// ---------- Search ----------
const finder = createSearch({ t, icons: I, date: w => when(w), onOpen: openFound, onLight: (group, id) => { if (S && view.sec === 'search') { S.group(group?.length ? group[0].mods : null); S.hover(id); } } });
const when = w => (!w ? t(T.start) : w < 1 ? `${t(T.day)} ${Math.round(w * 7)}` : `${t(T.week)} ${w}`);
const goNow = hash => { if (location.hash.slice(1) !== hash) history.pushState(null, '', '#' + hash); route(); };   // at once, so a phone still counts it as part of the tap
function openSearch() { if (body.classList.contains('bare')) CLICK.showUi($('showUi')); if (view.sec !== 'search') goNow('search'); finder.focus(); }
function openFound(it) { if (!it) { go('home'); $('find').focus({ preventScroll: true }); return; } goNow(it.to); if (it.event !== undefined) { playing = false; setWeek(TIMELINE[it.event][0]); $('panel').querySelector(`[data-ev="${it.event}"]`)?.scrollIntoView({ block: 'center' }); } }

// ---------- Text that never moves ----------
const seg = (label, name, opts, cur) => `<div class="ctl light" role="group" aria-label="${t(label)}">${opts.map(k => `<button type="button" data-${name}="${k}" aria-pressed="${cur === k}">${t(T[k])}</button>`).join('')}</div>`;
function chrome() {
  html.lang = lang ? 'he' : 'en'; html.dir = lang ? 'rtl' : 'ltr'; document.title = t(T.brand);
  $('brand').textContent = t(T.brand); $('lang').textContent = t(T.other); $('lang').lang = lang ? 'en' : 'he'; $('lang').setAttribute('aria-label', t(T.otherLabel));
  $('find').innerHTML = `${I.search}<span>${t(T.find)}</span><kbd aria-hidden="true">/</kbd>`; $('find').setAttribute('aria-label', finder.label());
  $('nav').innerHTML = [...SECTIONS, 'inside'].map(s => `<a href="#${s}" data-s="${s}">${I[s]}<span>${t(T[s])}</span></a>`).join('');
  $('heroTitle').textContent = t(T.brand); $('heroText').textContent = t(matchMedia('(pointer: coarse)').matches ? T.heroTouch : T.heroText); $('startTour').textContent = t(T.tour); $('openParts').textContent = t(T.allParts); $('goInside').textContent = t(T.goInside); $('showUi').textContent = t(T.show); $('view').setAttribute('aria-label', t(T.brand));
  const open = $('controls').classList.contains('show');
  $('controls').innerHTML = `<button id="viewToggle" type="button" aria-label="${t(T.view)}" aria-expanded="${open}">${I.view}</button>${seg(T.whoLabel, 'who', ['f', 'm', 'both'], who)}${seg(T.layerLabel, 'layer', LAYERS, S?.layer())}
    <label class="ctl">${t(T.explode)}<input id="explode" type="range" min="0" max="1" step="0.01" value="${exploded}" style="--p:${exploded * 100}%"></label>
    <button class="ctl" id="labelsBtn" type="button" aria-pressed="${labelsOn}">${t(T.labels)}</button><button class="ctl" id="reset" type="button">${t(T.reset)}</button><button class="ctl" id="hide" type="button">${t(T.hide)}</button>`;
  for (const [, l] of labels) { l.b.textContent = t(PARTS[l.id].n); l.w = 0; } markNav();
}
const markNav = () => document.querySelectorAll('#nav a').forEach(a => a.setAttribute('aria-current', String(a.dataset.s === (indoors ? 'inside' : view.part ? lastSec : view.sec))));
const markControls = () => { const free = !view.part && !view.sys && view.sec !== 'growth' && view.sec !== 'alive' && view.sec !== 'search', L = S?.layer(); document.querySelectorAll('[data-layer]').forEach(b => b.setAttribute('aria-pressed', String(free && b.dataset.layer === L))); document.querySelectorAll('[data-who]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.who === who))); };

// ---------- Panel ----------
const row = (k, v) => `<dt>${t(k)}</dt><dd><bdi>${v}</bdi></dd>`, chip = id => `<button type="button" data-go="${id}">${t(PARTS[id].n)}</button>`;
const item = id => `<button class="item" type="button" data-go="${id}" aria-current="${view.part === id}"><b>${t(PARTS[id].n)}</b><span>${t(PARTS[id].role)}</span></button>`;
const pickOne = (label, name, opts, cur) => `<div class="pick" role="group" aria-label="${t(label)}">${opts.map(k => `<button type="button" data-${name}="${k}" aria-pressed="${cur === k}">${t(T[k])}</button>`).join('')}</div>`;
const PANELS = {
  search: () => finder.body(),
  part() {
    const p = PARTS[view.part], sys = SYSTEMS.filter(s => s.ids.includes(view.part)), stop = stopFor(view.part);
    return `<h2>${t(p.n)}</h2><p class="role">${t(p.role)}</p>${p.sex ? `<p class="tag">${t(T.only[p.sex])}</p>` : ''}<p class="lead">${t(p.lead)}</p>
      <div class="row acts"><button class="plain" type="button" id="alone" aria-pressed="${S.state.isolate}">${t(S.state.isolate ? T.back : T.alone)}</button><button class="plain" type="button" id="frame">${t(T.frame)}</button>${stop ? `<button class="primary" type="button" data-go="inside-${stop}">${t(T.seeInside)}</button>` : ''}</div>
      <p>${t(p.x)}</p>${p.f.length ? `<dl class="spec">${p.f.map(f => row([f[0], f[1]], t(f[2]))).join('')}</dl>` : ''}
      ${sys.length ? `<h3>${t(T.partOf)}${lang ? '…' : ''}</h3><div class="chips">${sys.map(s => `<button type="button" data-go="system-${s.id}">${t(s.n)}</button>`).join('')}</div>` : ''}`;
  },
  parts: () => `<h2>${t(T.partsT)}</h2><input id="q" type="search" placeholder="${t(T.search)}" aria-label="${t(T.search)}" autocomplete="off"><div id="list">${partList('')}</div>`,
  systems: () => `<h2>${t(T.systemsT)}</h2><p class="lead">${t(T.sysLead)}</p>${SYSTEMS.map(s => { const o = view.sys === s.id; return `<div class="sys" style="--c:${s.c}"><button type="button" data-sys="${s.id}" aria-expanded="${o}"><i></i>${t(s.n)}<span class="val"><bdi>${t(s.fig)}</bdi></span></button>${o ? `<div class="sysx"><p>${t(s.t)}</p><div class="chips">${s.ids.map(chip).join('')}</div></div>` : ''}</div>`; }).join('')}`,
  growth: () => `<h2>${t(T.growthT)}</h2><p class="lead">${t(T.growLead)}</p><div class="when"><div class="now"><div class="year"><small id="weekUnit"></small> <span id="weekNum"></span></div><p id="size"></p></div><div class="row"><button class="icon" id="play" type="button"></button><input id="weekR" type="range" min="0" max="38" step="0.1" aria-label="${t(T.weekLabel)}"></div>
      <div class="opts">${pickOne(T.speed, 'speed', ['slow', 'normal', 'fast'], speed)}${pickOne(T.lookLabel, 'look', ['within', 'outside'], look)}</div></div>
      <ol class="events">${TIMELINE.map(([w, , x], i) => `<li><button type="button" data-ev="${i}"><time>${when(w)}</time><span>${t(x)}</span></button></li>`).join('')}</ol><p class="note" style="margin-top:14px">${t(T.growNote)}</p>
      <h3>${t(T.after)}</h3><ul class="crew">${AFTER.map(([a, x]) => `<li class="life"><b>${t(a)}</b><span>${t(x)}</span></li>`).join('')}</ul>`,
  compare() {
    const only = s => ORDER.filter(i => PARTS[i].sex === s);
    return `<h2>${t(T.compareT)}</h2><p class="lead">${t(T.cmpLead)}</p>
      <h3>${t(T.onlyF)}</h3><div class="chips">${only('f').map(chip).join('')}</div><h3>${t(T.onlyM)}</h3><div class="chips">${only('m').map(chip).join('')}</div>
      <h3>${t(T.cmpBones)}</h3><p>${t(T.cmpBonesT)}</p><div class="row acts"><button class="plain" type="button" id="hips">${t(T.cmpShow)}</button></div>
      <h3>${t(T.cmpAvg)}</h3><div class="pairs">${COMPARE.map(([n, f, m, u, d]) => { const top = Math.max(f, m); return `<div><b>${t(n)}</b><p><span>${t(T.f)}</span><i style="--w:${f / top * 100}%"></i><em><bdi>${num(f, d)}${u[0] === '%' ? '%' : ''}</bdi>${u[0] === '%' ? '' : ' ' + t(u)}</em></p><p class="m"><span>${t(T.m)}</span><i style="--w:${m / top * 100}%"></i><em><bdi>${num(m, d)}${u[0] === '%' ? '%' : ''}</bdi>${u[0] === '%' ? '' : ' ' + t(u)}</em></p></div>`; }).join('')}</div>
      <h3>${t(T.cmpSame)}</h3><ul class="same">${SAME.map(x => `<li>${t(x)}</li>`).join('')}</ul><p class="note" style="margin-top:20px">${t(T.cmpModels)}</p>`;
  },
  alive() {
    const m = MOMENTS.find(x => x.id === moment);
    return `<h2>${t(T.aliveT)}</h2><canvas id="ecg" width="720" height="180" aria-hidden="true"></canvas><div class="live"><div><b id="lBpm">${ownBpm || m.bpm}</b><span>${t(T.bpm)}</span></div><div><b>${m.br}</b><span>${t(T.brm)}</span></div><div><b><bdi>${num(m.out, 1)}</bdi></b><span>${t(T.out)}, ${t(T.lpm)}</span></div></div>
      <h3>${t(T.doing)}</h3><div class="seg">${MOMENTS.map(x => `<button class="plain" type="button" data-moment="${x.id}" aria-pressed="${!ownBpm && x.id === moment}">${t(x.n)}</button>`).join('')}</div><p style="margin-top:14px">${t(m.x)}</p>
      <h3>${t(T.pulse)}</h3><p>${t(T.pulseT)}</p><div class="row acts"><button class="primary" type="button" id="tap">${t(T.tap)}</button></div><p id="tapOut" aria-live="polite">${ownBpm ? `<b>${t(T.yours)} <bdi>${ownBpm}</bdi>.</b> <span class="note">${t(T.yoursNote)}</span>` : ''}</p>
      <h3>${t(T.since)}</h3><div class="figs">${[['cBeats', T.sBeats], ['cBreaths', T.sBreaths], ['cBlood', T.sBlood], ['cCells', T.sCells]].map(([id, n]) => `<div><div class="n" id="${id}"></div><p>${t(n)}</p></div>`).join('')}</div><p class="note" style="margin-top:20px">${t(T.notMedical)}</p>`;
  },
  data: () => `<h2>${t(T.dataT)}</h2><div class="figs">${FIGURES.map(f => `<div><div class="n"><bdi>${t([f[0], f[1]])[0]}</bdi>${t([f[0], f[1]])[1] ? `<small>${t([f[0], f[1]])[1]}</small>` : ''}</div><p>${t(f[2])}</p></div>`).join('')}</div>
      <h3>${t(T.detail)}</h3><div class="seg"><button class="plain" type="button" data-q="hd" aria-pressed="${!lite}">${t(T.hd)}</button><button class="plain" type="button" data-q="lite" aria-pressed="${lite}">${t(T.lite)}</button></div><p class="note" style="margin-top:8px">${t(T.detailNote)}</p>
      <h3>${t(T.sources)}</h3><ul class="src">${SOURCES.map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${n}</a></li>`).join('')}</ul><p class="note" style="margin-top:14px">${t(T.credits)}</p><p class="note" style="margin-top:14px">${t(T.notMedical)}</p>`,
};
function partList(q) { const hits = q.trim() ? new Set(searchParts(q)) : null; let out = ''; for (const g of GROUPS) { const ids = g.ids.filter(id => !hits || hits.has(id)); if (ids.length) out += `<h3 class="group">${t(g.n)}</h3>${ids.map(item).join('')}`; } return out || `<p style="margin-top:20px">${t(T.none)}</p>`; }
function render(keepScroll) {
  const p = $('panel'), key = view.part ? 'part' : view.sec, open = !!key && tour < 0, old = p.querySelector('.p-body')?.scrollTop || 0;
  if (open) {
    if (!body.classList.contains('open')) closeMenu(); const crumb = view.part ? `<button class="crumb" type="button" id="backTo">${I.left}${t(T[lastSec + 'T'])}</button><button class="icon" type="button" id="prev" aria-label="${t(T.prev)}">${I.left}</button><button class="icon" type="button" id="next" aria-label="${t(T.next)}">${I.right}</button>` : key === 'search' ? finder.head() : '<span class="crumb"></span>';
    p.innerHTML = `<div class="p-head">${crumb}<button class="icon" type="button" id="grow" aria-label="${t(T.bigger)}">${I.up}</button><button class="icon" type="button" id="close" aria-label="${t(T.close)}">${I.close}</button></div><div class="p-body">${PANELS[key]()}</div>`;
    if (key === 'search') finder.mount(p); if (keepScroll) p.querySelector('.p-body').scrollTop = old; if (p.hidden) { p.hidden = false; p.classList.add('closed'); p.offsetWidth; }
  }
  p.classList.toggle('closed', !open); p.classList.toggle('tall', tall); p.classList.toggle('finding', key === 'search'); body.classList.toggle('open', open); body.classList.toggle('growing', view.sec === 'growth'); if (key === 'growth' && open) paintWeek(); markNav(); markControls(); layout();
}
// On the opening screen the bodies stand beside the text, or above it when the window is tall and narrow
const openingOffset = () => (small.matches && innerHeight > innerWidth ? [0, innerHeight * .15] : [(lang ? 1 : -1) * innerWidth * (small.matches ? .24 : .19), small.matches ? 0 : 24]);
function layout() {
  if (!S) return; const open = body.classList.contains('open'); if (idle && !open && tour < 0) { S.setOffset(...openingOffset()); return; }
  if (small.matches) S.setOffset(0, tour >= 0 ? 80 : open ? Math.min(innerHeight * .235 + 6, 220) : 0);
  else S.setOffset(open ? (lang ? -1 : 1) * $('panel').offsetWidth / 2 : 0, tour >= 0 ? 80 : 24);
}

// ---------- Moving between places ----------
const go = hash => { if (location.hash.slice(1) === hash) route(); else location.hash = hash; };
let pickedSex = null;
function route() {
  if (!S) return; const h = location.hash.slice(1), prev = view; if (tour >= 0) endTour(false);
  const [room, point] = h.slice(7).split('--');
  if (h === 'inside' || h.startsWith('inside-') && isStop(room)) { goIndoors(room || firstStop, point); return; } if (indoors) goOutdoors();
  if (h === 'tour') { startTour(); return; } const sex = pickedSex; pickedSex = null;
  if (PARTS[h]) {
    if (prev.sec) lastSec = prev.sec; else if (!prev.part) lastSec = 'parts'; const need = PARTS[h].sex;
    view = { sec: null, part: h, sys: null, from: prev.sec || prev.from }; leaveIdle(); stopGrowth(); alive(false); S.state.flow = ['arteries', 'veins', 'aorta', 'nerves', 'cava', 'pulmonary'].includes(h) ? 1 : 0; if (need && who !== 'both' && who !== need) setWho(need); S.group(null); S.hover(null); S.select(h, false); render(); S.focus([h], null, 1.35, undefined, who === 'both' ? need || sex : null);
  } else if (SECTIONS.includes(h) || h === 'search' || h.startsWith('system-')) {
    const sec = h.startsWith('system-') ? 'systems' : h, sys = sec === 'systems' ? SYSTEMS.find(s => 'system-' + s.id === h) : null, same = prev.sec === sec;
    view = { sec, part: null, sys: sys?.id || null }; lastSec = sec === 'search' ? 'parts' : sec; leaveIdle(); S.select(null); S.hover(null); S.state.flow = sys?.flow || 0; alive(sec === 'alive'); if (sec === 'growth') { S.group(null); if (!same) startGrowth(prev.part && prev.from === 'growth'); } else stopGrowth();
    S.group(sys ? sys.ids : sec === 'alive' ? ['heart', 'aorta', 'cava', 'pulmonary', 'arteries', 'veins', 'lungs', 'diaphragm'] : null); render(same); if (sec === 'search') finder.light();
    if (sys) S.focus(sys.ids, [.26, .06, 1], 1.12); else if (sec === 'alive') { S.focus(['lungs', 'heart', 'diaphragm'], [.3, .1, 1], 1.5, undefined, who === 'both' ? 'f' : null); } else S.home(prev.sec || prev.part ? undefined : 1100);
  } else { view = { sec: null, part: null, sys: null }; stopGrowth(); if (prev.sec === 'growth') S.home(); alive(false); S.state.flow = 0; S.select(null); S.group(null); S.hover(null); render(); }
}
function setWho(w) { who = w; S.setWho(w); markControls(); }
function setLayer(L) { leaveIdle(); S.setLayer(L); if (view.part || view.sys || ['growth', 'alive', 'search'].includes(view.sec)) go('home'); markControls(); }
function leaveIdle() { if (idle) { idle = false; $('hero').classList.add('off'); layout(); } }
function setExplode(v) { exploded = v; S.spread(v); const e = $('explode'); if (e) { e.value = v; e.style.setProperty('--p', v * 100 + '%'); } }
function closeMenu() { $('controls').classList.remove('show'); $('viewToggle').setAttribute('aria-expanded', 'false'); }   // the controls menu on phones
function openingLayers() { S.setLayer('muscle', 'm'); S.setLayer('organ', 'f'); }
// Everything goes back to how the page opened, except the language and the labels switch
function resetAll() {
  if (view.part || view.sec) goNow('home');   // at once, so the camera frames the bodies with the panel already closed
  setExplode(0); setWho('both'); openingLayers(); idle = true; $('hero').classList.remove('off'); closeMenu(); markControls(); layout(); S.home();
}

// ---------- Inside the body ----------
async function goIndoors(id, point) {
  if (!indoors) { indoors = true; leaveIdle(); stopGrowth(); alive(false); view = { sec: null, part: null, sys: null }; S.select(null); S.group(null); S.hover(null); body.classList.remove('bare'); $('showUi').hidden = true; body.classList.add('indoors'); S.controls.enabled = false; render(); }
  if (!inside) { const { createInside } = await import('./inside.js'); if (!indoors || inside) return; inside = createInside(S, $('view'), { reduced, onMove: id => rooms.moved(id) }); rooms = createInsideUi({ root: $('inside'), inside, t, parts: PARTS, icons: I, small, who: () => who, go }); small.addEventListener('change', () => { if (indoors) rooms.paint(); }); }
  rooms.enter(id, point);
}
function goOutdoors() { indoors = false; rooms?.leave(); body.classList.remove('indoors'); S.controls.enabled = true; S.resize(); markNav(); }

// ---------- Growth ----------
// Weeks a second: up to week 11, when most of the building happens, and after it
const SPEEDS = { slow: [.16, .5], normal: [.35, 1], fast: [1, 2.8] };
let shown = -2, follow = true, look = 'within', speed = SPEEDS[store.get('body-speed')] ? store.get('body-speed') : 'normal', babyBad = false;
// Average length from head to bottom in mm, and weight in grams
const LENGTH = [[0, .1], [1, .15], [2, .3], [3, 2], [4, 4], [5, 8], [6, 13], [7, 18], [8, 30], [9, 50], [10, 61], [12, 87], [14, 120], [16, 140], [18, 160], [20, 190], [24, 230], [28, 270], [32, 300], [36, 340], [38, 360]];
const WEIGHT = [[9, 8], [10, 14], [12, 45], [14, 110], [16, 200], [18, 320], [20, 460], [22, 630], [24, 820], [26, 1000], [28, 1300], [30, 1700], [32, 2100], [36, 2900], [38, 3400]];
const LIKE = [[0, ['a speck of dust', 'גרגר אבק']], [.25, ['a grain of sand', 'גרגר חול']], [.9, ['a poppy seed', 'גרגר פרג']], [3.5, ['a lentil', 'עדשה']], [8, ['a blueberry', 'אוכמנית']], [13, ['a bean', 'שעועית']], [18, ['an olive', 'זית']], [28, ['a strawberry', 'תות']], [48, ['a lime', 'ליים']], [72, ['a lemon', 'לימון']], [105, ['a pear', 'אגס']], [135, ['a mango', 'מנגו']], [180, ['a banana', 'בננה']], [250, ['a loaf of bread', 'כיכר לחם']], [325, ['a watermelon', 'אבטיח']]];
function startGrowth(back) {   // opened fresh it starts from the first cell; coming back from a part it stays where it was
  if (!back) week = 0; playing = !back && !reduced; shown = -2; S.baby.solid(look === 'outside'); S.setWeek(week); if (!S.baby.ready) { babyBad = false; S.loadBaby().then(() => { camKey = ''; paintWeek(); }, () => { babyBad = true; paintWeek(); }); }
}
const pace = () => { const s = SPEEDS[speed]; return week < 3 ? s[0] * .6 : week < 11 ? s[0] : s[1]; };
function runGrowth(dt) { const w = week + dt * pace(); if (w > 2.7 && !S.baby.ready) { setWeek(Math.max(week, 2.7)); return; } setWeek(w); if (week >= 38) { playing = false; paintWeek(); } }
function sizeText() {
  if (week > 2.6 && !S.baby.ready) return babyBad ? `${t(T.babyFail)} <button class="plain" type="button" id="again">${t(T.retry)}</button>` : `${t(T.babyLoad)}…`;
  const mm = along(LENGTH, week), g = week >= 9 ? along(WEIGHT, week) : 0, L = mm < 1 ? `${num(mm, 1)} ${lang ? 'מ״מ' : 'mm'}` : mm < 20 ? `${num(mm)} ${lang ? 'מ״מ' : 'mm'}` : `${num(mm / 10)} ${lang ? 'ס״מ' : 'cm'}`, G = g ? (g < 1000 ? `${num(g < 100 ? g : Math.round(g / 10) * 10)} ${lang ? 'גרם' : 'g'}` : `${num(g / 1000, 1)} ${lang ? 'ק״ג' : 'kg'}`) : '';
  const like = LIKE.filter(l => l[0] <= mm).at(-1)[1]; return `<b>${lang ? `${t(T.long)} <bdi>${L}</bdi>` : `${L} ${t(T.long)}`}${G ? `, <bdi>${G}</bdi>` : ''}</b><span>${t(T.about)} ${t(like)}</span>`;
}
function setWeek(w) { week = Math.min(38, Math.max(0, w)); S.setWeek(week); paintWeek(); }
function paintWeek() {
  const r = $('weekR'); if (!r) return; r.value = week; r.style.setProperty('--p', week / 38 * 100 + '%'); const early = week < 1; $('weekUnit').textContent = t(early ? T.day : T.week); $('weekNum').textContent = Math.floor(early ? week * 7 + .01 : week + .001); const sz = sizeText(); if ($('size')._t !== sz) $('size').innerHTML = $('size')._t = sz; $('play').innerHTML = playing ? I.pause : I.play; $('play').setAttribute('aria-label', t(playing ? T.pause : T.play));
  let cur = -1; TIMELINE.forEach(([w], i) => { if (w <= week + .02) cur = i; }); if (cur === shown && $('panel').querySelector('.events [aria-current=true]')) return; shown = cur; document.querySelectorAll('.events button').forEach((b, i) => { b.setAttribute('aria-current', String(i === cur)); b.classList.toggle('later', i > cur); });
  const c = document.querySelectorAll('.events button')[cur], box = $('panel').querySelector('.p-body'); if (c && follow) box.scrollTo({ top: box.scrollTop + c.getBoundingClientRect().top - box.getBoundingClientRect().top - box.querySelector('.when').offsetHeight - 8, behavior: reduced ? 'auto' : 'smooth' });
}
function stopGrowth() { playing = false; if (S.state.week < 90) { S.setWeek(99); camKey = ''; } }

// ---------- The working body ----------
function alive(on) { const m = MOMENTS.find(x => x.id === (on ? moment : 'rest')); S.state.bpm = on && ownBpm || m.bpm; S.state.breaths = m.br; if (on) S.state.flow = 1; }
function tap() {
  const now = performance.now(); if (taps.length && now - taps.at(-1) > 2600) taps = []; taps.push(now); if (taps.length > 12) taps.shift(); const out = $('tapOut'); if (taps.length < 5) { out.textContent = t(T.tapMore); return; }
  const b = Math.round(60000 * (taps.length - 1) / (now - taps[0])); if (b < 30 || b > 230) return; ownBpm = b; S.state.bpm = b; $('lBpm').textContent = b; out.innerHTML = `<b>${t(T.yours)} <bdi>${b}</bdi>.</b> <span class="note">${t(T.yoursNote)}</span>`; document.querySelectorAll('[data-moment]').forEach(x => x.setAttribute('aria-pressed', 'false'));
}
const beatCurve = p => { const g = (c, w, h) => h * Math.exp(-(((p - c) / w) ** 2)); return g(.02, .028, .16) - g(.105, .012, .14) + g(.13, .014, 1) - g(.158, .013, .28) + g(.36, .045, .26); };
function paintAlive() {
  const c = $('ecg'); if (!c) return; const x = c.getContext('2d'), W = c.width, H = c.height, [ph] = S.phase(), span = S.state.bpm / 60 * 3.2; x.clearRect(0, 0, W, H); x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = '#c4302b'; x.beginPath(); for (let i = 0; i <= W; i += 2) { const p = ph - (1 - i / W) * span, y = H * .72 - beatCurve(((p % 1) + 1) % 1) * H * .56; i ? x.lineTo(i, y) : x.moveTo(i, y); } x.stroke(); x.fillStyle = '#c4302b'; x.beginPath(); x.arc(W - 7, H * .72 - beatCurve(((ph % 1) + 1) % 1) * H * .56, 7, 0, 7); x.fill();
  const s = (Date.now() - opened) / 1000; $('cBeats').textContent = num(s * 70 / 60); $('cBreaths').textContent = num(s * 14 / 60); $('cBlood').textContent = num(s * 5 / 60, 1); $('cCells').textContent = `${num(s * 2)} ${lang ? 'מיליון' : 'million'}`; $('cCells').classList.add('long');
}

// ---------- Tour ----------
function startTour() { tour = 0; leaveIdle(); setExplode(0); stopGrowth(); alive(false); if (who !== 'both') setWho('both'); body.classList.add('touring'); view = { sec: null, part: null, sys: null }; render(); step(); }
function step() {
  const s = TOUR[tour], last = tour === TOUR.length - 1, el = $('tour'); el.hidden = false;
  el.innerHTML = `<h2>${t(s.t)}</h2><p>${t(s.x)}</p><div class="row"><span class="count"><bdi>${tour + 1} / ${TOUR.length}</bdi></span>${last ? '' : `<button class="plain end" type="button" id="tEnd">${t(T.end)}</button>`}${tour ? `<button class="plain" type="button" id="tPrev">${t(T.prevS)}</button>` : ''}<button class="primary" type="button" id="tNext">${t(last ? T.finish : T.nextS)}</button></div>`;
  S.select(null); S.state.flow = s.flow || 0; if (s.layer) { S.group(null); S.setLayer(s.layer); if (!tour) S.setLayer('organ', 'f'); } else S.group(s.ids); layout(); if (s.ids && (s.one || !s.layer && !s.flow)) S.focus(s.ids, [.3, .08, 1], 1.4, 2000, s.one ? 'f' : null); else S.home(2000, tour % 2 ? [-.3, .06, 1] : [.26, .06, 1]);
}
function endTour(nav = true) { tour = -1; $('tour').hidden = true; body.classList.remove('touring'); S.group(null); S.state.flow = 0; if (nav) { go('home'); S.home(); } markControls(); }

// ---------- Labels ----------
const labels = new Map(); let seenAt = 0, camKey = '', ray, tmp;
const TINY = new Set(['nodes', 'tonsils', 'pituitary', 'omentum', 'adrenals', 'ureters', 'palate', 'discs', 'salivary', 'vas', 'vesicles']);
function drawLabels(now) {
  const on = labelsOn && !body.classList.contains('bare') && !S.state.isolate && !(small.matches && idle), W = $('stage').clientWidth, H = $('stage').clientHeight, c = S.camera.position, key = [c.x, c.y, c.z, S.state.explode, S.state.sel, who, S.layer(), S.state.week, S.baby.ready, look, S.state.group?.length].map(n => (typeof n === 'number' ? n.toFixed(2) : n)).join();
  if (on && now - seenAt > 500 && key !== camKey) {
    seenAt = now; camKey = key; const seen = new Set(); let count = 0; const max = small.matches ? 8 : idle ? 12 : view.sec === 'growth' ? 9 : 26;
    for (const q of S.seen()) { if (count >= max || q.id === 'skin' || q.id === view.part || q.n < (TINY.has(q.id) ? 40 : 14)) continue; const k = q.id + q.sex; if (view.part && !view.sec && PARTS[q.id].sex && 0) continue; let l = labels.get(k); if (!l) { const b = document.createElement('button'); b.type = 'button'; b.tabIndex = -1; b.dir = 'auto'; b.dataset.go = q.id; b.dataset.sex = q.sex; b.textContent = t(PARTS[q.id].n); $('labels').append(b); l = { id: q.id, b, w: 0, p: c.clone() }; labels.set(k, l); }
      const ctr = S.centre(q, tmp); ray.set((q.x / W) * 2 - 1, 1 - (q.y / H) * 2, .5).unproject(S.camera).sub(c).normalize(); S.camera.getWorldDirection(l.p); const depth = ctr.sub(c).dot(l.p); l.p.copy(c).addScaledVector(ray, depth / Math.max(.2, ray.dot(l.p))); l.rank = count++; seen.add(k); }
    for (const [k, l] of labels) l.see = seen.has(k);
  }
  const boxes = [], hero = idle ? $('hero').getBoundingClientRect() : null, ctl = $('controls').getBoundingClientRect(), pr = $('panel').getBoundingClientRect(), open = body.classList.contains('open');
  for (const l of [...labels.values()].filter(l => l.see).sort((a, b) => a.rank - b.rank)) {
    let ok = on; tmp.copy(l.p).project(S.camera); const px = (tmp.x * .5 + .5) * W, py = (.5 - tmp.y * .5) * H; if (!l.w) { l.w = l.b.offsetWidth; l.h = l.b.offsetHeight; } const x = px - 14, y = py - 12 - l.h, r = [x - 3, y - 3, x + l.w + 3, y + l.h + 8];
    if (ok) ok = tmp.z < 1 && x > 4 && y > 64 && r[2] < W - 4 && r[3] < H - (small.matches ? 70 : 8); if (ok && open) ok = r[2] < pr.left || r[0] > pr.right || r[3] < pr.top || r[1] > pr.bottom; if (ok && hero) ok = r[2] < hero.left || r[0] > hero.right - 40 || r[3] < hero.top; if (ok && ctl.width) ok = r[2] < ctl.left || r[0] > ctl.right || r[3] < ctl.top || r[1] > ctl.bottom;
    if (ok) ok = !boxes.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]); if (ok) { boxes.push(r); l.b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } l.on = ok; l.b.classList.toggle('on', ok);
  }
  for (const l of labels.values()) if (!l.see || !on) l.b.classList.remove('on');
}

// ---------- Input ----------
const CLICK = {
  brand() { go('home'); if (!idle) S.home(); }, lang() { lang = 1 - lang; store.set('body-lang', lang ? 'he' : 'en'); chrome(); render(true); if (tour >= 0) step(); if (indoors) rooms.paint(); camKey = ''; }, find: openSearch, startTour() { go('tour'); }, goInside() { go('inside'); }, openParts() { go('parts'); },
  viewToggle(b) { const o = $('controls').classList.toggle('show'); b.setAttribute('aria-expanded', String(o)); }, labelsBtn(b) { labelsOn = !labelsOn; b.setAttribute('aria-pressed', String(labelsOn)); camKey = ''; }, reset: resetAll, again() { startGrowth(true); paintWeek(); },
  hide() { leaveIdle(); body.classList.add('bare'); if (view.sec || view.part) go('home'); $('showUi').hidden = false; $('showUi').focus(); }, showUi(b) { body.classList.remove('bare'); b.hidden = true; }, close() { go('home'); }, grow() { tall = !tall; $('panel').classList.toggle('tall', tall); }, backTo() { go(lastSec); },
  prev() { hop(-1); }, next() { hop(1); }, alone() { S.isolate(!S.state.isolate); render(true); }, frame() { S.focus([view.part], null, 1.35, undefined, who === 'both' ? PARTS[view.part].sex : null); }, hips() { setWho('both'); S.setLayer('bone'); markControls(); S.focus(['pelvis', 'sacrum'], [0, .2, 1], 1.35, 1600, 'both'); },
  play() { if (!playing && week >= 38) setWeek(0); playing = !playing; paintWeek(); }, tap, tEnd() { endTour(); }, tPrev() { tour--; step(); }, tNext() { if (tour === TOUR.length - 1) endTour(); else { tour++; step(); } },
};
function hop(d) { const L = ORDER.filter(i => !PARTS[i].sex || who === 'both' || PARTS[i].sex === who), i = L.indexOf(view.part); go(L[(i + d + L.length) % L.length]); }
document.addEventListener('click', e => {
  const b = e.target.closest('button, #brand'); if (!b || !S || b.closest('#marks')) return; const d = b.dataset; if (b.id === 'brand') e.preventDefault();
  if (d.go) { pickedSex = d.sex === 'b' ? null : d.sex || null; go(d.go); } else if (d.sys) go(view.sys === d.sys ? 'systems' : 'system-' + d.sys); else if (d.who) { leaveIdle(); setWho(d.who); if (view.part && PARTS[view.part].sex && d.who !== 'both' && PARTS[view.part].sex !== d.who) go('home'); if (view.part) S.focus([view.part]); else if (view.sys) S.focus(SYSTEMS.find(s => s.id === view.sys).ids, [.26, .06, 1], 1.12); else S.home(1100); camKey = ''; }
  else if (d.layer) setLayer(d.layer); else if (d.ev !== undefined) { playing = follow = false; setWeek(TIMELINE[+d.ev][0]); follow = true; } else if (d.speed || d.look) { if (d.speed) store.set('body-speed', speed = d.speed); else { look = d.look; S.baby.solid(look === 'outside'); camKey = ''; } b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); } else if (d.moment) { moment = d.moment; ownBpm = null; taps = []; alive(true); render(true); } else if (d.q) { store.set('body-detail', d.q); location.reload(); } else CLICK[b.id]?.(b);
});
document.addEventListener('input', e => { const x = e.target; if (x.id === 'explode') { leaveIdle(); setExplode(+x.value); } else if (x.id === 'weekR') { playing = false; setWeek(+x.value); } else if (x.id === 'q') $('list').innerHTML = partList(x.value); });
document.addEventListener('change', e => { if (e.target.id === 'explode' && !view.part) S.home(900); });
document.addEventListener('keydown', e => { if (!S || e.metaKey || e.ctrlKey || e.altKey) return; const typing = /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range'; if (e.key === '/' && !typing) { e.preventDefault(); openSearch(); } else if (e.key === 'Escape') { if (indoors) rooms.escape(); else if (tour >= 0) endTour(); else if (body.classList.contains('bare')) CLICK.showUi($('showUi')); else if (view.sec || view.part) go('home'); } else if (tour >= 0 && !typing && /^Arrow(Left|Right)$/.test(e.key)) { const f = (e.key === 'ArrowRight') !== !!lang; if (f) CLICK.tNext(); else if (tour) CLICK.tPrev(); } else if (indoors && e.target === $('view') && /^Arrow/.test(e.key)) { e.preventDefault(); const k = .16; inside.turn({ ArrowLeft: k, ArrowRight: -k }[e.key] || 0, { ArrowUp: k, ArrowDown: -k }[e.key] || 0); } });
function pointer() {
  const cv = $('view'), tip = $('tip'); let down = null, mv = null, last = 0;
  cv.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY, performance.now()]; tip.classList.remove('on'); });
  cv.addEventListener('pointerup', e => { if (indoors || !down) return; const still = Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 7 && performance.now() - down[2] < 600; down = null; if (!still || tour >= 0) return; const r = cv.getBoundingClientRect(), h = S.pick(e.clientX - r.left, e.clientY - r.top); if (h) { pickedSex = h.sex === 'b' ? null : h.sex; go(h.id); } else if (view.part) go(lastSec === 'parts' ? 'home' : lastSec); });
  cv.addEventListener('pointermove', e => { mv = e.pointerType === 'mouse' && !e.buttons ? [e.clientX, e.clientY] : null; }); cv.addEventListener('pointerleave', () => { mv = null; tip.classList.remove('on'); cv.classList.remove('over'); S.hover(null); });
  return now => { if (!mv || indoors || tour >= 0 || now - last < 70) return; last = now; const [x, y] = mv; mv = null; const h = S.pick(x, y), id = h?.id && h.id !== view.part ? h.id : null; cv.classList.toggle('over', !!h); if (view.sec !== 'search') S.hover(id === 'skin' ? null : id); tip.classList.toggle('on', !!id); if (id) { tip.innerHTML = `<b>${t(PARTS[id].n)}</b><span>${t(PARTS[id].role)}</span>`; const w = tip.offsetWidth, hh = tip.offsetHeight; tip.style.transform = `translate(${Math.min(innerWidth - w - 8, Math.max(8, x + 16))}px,${y + 20 + hh > innerHeight ? y - hh - 12 : y + 20}px)`; } };
}

// ---------- Start ----------
function fail(msg, retry) { $('loadText').innerHTML = `${t(msg)}`; if (retry && !$('retry')) { const b = document.createElement('button'); b.id = 'retry'; b.className = 'primary'; b.type = 'button'; b.textContent = t(T.retry); b.onclick = () => location.reload(); $('load').append(b); } }
(async () => {
  chrome(); const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) return fail(T.noGl);
  try {
    const { createBodies } = await import('./scene.js'); const V3 = (await import('three')).Vector3; ray = new V3(); tmp = new V3();
    S = await createBodies($('view'), { lite, reduced, sizes: SIZES, onProgress(a, b) { $('loadBar').style.transform = `scaleX(${Math.min(1, a / b)})`; $('loadText').textContent = `${t(T.loading)}, ${(Math.min(a, b) / 1e6).toFixed(1)} ${t(T.of)} ${(b / 1e6).toFixed(1)} ${t(T.mb)}`; } });
  } catch (e) { console.error(e); return fail(T.failed, true); }
  window.BODY = S; S.born = S.baby.born = id => BORN[id] ?? 99; openingLayers(); S.onUser = () => { if (idle) leaveIdle(); };
  chrome(); const hover = pointer(); addEventListener('resize', () => { S.resize(); layout(); camKey = ''; if (idle) S.home(1); }); small.addEventListener('change', layout); addEventListener('hashchange', route); body.classList.remove('loading'); layout(); S.home(1); if (location.hash.length > 1) route(); $('load').classList.add('done');
  let last = performance.now(); const loop = now => { requestAnimationFrame(loop); if (window.HOLD) return; const dt = Math.min(.1, (now - last) / 1000); last = now; if (indoors && inside?.stop) { inside.frame(now, dt); rooms.frame(); return; } if (playing) runGrowth(dt); S.frame(now); hover(now); drawLabels(now); if (view.sec === 'alive') paintAlive(); }; requestAnimationFrame(loop);
})();
