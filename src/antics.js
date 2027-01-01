// What happens when you play with a border: the Windows 95 messages, the channel knob and the washing machine.
(() => {
  // In the order they pile up, so the last one is on top. Each is a window's title and what it says.
  const MESSAGES = [
    ['FISH.EXE', 'This tank cannot be closed because there are still fish in it.'],
    ['FISH.EXE', 'Bubbles has performed an illegal operation and will be fed.'],
    ['Setup', 'Not enough water. Please insert Tank Disk 2.'],
    ['BIOS', 'Keyboard not found. Press any fin to continue.'],
    ['GOLDFISH.EXE', 'Goldfish has stopped responding. It forgot the question.'],
    ['GULP32.DLL', 'A required file, GULP32.DLL, was not found. Someone ate it.'],
    ['Debug Assertion Failed!', 'Expression: fish != NULL\nFile: tank.cpp, Line: 1997'],
    ['FISH.EXE', 'The water at 0x0000F15H could not be "read". It is wet.'],
    ['Plug and Play', 'New hardware found: Snail.\nSearching for a driver. This may take the snail a while.'],
    ['Visual Sea++', '0 errors, 4,096 warnings. Ship it.'],
    ['Printer', 'PC LOAD FLAKES'],
    ['Dr. Waterson', 'An error has occurred while showing the last error.'],
    ['Dial-Up Networking', 'You have been disconnected. Someone picked up the clam.'],
    ['Recycle Bin', 'Are you sure you want to send Gary to the Recycle Bin? Gary can see this.'],
    ['FISH.EXE', 'Stack overflow. Please remove some rocks.'],
    ['Low Resources', 'Your tank is low on memory. So are the goldfish.'],
    ['Catastrophic Failure', 'Everything is fine.'],
    ['FISH.EXE', 'Your fish have been resting. Click OK to rest too.'],
    ['Tank Tip of the Day', 'Did you know? You can close a window by clicking OK. Good luck.'],
    ['Error', 'Too many errors. Click OK to see the errors.'],
  ];
  Tank.POPUP_SECONDS = 3; // how long each window stays in front before it closes by itself: 20 windows take a minute
  Tank.popupSeconds = Tank.POPUP_SECONDS; // what the visitor picked in the Tank panel; 0 means until they click
  Tank.popupCount = MESSAGES.length;
  const WASH = [0, 0.55, 1.5, 3.6]; // off, delicates, normal, spin: how fast the fish go round, in radians a second

  Tank.buildAntics = ({ feed, nextChannel, busy }) => {
    const $ = (id) => document.getElementById(id), body = document.body;
    const popups = $('popups');
    let next = 0, timer, leaving, piling = false, turns = 0, from = null;
    const showing = () => body.dataset.border === 'win95' && !body.classList.contains('old-school');
    const clear = () => { clearTimeout(timer); clearTimeout(leaving); piling = false; popups.replaceChildren(); };
    const focusTop = () => popups.lastElementChild?.querySelector('.ok').focus({ preventScroll: true });
    const close = (win, asked = true) => {
      const held = asked || win.contains(document.activeElement); // one that leaves by itself won't interrupt what you're doing
      win.remove();
      countdown();
      if (popups.childElementCount) { if (held) focusTop(); return; } // on to the next one
      if (held) from?.focus({ preventScroll: true });
      from = null;
    };
    // Left alone, the pile clears itself from the front, so every message gets its turn. A click starts the wait again.
    const countdown = () => {
      clearTimeout(leaving);
      if (Tank.popupSeconds && !piling && popups.childElementCount) leaving = setTimeout(() => close(popups.lastElementChild, false), Tank.popupSeconds * 1000);
    };
    // Puts up one window, in the middle or at a spot of its own.
    const open = ([title, text], spot) => {
      const win = document.createElement('div');
      win.className = 'popup';
      win.setAttribute('role', 'alertdialog');
      win.setAttribute('aria-label', `${title}: ${text}`);
      win.innerHTML = '<div class="title"><span></span><button class="x" aria-label="Close">&times;</button></div><p><span class="icon" aria-hidden="true">!</span><span class="text"></span></p><button class="ok">OK</button>';
      win.querySelector('.title span').textContent = title;
      win.querySelector('.text').textContent = text;
      win.querySelector('.ok').addEventListener('click', () => { close(win); feed(); });
      win.querySelector('.x').addEventListener('click', () => close(win));
      win.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(win); });
      popups.append(win);
      const { x, y } = spot || { x: (innerWidth - win.offsetWidth) / 2, y: (innerHeight - win.offsetHeight) / 2 };
      win.style.left = `${x}px`; win.style.top = `${y}px`;
      return win;
    };
    // Where the windows go: down and to the right, starting again at the top when they run out of room.
    const cascade = (count) => {
      const STEP = 27, wide = Math.min(380, innerWidth - 32), high = 210, top = 44, bottom = 76; // clear of the title bar and the buttons
      const rows = Math.min(count, Math.max(1, Math.floor((innerHeight - top - bottom - high) / STEP) + 1)), runs = Math.ceil(count / rows);
      const room = innerWidth - wide - 32, over = Math.min(STEP * 3, room / (rows + runs)), across = Math.min(STEP, room / (rows + runs));
      const left = (innerWidth - wide - across * (rows - 1) - over * (runs - 1)) / 2;
      return Array.from({ length: count }, (_, i) => ({ x: left + (i % rows) * across + Math.floor(i / rows) * over, y: top + (i % rows) * STEP }));
    };
    // You tried to close the tank. It takes this badly.
    const spam = () => {
      clear();
      from ||= document.activeElement;
      const spots = cascade(MESSAGES.length), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
      piling = true;
      const add = (i) => {
        const last = i === MESSAGES.length - 1;
        open(MESSAGES[i], spots[i]);
        focusTop();
        if (!calm || last) Tank.sound.act('popup', !last);
        if (last) { piling = false; countdown(); return; }
        if (calm) add(i + 1); else timer = setTimeout(add, i < 3 ? 260 - i * 60 : 85, i + 1); // slowly, then all at once
      };
      add(0);
    };
    // Now and then one turns up by itself, and goes away again if nobody minds it.
    setInterval(() => {
      if (!showing() || popups.childElementCount || busy() || document.hidden) return;
      const win = open(MESSAGES[next++ % MESSAGES.length]);
      Tank.sound.act('popup');
      timer = setTimeout(() => { if (win.isConnected && Tank.popupSeconds) close(win, false); }, 20000);
    }, 100000);

    const wash = (setting) => {
      Tank.washing = setting;
      Tank.spin = WASH[setting];
      body.classList.toggle('shaking', setting === 3);
    };
    const ACTS = {
      feed() { feed(); Tank.sound.act('feed'); },
      popup: spam,
      popupTiming: () => countdown(), // it was just changed
      channel() { nextChannel(); Tank.sound.act('channel'); Tank.turnDial('channel', ++turns * 30); },
      wash() { wash((Tank.washing + 1) % WASH.length); washed++; Tank.turnDial('wash', washed * 90); Tank.sound.act('wash', Tank.washing); },
      // The pinball machine. Its game is in src/pinball.js.
      plunge: (down) => Tank.pinball.plunge(down),
      flipLeft: (down) => Tank.pinball.hold(0, down),
      flipRight: (down) => Tank.pinball.hold(1, down),
      nudge: () => Tank.pinball.nudge(),
      changed() { clear(); Tank.pinball.reset(); from = null; wash(0); washed = 0; Tank.turnDial('wash', 0); Tank.sound.changeBorder(); }, // a different border
    };
    let washed = 0;
    Tank.act = (name, how) => ACTS[name](how);
    wash(0);
  };
})();
