// Ablaufklar · reveal on scroll and the "Was läuft nicht ab?" picker

// Reveal once when an element enters the viewport. Never leaves content hidden.
(() => {
  const targets = document.querySelectorAll('[data-reveal]');
  if (!targets.length) return;
  if (!('IntersectionObserver' in window)) { targets.forEach((el) => el.classList.add('is-in')); return; }
  // A shutter is clipped to nothing, so the observer would never see it: watch its parent instead.
  const owners = new Map();
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      (owners.get(entry.target) || [entry.target]).forEach((el) => el.classList.add('is-in'));
      io.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });
  targets.forEach((el) => {
    const watch = el.classList.contains('shutter') ? el.parentElement : el;
    if (watch !== el) owners.set(watch, [...(owners.get(watch) || []), el]);
    io.observe(watch);
  });
  window.addEventListener('load', () => setTimeout(() => {
    targets.forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) el.classList.add('is-in'); });
  }, 2500));
})();

// City from the link: ablaufklar.de/?stadt=Essen shows "Essen" instead of "Nordrhein-Westfalen".
// Only cities listed in the "Einsatzgebiete" section are accepted, so nobody can put their own words on the page.
const STADT = (() => {
  const key = (t) => t.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z]/g, '');
  const links = [...document.querySelectorAll('.region-cities a')];
  const map = new Map(links.map((a) => [key(a.textContent), a]));
  const alias = { muelheim: 'muelheimanderruhr', muelheimruhr: 'muelheimanderruhr', wetter: 'wetterruhr', haltern: 'halternamsee', monheim: 'monheimamrhein', emmerich: 'emmerichamrhein', staugustin: 'sanktaugustin' };
  const wert = new URLSearchParams(location.search).get('stadt');
  if (!wert) return null;
  const k = key(wert);
  const link = map.get(k) || map.get(alias[k]);
  if (!link) return null;
  const stadt = link.textContent;

  document.querySelectorAll('[data-ort]').forEach((el) => { el.textContent = el.dataset.ort.replace('{stadt}', stadt); });
  document.title = `Rohrreinigung in ${stadt} · Ablaufklar · Festpreis, 24 Stunden`;
  link.classList.add('is-here');
  link.setAttribute('aria-current', 'page');
  link.closest('.region')?.classList.add('is-here');
  return stadt;
})();

// Service cards and footer links preselect the matching problem in the picker
document.querySelectorAll('[data-pick]').forEach((a) => a.addEventListener('click', () => {
  document.querySelector(`.diag-pick [data-key="${a.dataset.pick}"]`)?.click();
}));

// The picker: symptom → cause, work, time, self-help
(() => {
  const DATA = {
    waschbecken: {
      name: 'Waschbecken', dauer: 'etwa 30 Minuten',
      ursache: 'Haare, Seifenreste und Zahnpasta sitzen im Siphon direkt unter dem Becken.',
      tun: 'Siphon abnehmen und reinigen, dahinter mit der Handspirale bis zur Fallleitung.',
      selbst: 'Siphon über einem Eimer abschrauben und ausspülen. Bitte keine Chemie: Sie greift Dichtungen an.'
    },
    dusche: {
      name: 'Dusche oder Wanne', dauer: '30 bis 45 Minuten',
      ursache: 'Haare und Kalkseife verfilzen im Ablauf und im ersten Bogen der Leitung.',
      tun: 'Ablauf öffnen, Haare ziehen, dann mit der Spirale bis zur Fallleitung durcharbeiten.',
      selbst: 'Sieb abnehmen und Haare mit einem Haken herausziehen. Kochendes Wasser hilft nicht.'
    },
    wc: {
      name: 'Toilette', dauer: '30 bis 45 Minuten',
      ursache: 'Zu viel Papier auf einmal, Feuchttücher oder Hygieneartikel im Abflussbogen.',
      tun: 'Erst Saugglocke, dann die WC-Spirale durch den Bogen bis in die Fallleitung.',
      selbst: 'Nicht mehrmals spülen, sonst läuft es über. Mit dem Pümpel kräftig und gleichmäßig pumpen.'
    },
    kueche: {
      name: 'Küchenspüle', dauer: '45 bis 60 Minuten',
      ursache: 'Fett aus Pfannen erkaltet in der Leitung und bindet Essensreste und Kaffeesatz.',
      tun: 'Hochdruckspülung der Küchenleitung bis zum Fallrohr, damit das Fett wirklich weg ist.',
      selbst: 'Heißes Wasser löst Fett nur kurz. Bis wir da sind, nichts mehr in die Spüle gießen.'
    },
    keller: {
      name: 'Keller und Bodenablauf', dauer: '60 bis 90 Minuten',
      ursache: 'Schlamm und Ablagerungen im Bodenablauf, oft ein Rückstau aus der Grundleitung.',
      tun: 'Hochdruckspülung von unten, danach eine kurze Kamerakontrolle der Leitung.',
      selbst: 'Im Haus kein Wasser mehr laufen lassen, bis wir da sind. Wertsachen vom Boden nehmen.'
    },
    grund: {
      name: 'Grundleitung', dauer: '1,5 bis 3 Stunden',
      ursache: 'Wurzeln, versetzte Muffen oder jahrelange Ablagerungen in der Leitung unter dem Haus.',
      tun: 'Fräse und Hochdruck, danach Kamerabefahrung mit Video und Protokoll für Sie.',
      selbst: 'Wasser sparen, Toiletten möglichst nicht spülen. Die Kanalabdeckung bitte freilegen.'
    }
  };

  const pick = document.querySelector('.diag-pick');
  const out = document.querySelector('.diag-out');
  if (!pick || !out) return;
  const buttons = [...pick.querySelectorAll('button[data-key]')];
  const f = (name) => out.querySelector(`[data-f="${name}"]`);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const mailHref = (d) => {
    const subject = `Verstopfung: ${d.name}`;
    const body = `Hallo Ablaufklar,\n\nbei uns läuft es nicht ab: ${d.name}.\nAdresse: ${STADT ? `\nOrt: ${STADT}` : ''}\nTelefon: \n`;
    return `mailto:info@ablaufklar.de?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const fill = (d) => {
    f('name').textContent = d.name;
    f('ursache').textContent = d.ursache;
    f('tun').textContent = d.tun;
    f('dauer').textContent = d.dauer;
    f('selbst').textContent = d.selbst;
    f('mail').href = mailHref(d);
  };

  const select = (btn, focus) => {
    buttons.forEach((b) => {
      const on = b === btn;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;
    });
    if (focus) btn.focus();
    const d = DATA[btn.dataset.key];
    if (reduce) { fill(d); return; }
    out.classList.add('is-swapping');
    setTimeout(() => { fill(d); out.classList.remove('is-swapping'); }, 180);
  };

  buttons.forEach((b, i) => {
    b.tabIndex = b.getAttribute('aria-checked') === 'true' ? 0 : -1;
    b.addEventListener('click', () => select(b, false));
    b.addEventListener('keydown', (e) => {
      const next = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      select(buttons[(i + next + buttons.length) % buttons.length], true);
    });
  });
})();

// Header gets a white ground once the page scrolls; on phones a call bar appears after the hero
(() => {
  const bar = document.querySelector('.bar');
  const hero = document.querySelector('.hero');
  const callbar = document.querySelector('.callbar');
  if (!bar || !hero || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver(([e]) => {
    const past = !e.isIntersecting;
    if (callbar) callbar.classList.toggle('is-on', past);
  }, { threshold: 0 });
  io.observe(hero.querySelector('.hero-act') || hero);
  const onScroll = () => bar.classList.toggle('is-stuck', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();

// Hero picture tilts in 3D towards the mouse (desktop only, not with reduced motion)
(() => {
  const hero = document.querySelector('.hero');
  const tilt = document.querySelector('.pic-tilt');
  if (!hero || !tilt || !matchMedia('(hover: hover) and (pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let x = 0, y = 0, tx = 0, ty = 0, frame = 0;
  const step = () => {
    x += (tx - x) * 0.09;
    y += (ty - y) * 0.09;
    tilt.style.setProperty('--ry', `${(x * 10).toFixed(2)}deg`);
    tilt.style.setProperty('--rx', `${(y * -7).toFixed(2)}deg`);
    frame = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(step) : 0;
  };
  const aim = (nx, ny) => { tx = nx; ty = ny; if (!frame) frame = requestAnimationFrame(step); };
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    aim((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1);
  });
  hero.addEventListener('pointerleave', () => aim(0, 0));
})();

// Buttons: the drop spreads from (and drains back to) the point the pointer touched
document.querySelectorAll('.button').forEach((b) => {
  const at = (e) => {
    const r = b.getBoundingClientRect();
    b.style.setProperty('--mx', `${e.clientX - r.left}px`);
    b.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  b.addEventListener('pointerenter', at);
  b.addEventListener('pointerleave', at);
  // Touch has no hover: play it once per tap
  b.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    at(e);
    b.classList.add('is-wet');
    setTimeout(() => b.classList.remove('is-wet'), 700);
  });
});

// Menu bar: the aqua marker glides to the hovered link, otherwise to the section in view
(() => {
  const nav = document.querySelector('.bar-links');
  if (!nav) return;
  const links = [...nav.querySelectorAll('.bar-link')];
  let current = null;
  const light = (a) => {
    nav.classList.toggle('is-lit', !!a);
    if (!a) return;
    const n = nav.getBoundingClientRect(), r = a.getBoundingClientRect();
    nav.style.setProperty('--gx', `${r.left - n.left}px`);
    nav.style.setProperty('--gw', `${r.width}px`);
  };
  links.forEach((a) => {
    const item = a.closest('.bar-item') || a;
    item.addEventListener('pointerenter', () => light(a));
    item.addEventListener('focusin', () => light(a));
  });
  nav.addEventListener('pointerleave', () => light(current));
  nav.addEventListener('focusout', (e) => { if (!nav.contains(e.relatedTarget)) light(current); });

  const spots = links.map((a) => [a, document.querySelector(a.hash)]).filter(([, s]) => s);
  const seen = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => seen[e.isIntersecting ? 'add' : 'delete'](e.target));
    const hit = spots.find(([, s]) => seen.has(s));
    current = hit ? hit[0] : null;
    links.forEach((a) => (a === current ? a.setAttribute('aria-current', 'location') : a.removeAttribute('aria-current')));
    if (!nav.matches(':hover')) light(current);
  }, { rootMargin: '-35% 0px -60% 0px' });
  spots.forEach(([, s]) => io.observe(s));

  // Drop-down: closes after a choice and with Escape
  const drop = nav.querySelector('.has-drop');
  const shut = () => { drop.classList.add('is-shut'); };
  drop.addEventListener('click', (e) => { if (e.target.closest('a')) { shut(); document.activeElement.blur(); } });
  drop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { shut(); drop.querySelector('.bar-link').focus(); } });
  drop.addEventListener('pointerleave', () => drop.classList.remove('is-shut'));
  drop.addEventListener('focusout', (e) => { if (!drop.contains(e.relatedTarget) && !drop.matches(':hover')) drop.classList.remove('is-shut'); });
})();

// Full-screen menu on phone and tablet
(() => {
  const btn = document.querySelector('.bar-toggle');
  const sheet = document.querySelector('.sheet');
  if (!btn || !sheet) return;
  const rest = [...document.querySelectorAll('main, footer, .callbar')];
  const set = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
    sheet.classList.toggle('is-open', open);
    sheet.inert = !open;
    rest.forEach((el) => { el.inert = open; });
    document.documentElement.style.overflowY = open ? 'hidden' : '';
    const callbar = document.querySelector('.callbar');
    if (callbar) callbar.style.visibility = open ? 'hidden' : '';
  };
  btn.addEventListener('click', () => set(!sheet.classList.contains('is-open')));
  sheet.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet.classList.contains('is-open')) { set(false); btn.focus(); } });
  matchMedia('(min-width: 64.01em)').addEventListener('change', (e) => { if (e.matches) set(false); });
})();
