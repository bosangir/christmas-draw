const byId = id => document.getElementById(id);
const demo = !DRAW_ENDPOINT;
const storageId = demo ? 'christmas-draw-practice-mixed' : 'christmas-draw:' + DRAW_ENDPOINT;

// Release the organiser's practice pick once per browser, keeping all other claims.
if (demo && !localStorage.getItem(storageId + ':tally-practice-released')) {
  const prior = JSON.parse(localStorage.getItem(storageId) || '[]');
  const tally = people.indexOf('Tally');
  const testPick = prior.find(pick => pick.giver === tally);
  if (testPick) {
    localStorage.setItem(storageId + ':tally-practice-backup', JSON.stringify(testPick));
    localStorage.setItem(storageId, JSON.stringify(prior.filter(pick => pick.giver !== tally)));
  }
  localStorage.setItem(storageId + ':tally-practice-released', 'yes');
}

let giver = null;
let busy = false;
let refreshing = false;
let ready = false;
let view = { taken: [], drawn: [] };
let key = sessionStorage.getItem(storageId + ':key');
if (!key) {
  key = Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, '0')).join('');
  sessionStorage.setItem(storageId + ':key', key);
}

byId('demo').hidden = !demo;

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
  byId(index < 11 ? 'adults' : 'children').append(label);
  return input;
});

const colours = ['#9e302d', '#2c6548', '#78511d', '#28584e'];
const sizes = [61, 43, 53, 48, 47, 59, 44, 63, 54, 41, 62, 49, 42, 63, 51, 56];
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
    radio.disabled = busy || (view.drawn.includes(index) && index !== giver);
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
    view.pick ? 'Keep your recipient a Christmas surprise.' :
    alreadyDrawn ? 'This name has already drawn a letter.' :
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
    const updated = await requestDraw({ giver: selectedGiver, letter, key });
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
