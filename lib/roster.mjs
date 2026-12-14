// Round 1 desks: 16 fixed Office names. No team passwords; the first laptop to clock in claims the desk.
// Number decides the question set: odd plays set A, even plays set B.
const names = ['Michael', 'Dwight', 'Jim', 'Pam', 'Andy', 'Angela', 'Kevin', 'Oscar',
  'Stanley', 'Phyllis', 'Ryan', 'Kelly', 'Creed', 'Meredith', 'Toby', 'Darryl'];

export const roster = names.map((name, i) => ({ id: name.toUpperCase(), name, number: i + 1 }));
export const isDesk = id => roster.some(desk => desk.id === id);

// The coordinator signs in with this username plus HUNT_ADMIN_PASSWORD. It is not a desk.
export const coordinatorUsername = 'rzvaishnavi';
export const setLabel = set => set === 'A' ? 'Question Set 1' : 'Question Set 2';
