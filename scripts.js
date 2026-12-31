// ── NAVBAR ──
// Every section has its own navbar (links in a .js file, design in a .css file):
//   /homepage_navbar   /projects/projects_navbar     /CurriculumVitae/cv_navbar
//   /blog/blog_navbar  /resources/resources_navbar   /ttdil/ttdil_navbar
//   /AdelinaMazilu/AdelinaMazilu_navbar (the page behind the name "Adelina Mazilu")
// This file only has what they all do: highlighting the open page, the phone menu
// and the light/dark switch. A navbar may leave any of these parts out.


// ── FOOTER INJECT ──
const footerHTML = `
  <footer class="footer">
    &copy; Adelina Mazilu. All rights reserved.
  </footer>
`;
document.body.insertAdjacentHTML('beforeend', footerHTML);

document.addEventListener('DOMContentLoaded', () => {

  // ── NAV HIGHLIGHT ──
  const links     = document.querySelectorAll('.site-nav a:not(.nav-brand)');
  const highlight = document.getElementById('navHighlight');
  const ul        = document.querySelector('.site-nav ul');

  links.forEach(a => {
    const path    = new URL(a.href).pathname;
    const here    = location.pathname;
    const isHome  = (here === '/' || here === '/index.html') && a.getAttribute('href') === '/index.html';
    const isMatch = here.startsWith(path) && a.getAttribute('href') !== '/index.html';

    if (isHome || isMatch) {
      a.classList.add('active');
      if (highlight && ul) {
        const ulRect = ul.getBoundingClientRect();
        const aRect  = a.getBoundingClientRect();
        highlight.style.left  = (aRect.left - ulRect.left) + 'px';
        highlight.style.width = aRect.width + 'px';
      }
    }
  });

  // ── MOBILE NAV HIGHLIGHT ──
  const mobileLinks = document.querySelectorAll('.nav-mobile-links a');

  mobileLinks.forEach(a => {
    const path    = new URL(a.href).pathname;
    const here    = location.pathname;
    const isHome  = (here === '/' || here === '/index.html') && a.getAttribute('href') === '/index.html';
    const isMatch = here.startsWith(path) && a.getAttribute('href') !== '/index.html';
    if (isHome || isMatch) a.classList.add('active');
  });

  // ── HAMBURGER MENU ──
  const hamburger  = document.getElementById('navHamburger');
  const mobileMenu = document.getElementById('navMobileMenu');

  if (hamburger && mobileMenu) hamburger.addEventListener('click', () => {
    mobileMenu.classList.toggle('open');
    hamburger.classList.toggle('open');
  });

  // ── THEME TOGGLE ──
  (function () {
    const html   = document.documentElement;
    const cbs    = [document.getElementById('theme-toggle-cb')];
    const tracks = [document.getElementById('theme-track')];

    if (localStorage.getItem('theme') === 'light') applyLight(true);

    cbs.forEach(cb => {
      if (cb) cb.addEventListener('change', () => applyLight(cb.checked));
    });

    function applyLight(isLight) {
      html.setAttribute('data-theme', isLight ? 'light' : 'dark');
      cbs.forEach(cb     => { if (cb)    cb.checked = isLight; });
      tracks.forEach(track => { if (track) track.classList.toggle('checked', isLight); });
      localStorage.setItem('theme', isLight ? 'light' : 'dark');

      // Swap moon image based on theme
      const moonImg = document.querySelector('.flip-back img');
      if (moonImg) {
        moonImg.src = isLight ? moonImg.dataset.srcLight : moonImg.dataset.srcDark;
      }
}
  })();

});