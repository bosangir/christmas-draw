const byId = id => document.getElementById(id);
const demo = !DRAW_ENDPOINT;
const storageId = demo ? 'christmas-draw-practice-2027' : 'christmas-draw:' + DRAW_ENDPOINT;

let giver = null;
let busy = false;
let refreshing = false;
let ready = false;
let view = { taken: [], drawn: [] };
// This device's secret keys. Only a device holding a pick's key can see that pick again.
// Keys from tabs opened before keys were kept for good are adopted here.
const keysId = storageId + ':keys';
const keys = JSON.parse(localStorage.getItem(keysId) || '[]');
const tabKey = sessionStorage.getItem(storageId + ':key');
if (tabKey && !keys.includes(tabKey)) keys.push(tabKey);
if (!keys.length) {
  keys.push(Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, '0')).join(''));
}
localStorage.setItem(keysId, JSON.stringify(keys));
const key = keys[0];

byId('demo').hidden = !demo;
byId('shared').hidden = demo;

const radios = people.map((name, index) => {
  const label = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'radio';
  input.name = 'giver';
  input.value = index;
  input.addEventListener('change', () => {
    giver = index;
    sessionStorage.setItem(storageId + ':giver', index);
    view.pick = undefined;
    render();
    refresh();
  });
  label.append(input, name);
  byId(isChild(index) ? 'children' : 'adults').append(label);
  return input;
});

const colours = ['#9e302d', '#2c6548', '#78511d', '#28584e'];
const sizes = [61, 43, 53, 48, 47, 59, 44, 63, 54, 41, 62, 49, 42, 63, 51, 56, 50];
const tiles = letters.map((letter, index) => {
  const tile = document.createElement('button');
  tile.type = 'button';
  tile.textContent = letter;
  tile.className = 'tile';
  tile.style.gridArea = `${Math.floor(index / 4) + 1} / ${index % 4 + 1}`;
  tile.style.setProperty('--colour', colours[(index + Math.floor(index / 4)) % colours.length]);
  tile.style.setProperty('--size', sizes[index] + 'px');
  tile.style.setProperty('--tilt', [-8, 6, 11, -5, 9][index % 5] + 'deg');
  tile.addEventListener('click', () => refresh(letter));
  byId('letters').append(tile);
  return tile;
});

function render() {
  const available = letters.length - view.taken.length;
  byId('remaining').textContent = ready ? available + (available === 1 ? ' letter left' : ' letters left') : '';
  const alreadyDrawn = view.drawn.includes(giver);
  radios.forEach((radio, index) => {
    radio.checked = index === giver;
    radio.disabled = busy;
    radio.parentElement.classList.toggle('drawn', view.drawn.includes(index));
  });
  tiles.forEach((tile, index) => {
    tile.hidden = view.taken.includes(letters[index]);
    tile.disabled = busy || !ready || giver === null || alreadyDrawn;
  });
  byId('letters').hidden = available === 0;
  byId('shuffle').disabled = busy || !ready || available < 2;
  const result = byId('result');
  result.hidden = !view.pick;
  if (view.pick) {
    const recipient = document.createElement('strong');
    recipient.textContent = people[view.pick.recipient];
    result.replaceChildren('🎉 Hooray! You’re buying a gift for', recipient);
  }
  byId('status').textContent = view.error || (busy ? 'Opening your letter…' :
    !ready ? 'Loading the draw…' :
    view.pick ? `${people[giver]} drew letter ${view.pick.letter}. Keep it a Christmas surprise.` :
    alreadyDrawn ? `${people[giver]} has already drawn. The result is secret and only shows on the device that drew it.` :
    !available ? 'Everyone has drawn a letter.' :
    giver === null ? 'Select your name to unlock the letters.' : 'Choose any available letter.');
  byId('retry').hidden = ready || !view.error;
}

async function requestDraw(request) {
  if (demo) {
    const claims = JSON.parse(localStorage.getItem(storageId) || '[]');
    const count = claims.length;
    const updated = draw(claims, request);
    if (claims.length !== count) localStorage.setItem(storageId, JSON.stringify(claims));
    return updated;
  }
  const response = await fetch(DRAW_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(20000)
  });
  if (!response.ok) throw new Error('Draw server error');
  return response.json();
}

let refreshNumber = 0;
async function refresh(letter) {
  if (busy || (refreshing && !letter)) return;
  const selectedGiver = giver;
  const requestNumber = ++refreshNumber;
  if (letter) busy = true;
  refreshing = true;
  try {
    render();
    const updated = await requestDraw({ giver: selectedGiver, letter, key, keys });
    if (giver !== selectedGiver || requestNumber !== refreshNumber) return;
    if (updated.taken && updated.drawn) {
      view = updated;
      ready = true;
    } else {
      view.error = updated.error || 'The draw is temporarily unavailable.';
    }
  } catch {
    if (requestNumber === refreshNumber) view.error = 'Could not reach the draw. Please try again.';
  } finally {
    if (letter) busy = false;
    if (requestNumber === refreshNumber) {
      refreshing = false;
      render();
      if (giver !== selectedGiver) refresh();
    }
  }
}

const savedGiver = sessionStorage.getItem(storageId + ':giver');
if (savedGiver !== null && people[Number(savedGiver)]) giver = Number(savedGiver);
byId('retry').addEventListener('click', () => refresh());
byId('shuffle').addEventListener('click', () => {
  const cloud = byId('letters');
  const available = Array.from(cloud.children).filter(tile => !tile.hidden);
  const positions = available.map(tile => tile.style.gridArea);
  const original = available.slice();
  for (let index = available.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [available[index], available[other]] = [available[other], available[index]];
  }
  if (available.every((tile, index) => tile === original[index])) {
    available.push(available.shift());
  }
  available.forEach((tile, index) => {
    tile.style.gridArea = positions[index];
    cloud.append(tile);
  });
});
window.addEventListener('focus', () => refresh());
window.addEventListener('storage', event => { if (demo && event.key === storageId) refresh(); });
if (!demo) setInterval(() => { if (!document.hidden) refresh(); }, 5000);
refresh();
