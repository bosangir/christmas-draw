const people = ['Margaret', 'Francisca', 'Joan', 'Tim', 'Dennis', 'Ben',
  'Emmanuel', 'EllyJoy', 'Ivy', 'Davyne', 'Abraham', 'Gianna', 'Tally',
  'Jeremy', 'Elsie', 'Victoria', 'Edigar'];
// Add new people at the end: saved picks refer to people by position.
const children = ['Gianna', 'Tally', 'Jeremy', 'Elsie', 'Victoria'];
const isChild = index => children.includes(people[index]);
const letters = [...'ABCDEFGHIJKLMNOPQ'];

function draw(claims, request) {
  const view = { taken: claims.map(pick => pick.letter), drawn: claims.map(pick => pick.giver) };
  const { giver, letter, key, keys } = request;
  if (!Number.isInteger(giver) || !people[giver]) return view;
  const previous = claims.find(pick => pick.giver === giver);
  // A result stays secret: only the device that drew it holds the key that shows it again.
  if (previous) {
    const owned = previous.key === key || (Array.isArray(keys) && keys.includes(previous.key));
    return owned ? { ...view, pick: { letter: previous.letter, recipient: previous.recipient } } : view;
  }
  if (!letter) return view;
  if (typeof key !== 'string' || !/^[a-f0-9]{32}$/.test(key) || !letters.includes(letter)) {
    return { ...view, error: 'Choose a name and a letter to draw.' };
  }
  if (view.taken.includes(letter)) return { ...view, error: 'That letter was just taken. Choose another.' };

  const remainingGivers = people.map((_, index) => index)
    .filter(index => index !== giver && !view.drawn.includes(index));
  const availableRecipients = people.map((_, index) => index)
    .filter(index => !claims.some(pick => pick.recipient === index));
  const candidates = availableRecipients.filter(recipient =>
    eligible(giver, recipient) && canComplete(remainingGivers,
      availableRecipients.filter(index => index !== recipient)));
  if (!candidates.length) return { ...view, error: 'The draw could not find a recipient. Tell the organiser.' };
  const recipient = candidates[Math.floor(Math.random() * candidates.length)];
  claims.push({ giver, letter, recipient, key });
  return { taken: [...view.taken, letter], drawn: [...view.drawn, giver], pick: { letter, recipient } };
}

const excludedRecipients = {
  Joan: ['Tim'],
  Tim: ['Joan'],
  Emmanuel: ['EllyJoy'],
  EllyJoy: ['Emmanuel'],
  Abraham: ['Francisca'],
  Gianna: ['Joan', 'Tim'],
  Jeremy: ['Joan', 'Tim'],
  Tally: ['Dennis'],
  Elsie: ['Dennis'],
  Victoria: ['Emmanuel', 'EllyJoy']
};

// Who each person drew last year. The server fills this in from its private records.
const lastRecipient = new Map();

function eligible(giver, recipient) {
  return giver !== recipient && lastRecipient.get(giver) !== recipient && !(isChild(giver) && isChild(recipient)) &&
    !(excludedRecipients[people[giver]] || []).includes(people[recipient]);
}

function canComplete(givers, recipients) {
  const matched = new Map();
  function findRecipient(giver, visited) {
    for (const recipient of recipients) {
      if (!eligible(giver, recipient) || visited.has(recipient)) continue;
      visited.add(recipient);
      if (!matched.has(recipient) || findRecipient(matched.get(recipient), visited)) {
        matched.set(recipient, giver);
        return true;
      }
    }
    return false;
  }
  return givers.every(giver => findRecipient(giver, new Set()));
}

// Each year has its own storage, so earlier draws stay archived in the script properties.
const DRAW_ID = 'christmas-draw-2027';
const LAST_DRAW_ID = 'christmas-draw'; // 2026

function doGet() {
  return json({ ready: true });
}

function doPost(event) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const properties = PropertiesService.getScriptProperties();
    const claims = JSON.parse(properties.getProperty(DRAW_ID) || '[]');
    JSON.parse(properties.getProperty(LAST_DRAW_ID) || '[]')
      .forEach(pick => lastRecipient.set(pick.giver, pick.recipient));
    const count = claims.length;
    const result = draw(claims, JSON.parse(event.postData.contents));
    if (claims.length !== count) properties.setProperty(DRAW_ID, JSON.stringify(claims));
    return json(result);
  } catch (error) {
    return json({ error: 'The draw is temporarily unavailable. Please try again.' });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function json(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// Run manually from the Apps Script editor to start a new draw.
function resetDrawAsAdmin() {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const properties = PropertiesService.getScriptProperties();
    const previous = properties.getProperty(DRAW_ID) || '[]';
    const retained = JSON.parse(properties.getProperty(DRAW_ID + '-retained') || '[]');
    const claims = JSON.parse(previous);
    const next = retained.map(pick =>
      claims.find(claim => claim.giver === pick.giver &&
        claim.recipient === pick.recipient && claim.letter === pick.letter) || pick);
    properties.setProperties({
      [DRAW_ID + '-backup']: previous,
      [DRAW_ID]: JSON.stringify(next)
    });
  } finally {
    lock.releaseLock();
  }
}
