// ── NAVBAR: BLOG ──
// Only for the library and all blog posts: a carved board, made of the wood of the library.
// Its design is in /blog/blog_navbar.css, its pictures are in /blog/navbar/
// What it does (highlighting the open page, phone menu, light/dark switch) is in /scripts.js,
// which finds the parts by these names, so keep them: site-nav, nav-brand, nav-mobile-links,
// navHamburger, navMobileMenu, theme-toggle-cb, theme-track
document.body.insertAdjacentHTML('afterbegin', `
  <nav class="site-nav">
    <span class="window-light" aria-hidden="true"></span>
    <span class="window-bars" aria-hidden="true"></span>
    <a class="nav-brand" href="/index.html">Adelina Mazilu</a>
    <ul>
      <li class="nav-left">
        <a href="/resources/">Resources</a>
        <a href="/projects/">Projects</a>
        <a href="/CurriculumVitae/">Curriculum Vitae</a>
      </li>
      <li class="nav-center">
        <a href="/index.html">Home</a>
      </li>
      <li class="nav-right">
        <a href="/ttdil/">Things to do in life</a>
        <a href="/blog/">Blog</a>
      </li>
    </ul>
    <button class="nav-hamburger" id="navHamburger" aria-label="Menu">
      <span></span><span></span><span></span>
    </button>
    <label class="theme-toggle" title="Toggle light/dark mode">
      <input type="checkbox" id="theme-toggle-cb" aria-label="Light mode">
      <div class="theme-toggle-track" id="theme-track">
        <div class="theme-toggle-thumb"></div>
      </div>
    </label>
  </nav>

  <div class="nav-mobile-menu" id="navMobileMenu">
    <div class="nav-mobile-links">
      <a href="/resources/">Resources</a>
      <a href="/projects/">Projects</a>
      <a href="/CurriculumVitae/">Curriculum Vitae</a>
      <a href="/index.html">Home</a>
      <a href="/ttdil/">Things to do in life</a>
      <a href="/blog/">Blog</a>
    </div>
  </div>

  <!-- THE CHISEL: turns flat letters and arrows into carved ones, whatever they say -->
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

// Every word is there twice: carved into the wood (.cut), and glowing (.lit), which fades in for dark mode.
document.querySelectorAll('.site-nav a, .nav-mobile-links a').forEach(a => {
  const [word, cut, lit] = ['word', 'cut', 'lit'].map(name => Object.assign(document.createElement('span'), { className: name }));
  cut.textContent = lit.textContent = a.textContent;
  lit.setAttribute('aria-hidden', 'true');
  word.append(cut, lit);
  a.replaceChildren(word);
});

// Once the page is there and has been drawn: the board for the other mode is fetched, so that the switch finds it,
// and day and night may fade into one another (any earlier, the letters would fade whenever a page opens in Safari).
addEventListener('load', () => requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector('.site-nav').classList.add('ready'))));
