var presenters = [];
var sessions = [];

var counters = {
  presenterId: 1,
  sessionId: 1
};

function resetStore() {
  presenters.length = 0;
  sessions.length = 0;
  counters.presenterId = 1;
  counters.sessionId = 1;
}

function seedData() {
  if (presenters.length === 0) {
    presenters.push({
      id: counters.presenterId++,
      name: 'Alice Johnson',
      email: 'alice@example.com',
      available_from: '2025-03-01T08:00:00.000Z',
      available_until: '2025-03-01T20:00:00.000Z',
      timezone: 'America/New_York'
    });
    presenters.push({
      id: counters.presenterId++,
      name: 'Bob Smith',
      email: 'bob@example.com',
      available_from: '2025-06-15T06:00:00.000Z',
      available_until: '2025-06-15T22:00:00.000Z',
      timezone: 'Europe/London'
    });
  }
}

seedData();

module.exports = {
  presenters,
  sessions,
  counters,
  resetStore,
  seedData
};
