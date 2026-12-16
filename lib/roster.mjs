// Round 1 desks: 36 fixed Office names (Dunder Mifflin staff and regulars). No team passwords; the first
// laptop to clock in claims the desk. New teams pick their own question set at clock-in.
// The first 16 keep their original order, so desks saved before the roster grew keep their numbers.
const names = ['Michael', 'Dwight', 'Jim', 'Pam', 'Andy', 'Angela', 'Kevin', 'Oscar',
  'Stanley', 'Phyllis', 'Ryan', 'Kelly', 'Creed', 'Meredith', 'Toby', 'Darryl',
  'Erin', 'Holly', 'Jan', 'Roy', 'Karen', 'Gabe', 'Nellie', 'Robert', 'David', 'Clark',
  'Pete', 'Nate', 'Jo', 'Deangelo', 'Charles', 'Todd', 'Mose', 'Hank', 'Bob', 'Danny'];

export const roster = names.map((name, i) => ({ id: name.toUpperCase(), name, number: i + 1 }));
export const isDesk = id => roster.some(desk => desk.id === id);

// The coordinator signs in with this username plus HUNT_ADMIN_PASSWORD. It is not a desk.
export const coordinatorUsername = 'rzvaishnavi';
export const setLabel = set => set === 'A' ? 'Question Set 1' : 'Question Set 2';
