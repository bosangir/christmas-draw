const people = ['Margaret', 'Francisca', 'Joan', 'Tim', 'Dennis', 'Ben',
  'Emmanuel', 'EllyJoy', 'Ivy', 'Davyne', 'Abraham', 'Gianna', 'Tally',
  'Jeremy', 'Elsie', 'Victoria'];
const letters = [...'ABCDEFGHIJKLMNOP'];

function draw(claims, request) {
  const view = { taken: claims.map(pick => pick.letter), drawn: claims.map(pick => pick.giver) };
  const { giver, letter, key } = request;
  if (!Number.isInteger(giver) || !people[giver]) return view;
  const previous = claims.find(pick => pick.giver === giver);
  if (previous) {
    return previous.key === key ? { ...view, pick: { letter: previous.letter, recipient: previous.recipient } } : view;
  }
  if (!letter) return view;
  if (typeof key !== 'string' || !/^[a-f0-9]{32}$/.test(key) || !letters.includes(letter)) {
    return { ...view, error: 'Choose a name and a letter to draw.' };
  }
  if (view.taken.includes(letter)) return { ...view, error: 'That letter was just taken. Choose another.' };

  const group = people.map((_, index) => index).filter(index => (index < 11) === (giver < 11));
  const remainingGivers = group.filter(index => index !== giver && !view.drawn.includes(index));
  const availableRecipients = group.filter(index => !claims.some(pick => pick.recipient === index));
  // With two or more people left, a complete pairing exists because each
  // remaining giver is barred from at most one distinct recipient.
  const candidates = availableRecipients.filter(recipient => recipient !== giver &&
    (remainingGivers.length !== 1 ||
      availableRecipients.some(other => other !== recipient && other !== remainingGivers[0])));
  if (!candidates.length) return { ...view, error: 'The draw could not find a recipient. Tell the organiser.' };
  const recipient = candidates[Math.floor(Math.random() * candidates.length)];
  claims.push({ giver, letter, recipient, key });
  return { taken: [...view.taken, letter], drawn: [...view.drawn, giver], pick: { letter, recipient } };
}

function doGet() {
  return json({ ready: true });
}

function doPost(event) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const properties = PropertiesService.getScriptProperties();
    const claims = JSON.parse(properties.getProperty('christmas-draw') || '[]');
    const count = claims.length;
    const result = draw(claims, JSON.parse(event.postData.contents));
    if (claims.length !== count) properties.setProperty('christmas-draw', JSON.stringify(claims));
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
    PropertiesService.getScriptProperties().deleteProperty('christmas-draw');
  } finally {
    lock.releaseLock();
  }
}
