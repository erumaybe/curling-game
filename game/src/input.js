// Mouse and keyboard. Aiming is a drag from the hack: the line runs to the cursor, its direction
// is the direction of the throw and its length is the weight. Every control also has a key.

const input = {
  mouseX: 0,
  mouseY: 0,
  mouseDown: false,
  sweepKey: false,
  dragging: false,
  dragMoved: false,
  keys: new Set(),
  aim: { x: 126, y: 0, curl: 1 },
  aimTouched: false, // has the person moved the aim since the turn began?
  maxReach: AIM.maxReach, // the heaviest weight of the player picked to throw
};

// Past the back line the aim runs up the hit weights, so the last few feet cover all of them.
function aimXToReach(x) {
  if (x <= SHEET.backX) return Math.max(AIM.minReach, x);
  return Math.min(AIM.maxReach, SHEET.backX + (x - SHEET.backX) * 17);
}

function reachToAimX(reach) {
  return reach <= SHEET.backX ? reach : SHEET.backX + (reach - SHEET.backX) / 17;
}

function aimToShot(aim) {
  return { angle: Math.atan2(aim.y, Math.min(aim.x, SHEET.teeX)), reach: aimXToReach(aim.x), curl: aim.curl };
}

function setAimPoint(x, y) {
  input.aim.x = clamp(x, AIM.minReach, reachToAimX(input.maxReach));
  input.aim.y = clamp(y, -AIM.maxOffset, AIM.maxOffset);
}

// The aim point that gives a shot: the reverse of aimToShot.
function aimAtShot(shot) {
  const x = reachToAimX(shot.reach);
  setAimPoint(x, Math.tan(shot.angle) * Math.min(x, SHEET.teeX));
  input.aim.curl = shot.curl;
}

function pointInBox(x, y, box) {
  return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
}

function rinkPointAt(x, y) {
  if (pointInBox(x, y, VIEW.rink)) return screenToRink(x, y);
  if (pointInBox(x, y, VIEW.strip)) return stripToRink(x, y);
  return null;
}

function followDrag() {
  const point = rinkPointAt(input.mouseX, input.mouseY);
  if (!point || point.x <= 20) return;
  setAimPoint(point.x, point.y);
  input.aimTouched = true;
}

function attachInput(canvas, actions) {
  const trackMouse = (event) => {
    const box = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - box.left) / box.width) * VIEW.width;
    input.mouseY = ((event.clientY - box.top) / box.height) * VIEW.height;
  };

  canvas.addEventListener('mousedown', (event) => {
    trackMouse(event);
    wakeSound();
    if (event.button !== 0) return;
    input.mouseDown = true;
    if (actions.pressButton(input.mouseX, input.mouseY)) {
      input.mouseDown = false;
      return;
    }
    if (actions.canAim() && rinkPointAt(input.mouseX, input.mouseY)) {
      input.dragging = true;
      input.dragMoved = false;
      followDrag();
    }
  });

  window.addEventListener('mousemove', (event) => {
    trackMouse(event);
    if (!input.dragging) return;
    input.dragMoved = true;
    followDrag();
  });

  window.addEventListener('mouseup', (event) => {
    trackMouse(event);
    if (event.button !== 0) return;
    const thrown = input.dragging && input.dragMoved && rinkPointAt(input.mouseX, input.mouseY);
    input.mouseDown = false;
    input.dragging = false;
    if (thrown && actions.canAim()) actions.throwStone();
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    input.dragging = false;
  });

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === ' ' || key.startsWith('Arrow')) event.preventDefault();
    if (key === ' ') input.sweepKey = true;
    input.keys.add(key);
    if (event.repeat) return;
    wakeSound();
    if (key === 'q') actions.pickCurl(-1);
    if (key === 'e') actions.pickCurl(1);
    actions.pressKey(key);
    if (key === 'm') toggleMute();
    if (key === 'f') actions.toggleFast();
    if (key === 'Escape') input.dragging = false;
    if (key === 'Enter') actions.confirm();
    if (key === ' ') actions.space();
  });

  window.addEventListener('keyup', (event) => {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === ' ') input.sweepKey = false;
    input.keys.delete(key);
  });

  window.addEventListener('blur', () => {
    input.keys.clear();
    input.sweepKey = false;
    input.mouseDown = false;
    input.dragging = false;
  });
}

function moveAimWithKeys(dt) {
  if (input.dragging) return;
  const fine = input.keys.has('Shift') ? 0.25 : 1;
  const across = (input.keys.has('ArrowDown') ? 1 : 0) - (input.keys.has('ArrowUp') ? 1 : 0);
  const along = (input.keys.has('ArrowRight') ? 1 : 0) - (input.keys.has('ArrowLeft') ? 1 : 0);
  if (!across && !along) return;
  input.aimTouched = true;
  setAimPoint(input.aim.x + along * dt * 5 * fine, input.aim.y + across * dt * 3 * fine);
}

function wantsSweep() {
  return input.sweepKey || input.mouseDown;
}
