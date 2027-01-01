// ── NAVBAR: BLOG ──
// Only for the library and all blog posts.
// Its design is in /blog/blog_navbar.css
// What it does (highlighting the open page, phone menu, light/dark switch) is in /scripts.js,
// which finds the parts by these names, so keep them: site-nav, nav-brand,
// navHamburger, navMobileMenu, theme-toggle-cb, theme-track
{
  // the pages, in this order. Every one has its own oval in the drawing
  const PAGES = {
    'Resources':            '/resources/',
    'Projects':             '/projects/',
    'Curriculum Vitae':     '/CurriculumVitae/',
    'Home':                 '/index.html',
    'Things to do in life': '/ttdil/',
    'Blog':                 '/blog/',
  };

  // The ovals of the drawing of the homepage, inspiration_for_navbar.png, as they lie in the wood. box: [x, y, width, height], the same numbers as in the navbars of all sections,
  // inside: the outline of the oval, both in px of the design (x = 0 is the middle of the page; --s in blog_navbar.css is how large one px is)
  // OVALS: BEGIN (made by blog/library_source/tree/bar.py)
  const OVALS = {
    'Resources':            { box: [-382.48, 50.63, 105.19, 24.5],
      inside: 'M-332.4 50.7L-336.8 50.8L-341.2 51.1L-345.6 51.4L-350.0 51.8L-354.4 52.3L-358.9 52.9L-363.3 53.6L-365.6 54.0L-367.9 54.4L-370.1 54.9L-372.2 55.4L-374.2 56.0L-376.0 56.8L-377.7 57.6L-379.1 58.5L-380.3 59.4L-381.2 60.4L-381.9 61.5L-382.4 62.6L-382.5 63.7L-382.3 64.8L-381.7 65.9L-380.8 66.9L-379.6 67.9L-378.1 68.8L-376.4 69.7L-374.6 70.5L-372.6 71.2L-370.6 71.7L-368.6 72.2L-366.5 72.7L-364.3 73.0L-362.2 73.3L-360.0 73.6L-357.8 73.9L-353.4 74.3L-349.1 74.6L-344.7 74.9L-340.4 75.1L-336.0 75.1L-331.7 75.1L-327.4 75.0L-323.0 74.8L-318.7 74.4L-314.3 74.0L-309.9 73.5L-305.5 72.9L-301.1 72.2L-296.7 71.5L-294.5 71.1L-292.2 70.6L-290.1 70.1L-288.0 69.6L-286.0 68.9L-284.1 68.2L-282.4 67.4L-281.0 66.5L-279.8 65.6L-278.8 64.5L-278.0 63.5L-277.5 62.4L-277.3 61.2L-277.4 60.1L-277.9 59.0L-278.7 57.9L-279.8 56.9L-281.1 55.9L-282.7 55.0L-284.5 54.2L-286.4 53.6L-288.4 53.1L-290.4 52.7L-292.5 52.3L-294.7 52.1L-296.9 51.9L-299.1 51.7L-301.4 51.6L-305.9 51.3L-310.4 51.1L-314.8 50.9L-319.2 50.7L-323.6 50.7L-328.0 50.6L-332.4 50.7Z' },
    'Projects':             { box: [-241.95, 46.95, 88.39, 24.51],
      inside: 'M-198.4 47.0L-202.1 47.1L-205.9 47.3L-209.7 47.5L-213.5 47.8L-217.3 48.2L-221.1 48.7L-224.9 49.3L-226.9 49.7L-228.8 50.1L-230.7 50.6L-232.5 51.1L-234.2 51.7L-235.8 52.3L-237.3 53.1L-238.5 53.9L-239.6 54.8L-240.5 55.8L-241.2 56.8L-241.7 57.8L-241.9 58.9L-241.9 59.9L-241.6 61.1L-241.0 62.1L-240.2 63.2L-239.2 64.2L-237.9 65.1L-236.5 66.0L-235.0 66.8L-233.4 67.4L-231.8 68.0L-230.1 68.5L-228.3 68.9L-226.5 69.3L-224.7 69.6L-222.8 69.9L-219.1 70.4L-215.4 70.8L-211.8 71.1L-208.1 71.3L-204.4 71.4L-200.7 71.5L-197.0 71.4L-193.3 71.4L-189.5 71.2L-185.7 71.0L-182.0 70.7L-178.2 70.3L-174.4 69.8L-170.5 69.3L-168.6 68.9L-166.6 68.6L-164.7 68.1L-162.8 67.6L-161.1 67.1L-159.4 66.4L-158.0 65.6L-156.8 64.8L-155.7 63.9L-154.9 62.9L-154.2 61.9L-153.8 60.8L-153.6 59.8L-153.6 58.7L-154.4 56.7L-156.1 54.9L-158.6 53.3L-161.6 51.8L-165.1 50.6L-168.8 49.5L-172.7 48.6L-176.4 48.0L-180.1 47.5L-183.8 47.2L-187.4 47.0L-191.1 47.0L-194.7 47.0L-198.4 47.0Z' },
    'Curriculum Vitae':     { box: [-75.31, 25.35, 169.1, 24.51],
      inside: 'M13.7 25.4L6.9 25.5L0.1 25.6L-6.7 25.8L-13.5 26.1L-20.2 26.4L-26.9 26.7L-33.6 27.1L-36.9 27.3L-40.2 27.5L-43.5 27.8L-46.8 28.1L-50.1 28.5L-53.4 28.9L-56.7 29.4L-60.1 30.1L-63.4 30.8L-66.5 31.7L-69.2 32.7L-71.6 33.8L-73.5 35.1L-74.7 36.5L-75.1 37.2L-75.3 38.0L-75.3 38.8L-75.1 39.6L-74.7 40.4L-74.1 41.2L-73.4 41.9L-72.5 42.6L-71.5 43.2L-70.3 43.8L-69.1 44.4L-67.8 44.9L-66.4 45.3L-64.9 45.8L-61.8 46.5L-58.7 47.1L-55.4 47.5L-52.0 47.8L-48.6 48.0L-45.2 48.2L-41.8 48.3L-35.0 48.6L-28.4 48.9L-21.8 49.1L-15.2 49.3L-8.5 49.5L-1.9 49.7L4.8 49.8L11.6 49.8L18.4 49.8L25.2 49.8L32.0 49.6L38.8 49.4L45.5 49.1L52.2 48.8L55.5 48.6L58.8 48.3L62.0 48.0L65.3 47.7L68.6 47.3L72.0 46.8L75.3 46.3L78.7 45.6L82.1 44.9L85.3 44.1L88.1 43.2L90.5 42.1L92.3 40.9L93.5 39.6L93.7 38.9L93.8 38.1L93.6 37.3L93.3 36.6L92.8 35.8L92.1 35.0L91.2 34.3L90.2 33.6L89.1 33.0L87.9 32.4L86.6 31.9L85.2 31.4L83.8 30.9L82.4 30.5L79.3 29.7L76.1 29.0L72.9 28.4L69.6 27.9L66.3 27.5L63.0 27.2L59.7 26.9L53.1 26.4L46.6 26.0L40.0 25.7L33.5 25.5L26.9 25.4L20.3 25.3L13.7 25.4Z' },
    'Home':                 { box: [-44.76, 66.58, 89.52, 24.51],
      inside: 'M-17.5 66.8L-21.5 66.9L-25.4 67.2L-29.1 67.7L-32.7 68.4L-36.0 69.4L-38.9 70.7L-41.3 72.5L-42.4 73.6L-43.3 74.8L-44.0 76.1L-44.5 77.4L-44.7 78.7L-44.7 80.0L-44.4 81.2L-43.8 82.2L-42.9 83.2L-41.8 84.1L-40.5 85.0L-39.1 85.7L-37.6 86.4L-36.0 87.0L-32.5 88.1L-28.9 89.0L-25.2 89.6L-21.4 90.1L-17.5 90.5L-13.7 90.7L-9.8 90.9L-6.1 91.0L-2.3 91.1L1.4 91.1L5.1 91.1L8.9 91.0L12.7 90.9L16.7 90.8L20.6 90.7L24.6 90.4L28.5 90.0L32.3 89.4L35.7 88.4L38.7 87.2L41.3 85.5L42.5 84.4L43.4 83.3L44.1 82.1L44.6 80.8L44.8 79.6L44.6 78.4L44.2 77.3L43.4 76.4L42.4 75.5L41.1 74.7L39.6 74.0L38.0 73.4L36.3 72.8L34.6 72.2L27.3 70.2L20.1 68.7L12.7 67.7L5.3 67.0L-2.2 66.6L-9.8 66.6L-17.5 66.8Z' },
    'Things to do in life': { box: [151.52, 42.96, 154.03, 24.53],
      inside: 'M192.2 43.1L189.1 43.1L186.0 43.2L183.0 43.3L179.9 43.5L176.8 43.7L173.7 44.1L170.7 44.5L167.6 45.1L164.6 45.8L161.8 46.6L159.2 47.6L156.8 48.8L154.8 50.1L153.2 51.6L152.6 52.4L152.1 53.3L151.7 54.2L151.5 55.1L151.6 56.0L151.8 56.9L152.2 57.7L152.9 58.4L153.7 59.1L154.6 59.8L155.7 60.4L156.9 60.9L158.1 61.4L159.4 61.9L162.2 62.8L165.1 63.5L168.0 64.1L170.9 64.5L173.9 64.9L177.0 65.3L180.0 65.5L192.2 66.5L204.5 67.1L216.8 67.4L229.1 67.5L241.4 67.3L253.7 67.0L265.7 66.5L268.8 66.3L271.8 66.2L274.8 66.0L277.8 65.7L280.9 65.4L284.0 65.1L287.2 64.6L290.4 64.1L293.6 63.5L296.6 62.7L299.3 61.8L301.7 60.7L303.6 59.5L304.9 58.1L305.5 56.5L305.5 54.8L304.9 53.1L303.7 51.3L302.2 49.7L300.3 48.2L298.0 46.9L295.6 45.9L292.9 45.2L290.1 44.7L287.1 44.3L284.0 44.1L280.9 44.0L277.7 43.9L265.3 43.6L253.0 43.4L240.8 43.2L228.6 43.0L216.5 43.0L204.4 43.0L192.2 43.1Z' },
    'Blog':                 { box: [342.64, 45.08, 71.59, 24.5],
      inside: 'M369.3 45.2L365.8 45.3L362.4 45.5L359.0 45.9L355.6 46.4L352.5 47.0L349.7 48.0L347.3 49.1L346.2 49.8L345.2 50.5L344.4 51.3L343.8 52.2L343.2 53.1L342.9 54.0L342.7 54.9L342.7 55.8L342.8 56.7L343.1 57.6L343.6 58.5L344.2 59.4L344.9 60.2L345.8 61.0L347.9 62.3L350.4 63.5L353.3 64.5L356.3 65.4L359.6 66.2L362.9 66.8L366.2 67.4L369.4 67.9L372.5 68.4L375.6 68.8L378.8 69.2L381.9 69.4L385.1 69.5L388.4 69.6L391.9 69.5L395.4 69.2L398.9 68.8L402.2 68.1L405.3 67.3L408.0 66.2L410.3 64.8L412.0 63.2L413.3 61.5L414.0 59.6L414.2 57.7L413.9 55.8L413.1 54.0L411.7 52.3L409.7 50.9L407.3 49.7L404.5 48.7L401.4 47.8L398.2 47.1L394.8 46.6L391.5 46.1L388.3 45.8L385.1 45.5L382.0 45.3L378.9 45.1L375.7 45.1L372.6 45.1L369.3 45.2Z' },
  };
  // OVALS: END

  // The same for the menu on phones: there the drawing is turned by a quarter, as I drew it, and Home and Curriculum Vitae stand side by side. TALL_BOX: where the whole drawing lies
  // UPRIGHT: BEGIN (made by homepage_forest_source/navbar_page.py)
  const TALL_BOX = [68, 32, 1392, 2040], TALL = {
    'Resources':            { box: [515.7, 48, 499.6, 208], inside: 'M745 49c-49 2-96 12-146 26-25 7-51 15-66 33-16 18-21 46-15 68 12 44 69 61 120 71 51 9 97 11 144 7 49-5 99-16 148-31 23-8 47-17 63-35 17-18 26-44 21-66-6-24-28-43-51-53-23-10-47-11-72-13-48-4-98-10-146-7z' },
    'Projects':             { box: [546.7, 444.3, 435.1, 191.5], inside: 'M748 445c-43 2-87 7-130 21-22 7-44 15-57 32-13 17-17 41-12 61 10 39 59 59 104 68 44 10 85 10 127 8 43-2 87-6 131-19 22-7 43-16 57-32 6-9 11-19 13-30 2-10 1-21-2-30-13-40-60-60-105-70-43-10-84-11-126-9z' },
    'Curriculum Vitae':     { box: [662.2, 959.4, 671, 193.4], inside: 'M998 960c-63 2-125 9-186 16-31 3-62 6-91 20-30 15-59 41-59 67 0 26 29 52 58 65 30 13 61 13 93 14 61 3 122 9 184 11 63 1 126-3 187-12 30-4 60-10 91-21 15-6 31-13 42-25 10-11 17-25 16-39-1-27-30-50-60-64-30-14-60-19-90-23-61-7-124-11-185-9z' },
    'Home':                 { box: [197.4, 962.6, 341, 186.8], inside: 'M302 963c-37 4-78 18-95 48-17 30-11 75 13 100 24 26 66 31 103 34 37 4 69 6 106 3 37-4 79-14 98-42 10-14 14-34 10-51-3-18-14-34-27-45-28-24-67-30-104-37-35-6-68-13-104-10z' },
    'Things to do in life': { box: [405.4, 1475.6, 716.5, 194.2], inside: 'M594 1476c-33 1-67 1-101 11-33 9-67 27-81 55-7 15-9 33-3 48 5 14 18 27 32 36 28 19 61 25 94 29 133 18 269 18 401 8 33-3 66-6 101-15 34-8 70-22 81-50 11-28-4-70-29-91-25-21-59-23-93-24-136-6-269-9-402-7z' },
    'Blog':                 { box: [589.9, 1861.2, 347.9, 197.2], inside: 'M715 1862c-38 2-82 9-106 34-12 13-19 31-19 49 0 17 7 35 19 49 23 28 64 39 101 48 36 10 70 18 108 16 38-1 82-13 103-41 22-28 22-73 2-101-21-29-64-40-101-47-37-7-70-9-107-7z' },
  };
  // UPRIGHT: END

  // day or night, as it was chosen last time: known before the first picture is fetched
  try { if (localStorage.getItem('theme') === 'light') document.documentElement.setAttribute('data-theme', 'light'); } catch (e) {}

  // a link, and behind it its oval. Its place in the wide drawing: --x, --y, --w, --h; in the upright one: --left, --top, --wide, --high. blog_navbar.css shows one of the two
  const oval = (kind, { box: [x, y, w, h], inside }) => `<svg class="nav-oval ${kind}" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="none" aria-hidden="true"><path d="${inside}"/></svg>`;
  const link = name => {
    const [x, y, w, h] = OVALS[name].box, [X, Y, W, H] = TALL[name].box, [x0, y0, wide, high] = TALL_BOX, part = v => (v * 100).toFixed(2) + '%';
    return `
        <li style="--x:${x};--y:${y};--w:${w};--h:${h};--left:${part((X - x0) / wide)};--top:${part((Y - y0) / high)};--wide:${part(W / wide)};--high:${part(H / high)}">
          <a href="${PAGES[name]}">${name}</a>
          ${oval('wide', OVALS[name])}
          ${oval('tall', TALL[name])}
        </li>`;
  };

  document.body.insertAdjacentHTML('afterbegin', `
  <nav class="site-nav">
    <div class="nav-bark"><i class="nav-night"></i><i class="nav-day"></i></div>
    <a class="nav-brand" href="/">Adelina Mazilu</a>
    <div class="nav-shape">
      <div class="nav-carved nav-night"></div>
      <div class="nav-carved nav-day"></div>
      <ul>${Object.keys(PAGES).map(link).join('')}
      </ul>
    </div>
    <button class="nav-hamburger" id="navHamburger" aria-label="Menu" aria-expanded="false">
      <span></span><span></span><span></span>
    </button>
    <label class="theme-toggle" title="Toggle light/dark mode">
      <input type="checkbox" id="theme-toggle-cb" aria-label="Light mode">
      <div class="theme-toggle-track" id="theme-track">
        <div class="theme-toggle-thumb"></div>
      </div>
    </label>
  </nav>

  <div class="nav-mobile-menu" id="navMobileMenu" aria-hidden="true"><i class="nav-night"></i><i class="nav-day"></i></div>
`);

  // Pages that are too short to scroll have no scroll bar. The room that it takes on all others stays free there too (--scroll-bar), so that the navbar lies in exactly the same place on every page.
  // probe: a strip that nobody sees. It is as wide as the page and gets another width whenever the scroll bar comes or goes; the box in it says how wide a scroll bar is
  const page = document.documentElement, probe = document.createElement('div');
  probe.style.cssText = 'position: fixed; left: 0; right: 0; top: -200px; visibility: hidden';
  probe.innerHTML = '<div style="width: 100px; height: 100px; overflow: scroll"><div></div></div>';
  const room = () => page.style.setProperty('--scroll-bar', innerWidth - page.clientWidth > 2 ? '0px' : 100 - probe.firstChild.firstChild.getBoundingClientRect().width + 'px');
  document.querySelector('.site-nav').append(probe); room(); new ResizeObserver(room).observe(probe);

  // The menu on phones: the button (/scripts.js) opens it, and then the drawing stands on the trunk, in front of the page. Meanwhile the page behind it does not scroll.
  // The Esc key closes it too, and it is closed again when somebody comes back to this page
  const button = document.getElementById('navHamburger'), isOpen = () => button.classList.contains('open'), close = () => { if (isOpen()) button.click(); };
  new MutationObserver(() => { button.setAttribute('aria-expanded', isOpen()); page.classList.add('menu-used'); page.classList.toggle('menu-open', isOpen()); }).observe(button, { attributeFilter: ['class'] });
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  addEventListener('pageshow', e => { if (e.persisted) close(); });

  // once the page is there, the other pictures are fetched, too: the ones for the other light, and on phones the trunk of the menu, so that it is there at the first tap (ready: blog_navbar.css)
  addEventListener('load', () => requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector('.site-nav').classList.add('ready'))));
}
