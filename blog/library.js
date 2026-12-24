/* library.js: small extras for the bookcase on /blog/

   The page also works without this file (the books are ordinary links).
   As soon as the 3D room is ready (library/room/room.js) the room takes over and only the card from here stays in use.
   Until then, and on devices that cannot show the room, this file adds:
   - the catalogue card with title, volume and date when you point at a book
     (on a phone: the first tap shows the card, the second one opens the book)
   - the book sliding out of the row, and the soft change between day and night.
     Those extra pictures are fetched after the page itself is on screen. */

(function () {
  const scene   = document.getElementById('scene');
  const library = scene.parentElement;
  const books   = Array.from(scene.querySelectorAll('.book'));
  let current = null, pointer = 'mouse', where = null;
  const live = () => library.classList.contains('live');         // the 3D room has taken over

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

  function show(book, rect) {
    if (current && current !== book) current.classList.remove('open');
    current = book;
    book.classList.add('open');
    card.classList.remove('hint');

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

    where = rect || (() => {
      const box = library.getBoundingClientRect(), b = book.getBoundingClientRect();
      return { left: b.left - box.left, top: b.top - box.top, right: b.right - box.left, bottom: b.bottom - box.top };
    });
    follow();
    card.classList.add('show');
  }

  /* a card about the globe, the hourglass ... (only in the 3D room) */
  function say(title, lines, rect) {
    if (current) current.classList.remove('open');
    current = null;
    const foot = line('div', 'card-foot', '');
    lines.forEach(text => foot.append(line('span', '', text)));
    card.replaceChildren(line('p', 'card-title', title), foot);
    card.removeAttribute('href');
    card.classList.add('hint');
    where = rect;
    follow();
    card.classList.add('show');
  }

  /* next to the book, where there is more room, and never outside the window */
  function follow() {
    const b = where && where();
    if (!b) return;
    const W = library.clientWidth, H = library.clientHeight, w = card.offsetWidth, h = card.offsetHeight, gap = 12;
    const left = Math.max(gap, Math.min(W - w - gap, (b.left + b.right) / 2 - w / 2));
    const top  = b.top < H - b.bottom ? b.bottom + gap : b.top - h - gap;
    card.style.transform = 'translate(' + Math.round(left) + 'px,' + Math.round(Math.max(gap, Math.min(H - h - gap, top))) + 'px)';
  }

  function hide() {
    if (current) current.classList.remove('open');
    current = where = null;
    card.classList.remove('show');
  }
  window.libraryCard = { show, say, hide, follow };                // for the 3D room

  /* ── POINTING, TAPPING, KEYBOARD ── */
  document.addEventListener('pointerdown', e => {
    pointer = e.pointerType;
    if (!live() && !e.target.closest('.book, .card')) hide();
  });
  books.forEach(book => {
    if (!book.hasAttribute('href')) {                // not published yet: still reachable, but goes nowhere
      book.setAttribute('role', 'link');
      book.setAttribute('aria-disabled', 'true');
      book.tabIndex = 0;
      book.appendChild(line('span', 'only-read-aloud', book.dataset.note || 'Coming soon'));
    }
    book.addEventListener('pointerenter', e => { if (!live() && e.pointerType === 'mouse') show(book); });
    book.addEventListener('pointerleave', e => { if (!live() && e.pointerType === 'mouse') hide(); });
    book.addEventListener('focus', () => { if (!live() && book.matches(':focus-visible')) show(book); });
    book.addEventListener('blur', () => { if (!live() && pointer === 'mouse') hide(); });
    book.addEventListener('click', e => {
      if (!live() && pointer !== 'mouse' && e.detail > 0 && current !== book) { e.preventDefault(); show(book); }
    });
  });
  document.addEventListener('keydown', e => { pointer = 'mouse'; if (e.key === 'Escape' && !live()) hide(); });
  window.addEventListener('resize', hide);
  window.addEventListener('pageshow', hide);         // coming back from a post

  /* ── THE REST OF THE PICTURES, once the page is on screen ──
     not needed when the 3D room opens, so it gets a few seconds' head start */
  let settled = false;
  function settle() {
    if (settled || live()) return;
    settled = true;
    const light = document.documentElement.dataset.theme === 'light';
    const url   = getComputedStyle(scene).getPropertyValue(light ? '--sheet-day' : '--sheet-night').match(/url\(["']?([^"')]+)/);
    const done  = () => scene.classList.add('settled');
    if (!url) return done();
    const img = new Image();
    img.onload = img.onerror = done;
    img.src = url[1];
  }
  window.addEventListener('library-stays-a-picture', settle);
  window.addEventListener('load', () => setTimeout(settle, 5000));
})();
