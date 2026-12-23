/* library.js: small extras for the bookcase on /blog/

   The page also works without this file (the books are ordinary links).
   It adds:
   - the catalogue card with title, volume and date when you point at a book
     (on a phone: the first tap shows the card, the second one opens the book)
   - the book sliding out of the row, and the soft change between day and night.
     Those extra pictures are fetched after the page itself is on screen. */

(function () {
  const scene   = document.getElementById('scene');
  const library = scene.parentElement;
  const books   = Array.from(scene.querySelectorAll('.book'));
  let current = null, pointer = 'mouse';

  /* ── THE CARD ── */
  const card = document.createElement('a');
  card.className = 'card';
  card.tabIndex = -1;
  card.setAttribute('aria-hidden', 'true');          // everything on it is already read aloud from the book itself
  library.appendChild(card);

  function line(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    el.textContent = text;
    return el;
  }

  function show(book) {
    if (current && current !== book) current.classList.remove('open');
    current = book;
    book.classList.add('open');

    const series = book.closest('.series');
    const kind   = ['philosophy', 'website', 'society'].find(k => series.classList.contains(k)) || '';
    const link   = book.getAttribute('href');
    const foot   = line('p', 'card-foot', '');
    if (link) foot.append(line('span', '', book.querySelector('.book-date').textContent), line('b', '', 'Read'));
    else      foot.append(line('b', '', book.dataset.note || 'Coming soon'));
    card.replaceChildren(
      line('p', 'card-series', series.getAttribute('aria-label') + ' · Volume ' + book.dataset.volume),
      line('p', 'card-title ' + kind, book.querySelector('.book-title').textContent),
      foot
    );
    if (link) card.href = link; else card.removeAttribute('href');

    // next to the book, where there is more room, and never outside the window
    const box = library.getBoundingClientRect(), b = book.getBoundingClientRect();
    const w = card.offsetWidth, h = card.offsetHeight, gap = 12;
    const left  = Math.max(gap, Math.min(box.width - w - gap, b.left - box.left + b.width / 2 - w / 2));
    const below = b.top - box.top < box.bottom - b.bottom;
    const top   = below ? b.bottom - box.top + gap : b.top - box.top - h - gap;
    card.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(Math.max(gap, Math.min(box.height - h - gap, top))) + 'px)';
    card.classList.add('show');
  }

  function hide() {
    if (current) current.classList.remove('open');
    current = null;
    card.classList.remove('show');
  }

  /* ── POINTING, TAPPING, KEYBOARD ── */
  document.addEventListener('pointerdown', e => {
    pointer = e.pointerType;
    if (!e.target.closest('.book, .card')) hide();
  });
  books.forEach(book => {
    if (!book.hasAttribute('href')) {                // not published yet: still reachable, but goes nowhere
      book.setAttribute('role', 'link');
      book.setAttribute('aria-disabled', 'true');
      book.tabIndex = 0;
      book.appendChild(line('span', 'only-read-aloud', book.dataset.note || 'Coming soon'));
    }
    book.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(book); });
    book.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); });
    book.addEventListener('focus', () => { if (book.matches(':focus-visible')) show(book); });
    book.addEventListener('blur', () => { if (pointer === 'mouse') hide(); });
    book.addEventListener('click', e => {
      if (pointer !== 'mouse' && e.detail > 0 && current !== book) { e.preventDefault(); show(book); }
    });
  });
  document.addEventListener('keydown', e => { pointer = 'mouse'; if (e.key === 'Escape') hide(); });
  window.addEventListener('resize', hide);
  window.addEventListener('pageshow', hide);         // coming back from a post

  /* ── THE REST OF THE PICTURES, once the page is on screen ── */
  function settle() {
    const light = document.documentElement.dataset.theme === 'light';
    const url   = getComputedStyle(scene).getPropertyValue(light ? '--sheet-day' : '--sheet-night').match(/url\(["']?([^"')]+)/);
    const done  = () => scene.classList.add('settled');
    if (!url) return done();
    const img = new Image();
    img.onload = img.onerror = done;
    img.src = url[1];
  }
  const later = () => 'requestIdleCallback' in window ? requestIdleCallback(settle, { timeout: 1500 }) : setTimeout(settle, 300);
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later);
})();
