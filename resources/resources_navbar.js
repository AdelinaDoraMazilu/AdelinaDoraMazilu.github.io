// ── NAVBAR: RESOURCES ──
// Only for the resources page and all resource pages.
// Its design is in /resources/resources_navbar.css
// What it does (highlighting the open page, phone menu, light/dark switch) is in /scripts.js,
// which finds the parts by these names, so keep them: site-nav, nav-brand, nav-mobile-links,
// navHamburger, navMobileMenu, theme-toggle-cb, theme-track
{
  // the pages, in this order. Every one has its own loop in the shape
  const PAGES = {
    'Resources':            '/resources/',
    'Projects':             '/projects/',
    'Curriculum Vitae':     '/CurriculumVitae/',
    'Home':                 '/index.html',
    'Things to do in life': '/ttdil/',
    'Blog':                 '/blog/',
  };

  // The loops of my drawing, inspiration_for_navbar.png. box: where a loop lies in it [x, y, width, height],
  // inside: what is inside of it, both in px of that picture.
  // lit: which part of the picture of the lit leaves belongs to it [row, from, to], in percent of its width
  // LOOPS: BEGIN (made by navbar_source/to_site.py)
  const LOOPS = {
    'Resources': { box: [37.8, 294.4, 282.8, 128.5], lit: [0, 0, 28.2],
      inside: 'M172.4 294.6c-9.4 0.4-18.8 1.4-28.1 2.8-9.3 1.3-18.6 3.2-27.7 5.3-9.2 2.1-18.4 4.2-27.3 7.2-8.9 3-18.5 5.7-26.1 10.8-7.6 5.1-15.4 12-19.5 19.9-4.2 7.8-6.8 18.6-5.4 27.2 1.3 8.5 7.3 17.6 13.4 24.2 6.2 6.5 15.2 11.2 23.7 15.2 8.4 3.9 17.8 6.1 26.9 8.3 9.1 2.2 18.5 3.6 27.8 4.8 9.4 1.2 18.8 2.1 28.2 2.4 9.4 0.3 18.8 0.1 28.2-0.6 9.4-0.7 18.7-2.1 28-3.7 9.2-1.7 18.4-4 27.5-6.4 9.1-2.4 18.2-4.9 27-8.1 8.8-3.3 18.2-6.2 25.8-11.4 7.5-5.3 15.3-12.2 19.5-20 4.3-7.9 7-18.4 5.9-27.1-1-8.7-6.1-18.3-12.1-25-5.9-6.7-15-11.6-23.6-15-8.5-3.4-18.3-4.1-27.6-5.5-9.3-1.4-18.7-2-28.1-2.9-9.4-0.9-18.8-1.8-28.2-2.2-9.4-0.4-18.8-0.6-28.2-0.2z' },
    'Projects': { box: [403.3, 281.5, 238.6, 115.2], lit: [1, 0, 37.2],
      inside: 'M520.4 281.6c-8 0.2-16.1 0.8-24.1 1.7-8 0.9-16 2.2-23.9 3.8-7.9 1.6-15.8 3.3-23.5 5.8-7.6 2.5-15.7 4.9-22.3 9.3-6.5 4.3-13.3 10-17.2 16.6-3.9 6.6-6.4 15.5-6 23 0.4 7.6 4.1 16 8.5 22.3 4.5 6.3 11.5 11.6 18.2 15.7 6.8 4.1 14.8 6.6 22.5 8.9 7.6 2.3 15.7 3.7 23.6 5 8 1.2 16 2 24.1 2.5 8 0.5 16.1 0.6 24.2 0.4 8-0.2 16.1-0.7 24.1-1.5 8-0.8 16.1-1.9 24-3.4 7.9-1.5 15.9-3 23.5-5.4 7.7-2.4 15.8-4.7 22.5-9 6.6-4.2 13.5-9.8 17.4-16.4 3.8-6.6 6.2-15.6 5.7-23.1-0.6-7.5-4.6-15.8-9.1-22-4.6-6.3-11.5-11.6-18.2-15.8-6.7-4.2-14.6-6.9-22.2-9.4-7.6-2.6-15.6-4.3-23.5-5.7-8-1.4-16-2.3-24.1-2.8-8-0.6-16.1-0.7-24.1-0.5z' },
    'Curriculum Vitae': { box: [835.8, 154.3, 448.4, 139.7], lit: [0, 28.2, 61.9],
      inside: 'M1071.4 154.5c-8.4 0.2-16.8 0.4-25.2 0.8-8.4 0.3-16.8 0.8-25.2 1.3-8.3 0.5-16.7 1.1-25.1 1.8-8.4 0.8-16.8 1.6-25.1 2.5-8.4 0.9-16.7 1.8-25.1 2.9-8.3 1.2-16.7 2.3-24.9 3.9-8.2 1.6-16.5 3.4-24.5 5.9-8.1 2.4-16.2 5-23.7 8.7-7.4 3.8-15.3 7.9-21.1 13.6-5.9 5.7-11.5 13.1-13.8 20.7-2.3 7.6-2.4 17.3-0.1 24.9 2.2 7.6 7.8 15.1 13.7 20.7 5.9 5.6 14 9.5 21.7 12.8 7.6 3.3 15.9 5.3 24.1 7 8.2 1.8 16.7 2.6 25 3.6 8.4 0.9 16.8 1.6 25.1 2.3 8.4 0.7 16.8 1.4 25.2 1.9 8.4 0.6 16.8 1.2 25.2 1.7 8.4 0.5 16.8 0.9 25.2 1.2 8.4 0.4 16.8 0.7 25.2 0.9 8.4 0.2 16.8 0.4 25.2 0.4 8.4 0 16.8 0 25.2-0.2 8.4-0.1 16.8-0.4 25.2-0.8 8.4-0.5 16.8-1.1 25.2-1.9 8.4-0.8 16.7-1.7 25-3 8.3-1.2 16.7-2.6 24.9-4.4 8.2-1.7 16.4-3.7 24.4-6.1 8.1-2.4 16.3-4.7 23.9-8.2 7.6-3.4 15.9-6.9 21.9-12.4 5.9-5.4 11.9-12.9 14-20.4 2-7.6 1.1-17.3-1.6-24.8-2.7-7.5-8.7-14.5-14.8-20.1-6-5.5-14-9.4-21.5-13-7.5-3.7-15.5-6.5-23.5-9-8-2.5-16.3-4.4-24.5-6.1-8.2-1.8-16.5-3.1-24.9-4.3-8.3-1.1-16.7-2-25-2.8-8.4-0.7-16.8-1.2-25.2-1.5-8.4-0.4-16.8-0.6-25.2-0.7-8.4-0-16.8 0.1-25.3 0.2z' },
    'Home': { box: [915.7, 388, 240.7, 110.6], lit: [1, 37.2, 69.1],
      inside: 'M990.5 388.3c-8.1 0.5-16.3 1.1-24.1 3-7.8 1.9-16 4.2-22.8 8.1-6.8 4-13.7 9.5-18.2 15.8-4.6 6.3-8.4 14.6-9.3 22.2-0.8 7.7 0.5 16.8 3.9 23.6 3.4 6.9 10.1 12.9 16.4 17.6 6.4 4.7 14.2 8 21.8 10.7 7.5 2.7 15.6 4.2 23.6 5.5 8 1.3 16.1 1.8 24.2 2.4 8.1 0.6 16.2 0.9 24.3 1.1 8.1 0.3 16.2 0.4 24.3 0.3 8.1-0.1 16.2-0.3 24.3-0.9 8.1-0.6 16.2-1 24.1-2.6 8-1.5 16.2-3.2 23.4-6.6 7.1-3.5 14.7-8 19.6-14 5-5.9 9.4-14.2 10.1-21.7 0.8-7.4-1.8-16.5-5.7-23-3.9-6.6-11.2-11.9-17.8-16.3-6.6-4.4-14.4-7.5-22-10.3-7.5-2.7-15.5-4.6-23.4-6.3-7.9-1.7-16-2.7-24-3.9-8-1.1-16.1-2.1-24.2-2.9-8-0.8-16.1-1.6-24.2-1.9-8.1-0.3-16.2-0.4-24.3 0.1z' },
    'Things to do in life': { box: [1435.6, 259.2, 389, 116.6], lit: [0, 61.9, 100],
      inside: 'M1539.3 259.6c-9.2 0.4-18.4 1-27.4 2.4-9.1 1.3-18.2 3.1-26.9 5.9-8.6 2.8-17.8 5.9-25.2 10.9-7.4 5-15.4 11.5-19.3 19.1-3.9 7.6-5.8 18.4-4 26.6 1.8 8.2 8.3 16.6 14.8 22.6 6.5 5.9 15.6 9.8 24.1 13 8.5 3.2 17.7 4.7 26.7 6.4 9 1.7 18.2 2.6 27.3 3.7 9.1 1.1 18.3 2 27.4 2.7 9.1 0.8 18.3 1.4 27.5 1.9 9.1 0.4 18.3 0.7 27.5 0.9 9.2 0.2 18.3 0.2 27.5 0.1 9.2-0.1 18.4-0.4 27.5-0.7 9.2-0.4 18.4-0.8 27.5-1.4 9.2-0.6 18.3-1.3 27.5-2.1 9.1-0.9 18.3-1.7 27.3-3.1 9.1-1.3 18.3-2.7 27.1-5.2 8.7-2.5 18.1-4.9 25.6-9.8 7.4-4.8 15.5-11.6 19-19.3 3.6-7.6 4.2-18.4 2.3-26.8-1.9-8.4-7.5-17.2-13.6-23.5-6.2-6.4-14.8-11.1-23.2-14.5-8.3-3.3-17.8-4.3-26.9-5.5-9-1.2-18.3-1.4-27.4-1.8-9.2-0.3-18.4-0.3-27.6-0.4-9.1-0-18.3 0.1-27.5 0.1-9.2 0.1-18.3 0.1-27.5 0-9.2-0.1-18.4-0.4-27.5-0.7-9.2-0.3-18.4-0.8-27.6-1.1-9.1-0.3-18.3-0.7-27.5-0.7-9.1-0.1-18.3-0.2-27.5 0.3z' },
    'Blog': { box: [1921.3, 270.4, 196, 117.7], lit: [1, 69.1, 100],
      inside: 'M1994.9 270.6c-7.1 0.4-14.2 0.8-21.1 2-6.9 1.2-14 2.7-20.4 5.4-6.3 2.7-12.9 6.4-17.8 11.1-4.9 4.8-9.3 11.1-11.6 17.4-2.3 6.4-3.1 14.1-2.1 20.8 0.9 6.7 4 13.8 7.9 19.5 3.8 5.6 9.4 10.5 15.1 14.5 5.6 4.1 12.3 6.9 18.8 9.6 6.5 2.7 13.3 4.7 20 6.7 6.8 2 13.6 3.9 20.5 5.4 6.8 1.6 13.8 3 20.7 3.8 7 0.9 14.1 1.4 21.1 1.2 7.1-0.2 14.2-0.9 21-2.4 6.8-1.5 13.8-3.5 20-6.8 6.1-3.2 12.3-7.4 16.9-12.5 4.6-5.1 8.5-11.5 10.7-18 2.2-6.5 3.2-14 2.5-20.8-0.7-6.8-3-14.1-6.4-20-3.4-5.9-8.6-11.3-14.1-15.6-5.4-4.3-12-7.4-18.5-10-6.4-2.7-13.4-4.5-20.2-6.1-6.9-1.6-13.9-2.7-20.8-3.6-7-0.9-14.1-1.4-21.1-1.7-7-0.2-14.1-0.2-21.1 0.1z' },
  };
  // LOOPS: END

  // day or night, as it was chosen last time: known before the first picture is fetched
  try { if (localStorage.getItem('theme') === 'light') document.documentElement.setAttribute('data-theme', 'light'); } catch (e) {}

  const link = name => {
    const { box: [x, y, w, h], inside, lit: [row, from, to] } = LOOPS[name];
    return `
        <li style="--x:${x};--y:${y};--w:${w};--h:${h};--row:${row};--from:${from}%;--to:${to}%">
          <a href="${PAGES[name]}">${name}</a>
          <svg class="nav-glass" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${inside}"/></svg>
          <i class="nav-lit"></i>
        </li>`;
  };

  document.body.insertAdjacentHTML('afterbegin', `
  <nav class="site-nav">
    <div class="nav-behind" aria-hidden="true"></div>
    <div class="nav-card" aria-hidden="true"><svg>
      <defs>
        <linearGradient id="nav-card-glass" x2="0" y2="1"><stop class="nav-card-top" offset="0"/><stop class="nav-card-low" offset="1"/></linearGradient>
        <linearGradient id="nav-card-edge" x2="0" y2="1"><stop class="nav-card-light" offset=".04"/><stop class="nav-card-rim" offset=".3"/></linearGradient>
        <filter id="nav-card-blur" x="-5%" y="-25%" width="110%" height="150%"><feGaussianBlur stdDeviation="7"/></filter>
        <clipPath id="nav-card-around"><path clip-rule="evenodd"/></clipPath>
      </defs>
      <g clip-path="url(#nav-card-around)"><path class="nav-card-shadow" filter="url(#nav-card-blur)" transform="translate(0 5)"/></g>
      <path fill="url(#nav-card-glass)" stroke="url(#nav-card-edge)"/>
    </svg></div>
    <a class="nav-brand" href="/index.html"><i class="nav-night"></i><i class="nav-day"></i><i class="nav-name-lit"></i><span>Adelina Mazilu</span></a>
    <div class="nav-shape">
      <svg width="0" height="0" style="position:absolute" aria-hidden="true"><radialGradient id="nav-open"><stop class="nav-open-in" offset="0"/><stop class="nav-open-out" offset="1"/></radialGradient></svg>
      <div class="nav-picture nav-night"></div>
      <div class="nav-picture nav-day"></div>
      <ul>${Object.keys(PAGES).map(link).join('')}
      </ul>
    </div>
    <button class="nav-hamburger" id="navHamburger" aria-label="Menu">
      <span></span><span></span><span></span>
    </button>
    <label class="theme-toggle" title="Toggle light/dark mode">
      <i class="nav-night"></i><i class="nav-day"></i>
      <input type="checkbox" id="theme-toggle-cb" aria-label="Light mode">
      <div class="theme-toggle-track" id="theme-track">
        <div class="theme-toggle-thumb"></div>
      </div>
    </label>
  </nav>

  <div class="nav-mobile-menu" id="navMobileMenu">
    <div class="nav-mobile-links">${Object.entries(PAGES).map(([name, page]) => `
      <a href="${page}">${name}</a>`).join('')}
    </div>
  </div>
`);

  // The card behind the navbar. Its outline is the one of the water on the CV page and of the wind on the homepage: round ends, deeper in the middle
  // than at the sides, and edges that are a little uneven. The same formula is in CurriculumVitae/river/bar.js (edges, inside) and homepage_forest/breeze.js (range)
  const card = document.querySelector('.nav-card'), shape = document.querySelector('.nav-shape');
  const drawCard = () => {
    const w = card.offsetWidth, h = card.offsetHeight, wide = shape.offsetWidth, { sin, cos, sqrt, abs, min, max, PI } = Math, above = [], below = [];
    if (!w) return;          // phones have no card
    const middle = shape.offsetLeft + wide / 2 - card.offsetLeft, STEPS = 200;
    for (let i = 0; i <= STEPS; i++) {          // from the left end to the right one, in small steps where it is round
      const x = w / 2 * (1 - cos(PI * i / STEPS)), u = x - w / 2, away = min(abs(x - middle) / (wide * .69), 1);
      const up = -1.5 * sin(u * .0121 + 1.3) - .8 * sin(u * .0293 + .4) - 1.7 * sin(u * .0049 + 2);
      const low = h + 1.6 * sin(u * .0103 + 4) + .9 * sin(u * .0247 + 2.2) + 1.6 * sin(u * .0057) - wide * .062 * (.5 - .5 * cos(PI * away));
      const r = (low - up) / 2, round = max(abs(u) - w / 2 + r, 0), half = sqrt(max(r * r - round * round, 0)), mid = (up + low) / 2;
      above.push(`${x.toFixed(2)} ${(mid - half).toFixed(2)}`); below.unshift(`${x.toFixed(2)} ${(mid + half).toFixed(2)}`);
    }
    const line = `M${above.concat(below).join('L')}Z`;
    card.querySelectorAll('svg > path, g > path').forEach(p => p.setAttribute('d', line));
    card.querySelector('clipPath path').setAttribute('d', `M-60 -60H${w + 60}V${h + 60}H-60Z${line}`);          // the shadow lies only around the glass, not under it
  };
  new ResizeObserver(drawCard).observe(card);          // as soon as its size is known, and whenever that changes

  // once the page is there, the other pictures are fetched, too: the ones for the other light, and the lit leaves
  addEventListener('load', () => requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector('.site-nav').classList.add('ready'))));
}
