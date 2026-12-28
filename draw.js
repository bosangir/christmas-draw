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
