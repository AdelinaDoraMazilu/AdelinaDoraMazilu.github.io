// ── NAVBAR: BLOG ──
// Only for the library and all blog posts.
// Its design is in /blog/blog_navbar.css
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
    <div class="nav-behind" aria-hidden="true"><i class="nav-night"></i><i class="nav-day"></i></div>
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

  <!-- THE CHISEL: turns the flat letters of the phone menu into carved ones, whatever they say -->
  <svg class="nav-chisel" width="0" height="0" aria-hidden="true" focusable="false">

    <!-- by day -->
    <filter id="nav-cut-day" x="-.7" y="-.1" width="2.4" height="1.2" color-interpolation-filters="sRGB">
      <feOffset in="SourceAlpha" dx=".6"  dy=".9"  result="lower"/>
      <feOffset in="SourceAlpha" dx="-.6" dy="-.9" result="upper"/>
      <feGaussianBlur in="SourceAlpha" stdDeviation=".6"/><feOffset dx="1" dy="1.6" result="light"/>
      <!-- the floor: the wood, stained dark -->
      <feFlood flood-color="#1c0a02" flood-opacity=".8"/><feComposite in2="SourceAlpha" operator="in" result="floor"/>
      <!-- lower right wall: turned to the window -->
      <feFlood flood-color="#c98a5c" flood-opacity=".46"/><feComposite in2="SourceAlpha" operator="in"/><feComposite in2="upper" operator="out" result="wall"/>
      <!-- shadow of the upper left walls on the floor -->
      <feFlood flood-color="#0a0200" flood-opacity=".95"/><feComposite in2="SourceAlpha" operator="in"/><feComposite in2="light" operator="out" result="shadow"/>
      <!-- the lower right edge catches the light, the upper left one is a little darker -->
      <feFlood flood-color="#ffdcb8" flood-opacity=".62"/><feComposite in2="lower" operator="in"/><feComposite in2="SourceAlpha" operator="out" result="rim"/>
      <feFlood flood-color="#1c0a02" flood-opacity=".3"/><feComposite in2="upper" operator="in"/><feComposite in2="SourceAlpha" operator="out" result="edge"/>
      <feMerge><feMergeNode in="edge"/><feMergeNode in="rim"/><feMergeNode in="floor"/><feMergeNode in="wall"/><feMergeNode in="shadow"/></feMerge>
    </filter>

    <!-- by night, in moonlight -->
    <filter id="nav-cut-night" x="-.7" y="-.1" width="2.4" height="1.2" color-interpolation-filters="sRGB">
      <feOffset in="SourceAlpha" dx=".6"  dy=".9"  result="lower"/>
      <feOffset in="SourceAlpha" dx="-.6" dy="-.9" result="upper"/>
      <feGaussianBlur in="SourceAlpha" stdDeviation=".6"/><feOffset dx="1" dy="1.6" result="light"/>
      <!-- the floor: the wood, stained dark -->
      <feFlood flood-color="#050202" flood-opacity=".75"/><feComposite in2="SourceAlpha" operator="in" result="floor"/>
      <!-- lower right wall: turned to the window -->
      <feFlood flood-color="#8f6a52" flood-opacity=".4"/><feComposite in2="SourceAlpha" operator="in"/><feComposite in2="upper" operator="out" result="wall"/>
      <!-- shadow of the upper left walls on the floor -->
      <feFlood flood-color="#000" flood-opacity=".8"/><feComposite in2="SourceAlpha" operator="in"/><feComposite in2="light" operator="out" result="shadow"/>
      <!-- the lower right edge catches the light, the upper left one is a little darker -->
      <feFlood flood-color="#c9a184" flood-opacity=".42"/><feComposite in2="lower" operator="in"/><feComposite in2="SourceAlpha" operator="out" result="rim"/>
      <feFlood flood-color="#000" flood-opacity=".4"/><feComposite in2="upper" operator="in"/><feComposite in2="SourceAlpha" operator="out" result="edge"/>
      <feMerge><feMergeNode in="edge"/><feMergeNode in="rim"/><feMergeNode in="floor"/><feMergeNode in="wall"/><feMergeNode in="shadow"/></feMerge>
    </filter>

    <!-- by night the letters glow like the globe and the figurine: a small, a middle and a wide halo on the wood,
         and the upper left walls a little deeper in color, so that they still look carved -->
    <filter id="nav-glow" x="-1.1" y="-.85" width="3.2" height="2.7" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="1"   result="a"/>
      <feGaussianBlur in="SourceAlpha" stdDeviation="3.5" result="b"/>
      <feGaussianBlur in="SourceAlpha" stdDeviation="11"  result="c"/>
      <feColorMatrix in="a" values="0 0 0 0 1  0 0 0 0 .68  0 0 0 0 .34  0 0 0 .62 0" result="a"/>
      <feColorMatrix in="b" values="0 0 0 0 1  0 0 0 0 .55  0 0 0 0 .20  0 0 0 .62 0" result="b"/>
      <feColorMatrix in="c" values="0 0 0 0 1  0 0 0 0 .45  0 0 0 0 .12  0 0 0 .85 0" result="c"/>
      <feGaussianBlur in="SourceAlpha" stdDeviation=".5"/><feOffset dx=".6" dy="1" result="light"/>
      <feFlood flood-color="#ee9a45" flood-opacity=".6"/><feComposite in2="SourceAlpha" operator="in"/><feComposite in2="light" operator="out" result="wall"/>
      <feMerge><feMergeNode in="c"/><feMergeNode in="b"/><feMergeNode in="a"/><feMergeNode in="SourceGraphic"/><feMergeNode in="wall"/></feMerge>
    </filter>
  </svg>
`);

  // the phone menu: every word is there twice, carved into the wood (.cut), and glowing (.lit), which shows in dark mode
  document.querySelectorAll('.nav-mobile-links a').forEach(a => {
    const [word, cut, lit] = ['word', 'cut', 'lit'].map(name => Object.assign(document.createElement('span'), { className: name }));
    cut.textContent = lit.textContent = a.textContent;
    lit.setAttribute('aria-hidden', 'true');
    word.append(cut, lit);
    a.replaceChildren(word);
  });

  // once the page is there, the other pictures are fetched, too: the ones for the other light, and the lit leaves
  addEventListener('load', () => requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector('.site-nav').classList.add('ready'))));
}
