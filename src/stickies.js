// Sticky notes on the tank. Click one to write, drag it anywhere, and peel it off with the X.
// They are remembered in this browser only, so each visitor has their own.
(() => {
  const { clamp } = Tank;
  const KEY = 'digital-fish-tank-stickies', LONGEST = 140;
  // What a first visit starts with. x and y are the middle of the note, as a share of the window.
  const STARTER = [{ text: 'Do not tap glass.\nGary is sensitive.', x: 0.14, y: 0.68, tilt: -4 }];

  // The old school view's box, typed in a square of 150 by 150. Its color comes from the style sheet.
  const row = (ch, n, from, step, at) => Array.from({ length: n }, (_, i) => `<text x="${at ?? from + i * step}" y="${at === undefined ? '' : from + i * step}">${ch}</text>`);
  const flat = (y) => row('-', 15, 12, 9).join('').replaceAll('y=""', `y="${y}"`);
  const BOX = `<svg viewBox="0 0 150 150" aria-hidden="true">${flat(6)}${flat(144)}${row('|', 11, 17, 11.6, 5).join('')}${row('|', 11, 17, 11.6, 145).join('')}${[[5, 6], [145, 6], [5, 144], [145, 144]].map(([x, y]) => `<text x="${x}" y="${y}">+</text>`).join('')}</svg>`;

  Tank.buildStickies = ({ layer, button }) => {
    let size = 150, notes = []; // the last note is on top
    const read = () => {
      try {
        const kept = JSON.parse(localStorage.getItem(KEY));
        if (Array.isArray(kept)) return kept.filter((n) => n && typeof n.text === 'string' && [n.x, n.y, n.tilt].every(Number.isFinite));
      } catch { /* storage is off, or unreadable */ }
      return STARTER;
    };
    const save = () => {
      try { localStorage.setItem(KEY, JSON.stringify(notes.map(({ text, x, y, tilt }) => ({ text, x, y, tilt })))); } catch { /* still works, just not remembered */ }
    };

    // Keeps the whole note in the window, however small the window gets.
    const inside = (v, room) => clamp(v, Math.min(0.5, size / 2 / room), Math.max(0.5, 1 - size / 2 / room));
    const place = (n) => {
      n.card.style.left = `${inside(n.x, innerWidth) * innerWidth - size / 2}px`;
      n.card.style.top = `${inside(n.y, innerHeight) * innerHeight - size / 2}px`;
    };
    // Writes as large as the words allow.
    const fitWords = ({ words }) => {
      for (let px = size * 0.18; ; px -= 1) {
        words.style.fontSize = `${Math.max(px, 10)}px`;
        if (px <= 10 || words.scrollHeight <= words.clientHeight) break;
      }
    };
    const fit = () => {
      size = Math.round(150 * clamp(Math.min(innerWidth, innerHeight * 1.3) / 900, 0.8, 1.6));
      layer.style.setProperty('--size', `${size}px`);
      for (const n of notes) { place(n); fitWords(n); }
    };
    const stack = () => notes.forEach((n, i) => { n.card.style.zIndex = i; });

    const peel = (n) => {
      notes = notes.filter((m) => m !== n);
      save();
      n.card.inert = true;
      const gone = () => n.card.remove();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return gone();
      n.card.animate([{}, { transform: 'translate(10%, -14%) rotate(14deg)', opacity: 1, offset: 0.35 }, { transform: 'translate(30%, 130%) rotate(38deg)', opacity: 0 }], { duration: 520, easing: 'ease-in' }).onfinish = gone;
    };

    const stick = ({ text, x, y, tilt }) => {
      const card = document.createElement('div'), words = document.createElement('textarea'), off = document.createElement('button');
      const n = { text: text.slice(0, LONGEST), x, y, tilt, card, words };
      card.className = 'sticky';
      card.innerHTML = BOX;
      card.style.setProperty('--tilt', `${tilt}deg`);
      Object.assign(words, { value: n.text, maxLength: LONGEST, placeholder: 'Write on me', spellcheck: false });
      words.setAttribute('aria-label', 'Sticky note');
      off.className = 'peel'; off.textContent = '\u00d7'; off.title = 'Peel it off';
      off.setAttribute('aria-label', 'Peel off this sticky');
      card.append(words, off);
      layer.append(card);
      notes.push(n);

      words.addEventListener('input', () => { n.text = words.value; fitWords(n); save(); });
      words.addEventListener('blur', () => { words.scrollTop = 0; });
      words.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); words.blur(); } });
      off.addEventListener('click', (e) => { peel(n); if (!e.detail) button.focus(); }); // detail is 0 from the keyboard

      // A press that moves is a drag; one that doesn't is a click, to write. While you write, drag by the top edge.
      let grip = null, moved = false;
      card.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || !e.isPrimary || e.target === words || e.target === off) return;
        notes.push(notes.splice(notes.indexOf(n), 1)[0]);
        stack();
        grip = { px: e.clientX, py: e.clientY, x: inside(n.x, innerWidth), y: inside(n.y, innerHeight) };
        moved = false;
        card.setPointerCapture(e.pointerId);
      });
      card.addEventListener('mousedown', (e) => { if (e.target !== words) e.preventDefault(); }); // keeps your place in the text
      card.addEventListener('pointermove', (e) => {
        if (!grip) return;
        const dx = e.clientX - grip.px, dy = e.clientY - grip.py;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true;
        card.classList.add('held');
        n.x = inside(grip.x + dx / innerWidth, innerWidth);
        n.y = inside(grip.y + dy / innerHeight, innerHeight);
        place(n);
      });
      card.addEventListener('lostpointercapture', () => { grip = null; card.classList.remove('held'); save(); });
      card.addEventListener('click', (e) => { if (!moved && e.target !== off) words.focus({ preventScroll: true }); });
      return n;
    };

    button.addEventListener('click', () => {
      const by = (v) => (Math.random() - 0.5) * v;
      const n = stick({ text: '', x: 0.45 + by(0.2), y: 0.4 + by(0.2), tilt: Math.round(by(12)) });
      stack(); place(n); fitWords(n); save();
      n.words.focus({ preventScroll: true });
      Tank.usage.did('Sticky added');
    });

    read().forEach(stick);
    stack();
    fit();
    addEventListener('resize', fit);
    document.fonts?.ready.then(fit); // the handwriting may arrive after the first fit
    return { fit };
  };
})();
