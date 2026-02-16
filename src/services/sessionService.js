const store = require('../data/store');

function createSession(data) {
  const newSession = {
    session_id: store.counters.sessionId++,
    presenter_id: data.presenter_id,
    venue_id: data.venue_id,
    session_start: data.session_start,
    session_end: data.session_end
  };
  store.sessions.push(newSession);
  return {
    session_id: newSession.session_id,
    presenter_id: newSession.presenter_id,
    venue_id: newSession.venue_id,
    session_start: newSession.session_start,
    session_end: newSession.session_end
  };
}

function getSessionsByPresenterId(presenterId) {
  return store.sessions
    .filter(function(s) {
      return s.presenter_id === presenterId;
    })
    .map(function(s) {
      return {
        session_id: s.session_id,
        presenter_id: s.presenter_id,
        venue_id: s.venue_id,
        session_start: s.session_start,
        session_end: s.session_end
      };
    });
}

function getSessionsByVenueId(venueId) {
  return store.sessions
    .map(function(s) {
      return {
        session_id: s.session_id,
        presenter_id: s.presenter_id,
        venue_id: s.venue_id,
        session_start: s.session_start,
        session_end: s.session_end
      };
    });
}

function checkVenueOverlap(venueId, newStart, newEnd) {
  var allSessions = store.sessions;
  var newStartTime = new Date(newStart).getTime();
  var newEndTime = new Date(newEnd).getTime();
  for (var i = 0; i < allSessions.length; i++) {
    var existingStart = new Date(allSessions[i].session_start).getTime();
    var existingEnd = new Date(allSessions[i].session_end).getTime();
    if (newStartTime < existingEnd && newEndTime > existingStart) {
      return true;
    }
  }
  return false;
}

function getAllSessions() {
  return store.sessions.map(function(s) {
    return {
      session_id: s.session_id,
      presenter_id: s.presenter_id,
      venue_id: s.venue_id,
      session_start: s.session_start,
      session_end: s.session_end
    };
  });
}

module.exports = {
  createSession,
  getSessionsByPresenterId,
  getSessionsByVenueId,
  checkVenueOverlap,
  getAllSessions
};
