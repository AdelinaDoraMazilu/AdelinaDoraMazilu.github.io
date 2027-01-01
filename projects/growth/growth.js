// ── FROM THE NUT TO THE LITTLE GINKGO ── the background of /projects/ and of the pages of the projects. Its look is in growth.css, in this folder
// /projects/         it follows the scrolling: at the top of the page the nut, at its end the little tree
// the project pages  it stands still, because people read there. How far it has grown is the number --grown in the <body> line of the page
{
  const FOREST = .2;          // the forest far behind glides so much of the way (growth.css has the same number, in --forest-high and .growth-far)
  const SOFT = 110;           // how softly the strip follows the scrolling, in thousandths of a second

  const pictures = '<i class="growth-far"></i><i class="growth-near"></i>', root = document.documentElement;
  document.body.insertAdjacentHTML('afterbegin', `<div class="growth" aria-hidden="true">${pictures}</div>`);
  const bar = document.querySelector('.nav-behind'), menu = document.getElementById('navMobileMenu');
  bar.innerHTML = menu.innerHTML = pictures;          // once more behind the navbar: what scrolls up disappears behind it. And in the phone menu, behind the drawing
  const near = document.querySelectorAll('.growth-near'), far = document.querySelectorAll('.growth-far'), behind = document.querySelectorAll('.growth, .nav-behind, .nav-mobile-menu');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');          // visitors who do not want movement: it stands still at the beginning
  const grown = getComputedStyle(document.body).getPropertyValue('--grown').trim(), still = grown !== '';
  let way = 0, end = 1, at = null, last = 0, runs = false;

  const goal = () => Math.min(1, Math.max(0, still ? parseFloat(grown) || 0 : calm.matches ? 0 : scrollY / end));          // 0 the nut .. 1 the little tree
  const step = now => {
    const to = goal(), time = Math.max(0, now - last); last = now;
    at = at === null || Math.abs(to - at) * way < .3 ? to : at + (to - at) * (1 - Math.exp(-time / SOFT));
    runs = at !== to;
    const x = runs ? at * way : Math.round(to * way * devicePixelRatio) / devicePixelRatio;          // at rest on whole pixels: sharper
    near.forEach(e => e.style.transform = `translate3d(${-x}px,0,0)`);
    far.forEach(e => e.style.transform = `translate3d(${-x * FOREST}px,0,0)`);
    if (runs) requestAnimationFrame(step);
  };
  const wake = () => { if (!runs) { runs = true; last = performance.now(); requestAnimationFrame(step); } };
  const all = () => root.classList.add('growth-all');          // from now on also the second piece of the strip is fetched
  const measure = () => {
    way = Math.max(0, near[0].offsetWidth - innerWidth); end = Math.max(1, root.scrollHeight - innerHeight);
    if (goal() * way + innerWidth > near[0].offsetWidth * .6) all();          // the window already shows some of the second piece
    behind.forEach(e => e.style.setProperty('--grown', goal()));          // the tiny picture, seen until the others are there, shows the same place
    wake();
  };

  if (!still) {
    addEventListener('scroll', wake, { passive: true });
    addEventListener('scroll', all, { passive: true, once: true });
    addEventListener('load', () => requestAnimationFrame(() => requestAnimationFrame(all)));
  }
  addEventListener('load', measure);
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.body);
  new MutationObserver(measure).observe(root, { attributeFilter: ['data-theme'] });          // the light/dark switch
  new MutationObserver(measure).observe(menu, { attributeFilter: ['class'] });          // the phone menu is opened
}
