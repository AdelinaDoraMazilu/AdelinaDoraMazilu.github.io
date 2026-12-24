// ── NAVBAR: RESOURCES ──
// Only for the resources page and all resource pages.
// Its design is in /resources/resources_navbar.css
// What it does (highlighting the open page, phone menu, light/dark switch) is in /scripts.js,
// which finds the parts by these names, so keep them: site-nav, nav-brand, nav-mobile-links,
// navHighlight, navHamburger, navMobileMenu, theme-toggle-cb, theme-track
document.body.insertAdjacentHTML('afterbegin', `
  <nav class="site-nav">
    <a class="nav-brand" href="/index.html">Adelina Mazilu</a>
    <ul>
      <div class="nav-highlight" id="navHighlight"></div>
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
      <input type="checkbox" id="theme-toggle-cb">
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
`);
