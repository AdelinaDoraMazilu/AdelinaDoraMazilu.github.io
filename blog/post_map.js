/* post_map.js
   Builds the "Post map" side navigation for a blog post.

   How it works:
   - Reads every h2 (= Heading 1) and h3 (= Heading 2) inside .post-body
     that has an id, and adds a link to it in #postMapList.
   - Highlights the section you are currently reading while you scroll.
   - Shows the post title (from .post-title) at the top of the map.
   - On small screens the map is a floating ☰ button that opens
     a panel; clicking a heading closes the panel again.

   To reuse on another post: copy the <aside class="post-map"> block from
   /blog/Living_in_society_I_Growing_to_be_a_woman_in_society/index.html and include this script.
*/

document.addEventListener('DOMContentLoaded', function () {
  const map     = document.getElementById('postMap');
  const list    = document.getElementById('postMapList');
  const toggle  = document.getElementById('postMapToggle');
  const body    = document.querySelector('.post-body');
  if (!map || !list || !body) return;

  /* ── TITLE (copied from the post's <h1>) — click to go back to the top ── */
  const mapTitle  = document.getElementById('postMapTitle');
  const postTitle = document.querySelector('.post-title');
  if (mapTitle && postTitle) {
    mapTitle.textContent = postTitle.textContent;
    mapTitle.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      map.classList.remove('open');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
    });
  }

  /* ── BUILD THE LIST ── */
  const headings = Array.from(body.querySelectorAll('h2[id], h3[id]'));
  const links = [];

  headings.forEach(function (h) {
    const li = document.createElement('li');
    li.className = h.tagName === 'H2' ? 'post-map-h1' : 'post-map-h2';

    const a = document.createElement('a');
    a.href = '#' + h.id;
    a.textContent = h.textContent;
    li.appendChild(a);
    list.appendChild(li);
    links.push(a);

    a.addEventListener('click', function () {
      map.classList.remove('open');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
    });
  });

  /* ── MOBILE TOGGLE ── */
  if (toggle) {
    toggle.addEventListener('click', function () {
      const open = map.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* Close the panel when clicking anywhere outside it */
  document.addEventListener('click', function (e) {
    if (map.classList.contains('open') && !map.contains(e.target)) {
      map.classList.remove('open');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
    }
  });

  /* ── HIGHLIGHT THE CURRENT SECTION ── */
  const BELOW = 60; // this many px below the navbar counts as "reading here"
  const bar = document.querySelector('.site-nav');

  function updateActive() {
    let current = -1;   // -1 = still in the intro, nothing highlighted
    const OFFSET = (bar ? bar.offsetHeight : 0) + BELOW;
    headings.forEach(function (h, i) {
      if (h.getBoundingClientRect().top - OFFSET <= 0) current = i;
    });
    /* At the very bottom of the page, highlight the last section */
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
      current = headings.length - 1;
    }
    links.forEach(function (a, i) {
      a.classList.toggle('active', i === current);
    });
  }

  let ticking = false;
  window.addEventListener('scroll', function () {
    if (!ticking) {
      window.requestAnimationFrame(function () { updateActive(); ticking = false; });
      ticking = true;
    }
  }, { passive: true });
  window.addEventListener('resize', updateActive);
  updateActive();
});
