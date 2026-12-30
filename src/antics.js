// What happens when you play with a border: the Windows 95 messages, the channel knob and the washing machine.
(() => {
  const MESSAGES = [
    'This tank cannot be closed because there are still fish in it.',
    'Bubbles has performed an illegal operation and will be fed.',
    'Not enough water. Please insert Tank Disk 2.',
    'Keyboard not found. Press any fin to continue.',
    'Goldfish has stopped responding. It forgot the question.',
    'Your fish have been resting. Click OK to rest too.',
    'It is now safe to stare at your fish tank.',
  ];
  const WASH = [0, 0.55, 1.5, 3.6]; // off, delicates, normal, spin: how fast the fish go round, in radians a second

  Tank.buildAntics = ({ feed, nextChannel, busy }) => {
    const $ = (id) => document.getElementById(id), body = document.body;
    const popup = $('popup');
    let next = 0, timer, turns = 0, from = null;
    const showing = () => body.dataset.border === 'win95' && !body.classList.contains('old-school');
    const close = () => { clearTimeout(timer); popup.hidden = true; from?.focus({ preventScroll: true }); from = null; };
    const say = (asked) => {
      $('popup-text').textContent = MESSAGES[next++ % MESSAGES.length];
      popup.hidden = false;
      Tank.sound.act('popup');
      clearTimeout(timer);
      if (asked) { from = document.activeElement; $('popup-ok').focus({ preventScroll: true }); } else timer = setTimeout(close, 20000); // one nobody asked for goes away again
    };
    $('popup-ok').addEventListener('click', () => { close(); feed(); });
    $('popup-close').addEventListener('click', close);
    popup.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    setInterval(() => { if (showing() && popup.hidden && !busy() && !document.hidden) say(false); }, 100000);

    const wash = (setting) => {
      Tank.washing = setting;
      Tank.spin = WASH[setting];
      body.classList.toggle('shaking', setting === 3);
    };
    const ACTS = {
      feed() { feed(); Tank.sound.act('feed'); },
      popup: () => say(true),
      channel() { nextChannel(); Tank.sound.act('channel'); Tank.turnDial('channel', ++turns * 30); },
      wash() { wash((Tank.washing + 1) % WASH.length); washed++; Tank.turnDial('wash', washed * 90); Tank.sound.act('wash', Tank.washing); },
      changed() { popup.hidden = true; clearTimeout(timer); wash(0); washed = 0; Tank.turnDial('wash', 0); Tank.sound.changeBorder(); }, // a different border
    };
    let washed = 0;
    Tank.act = (name) => ACTS[name]();
    wash(0);
  };
})();
