const chai = require('chai');
const expect = chai.expect;
const request = require('supertest');
const moment = require('moment-timezone');
const app = require('../src/index');
const store = require('../src/data/store');
const helpers = require('./helpers/testUtils');

describe('Franchise Event Scheduler API', function() {

  beforeEach(function() {
    store.resetStore();
  });

  it('should convert session times from local timezone to UTC before storing', function() {
    // Pick a random non-UTC timezone with a known offset
    var tzInfo = helpers.pickTimezone();
    var tz = tzInfo.tz;
    var offsetHours = tzInfo.offsetHours;

    // Create a random hour for the session in local time (pick something safe within a day)
    var localHour = helpers.randomInt(2, 18);
    var localMinute = helpers.randomInt(0, 59);

    // Build local datetime strings for a fixed date (2025-07-15, no DST issues for chosen TZs)
    var localStartStr = '2025-07-15T' + String(localHour).padStart(2, '0') + ':' + String(localMinute).padStart(2, '0') + ':00';
    var localEndStr = '2025-07-15T' + String(localHour + 1).padStart(2, '0') + ':' + String(localMinute).padStart(2, '0') + ':00';

    // Dynamically calculate expected UTC times using moment-timezone
    var expectedUtcStart = moment.tz(localStartStr, tz).utc().format('YYYY-MM-DDTHH:mm:ss.SSS') + 'Z';
    var expectedUtcEnd = moment.tz(localEndStr, tz).utc().format('YYYY-MM-DDTHH:mm:ss.SSS') + 'Z';

    // Create a presenter with a wide UTC availability window
    return helpers.createPresenter(request, app, {
      timezone: 'UTC',
      available_from: '2025-07-14T00:00:00',
      available_until: '2025-07-16T23:59:59'
    }).then(function(presenter) {
      var venueId = helpers.randomInt(100, 999);

      return request(app)
        .patch('/presenters/' + presenter.id + '/sessions')
        .send({
          session_start: localStartStr,
          session_end: localEndStr,
          venue_id: venueId,
          timezone: tz
        })
        .expect(201)
        .then(function(res) {
          var session = res.body.data;

          // Verify the stored times are in UTC, not the local times submitted
          expect(session.session_start).to.equal(expectedUtcStart);
          expect(session.session_end).to.equal(expectedUtcEnd);

          // Verify the UTC times differ from the local input (since tz is not UTC)
          expect(session.session_start).to.not.equal(localStartStr);
          expect(session.session_end).to.not.equal(localEndStr);

          // Verify the offset is correct by comparing epoch times
          var returnedStartMs = new Date(session.session_start).getTime();
          var localAsUtcMs = new Date(localStartStr + 'Z').getTime();
          var actualOffsetMs = localAsUtcMs - returnedStartMs;
          var expectedOffsetMs = offsetHours * 60 * 60 * 1000;
          expect(actualOffsetMs).to.equal(expectedOffsetMs);
        });
    });
  });

  it('should reject sessions that overlap with existing sessions at the same venue', function() {
    // Create a presenter with wide availability
    return helpers.createPresenter(request, app, {
      timezone: 'UTC',
      available_from: '2025-08-01T00:00:00',
      available_until: '2025-08-01T23:59:59'
    }).then(function(presenter) {
      var sharedVenueId = helpers.randomInt(200, 500);
      var differentVenueId = sharedVenueId + helpers.randomInt(1, 100);
      var baseHour = helpers.randomInt(2, 16);

      var sessionStartStr = '2025-08-01T' + String(baseHour).padStart(2, '0') + ':00:00';
      var sessionEndStr = '2025-08-01T' + String(baseHour + 2).padStart(2, '0') + ':00:00';

      // Overlapping session: starts 1 hour into the first session
      var overlapStartStr = '2025-08-01T' + String(baseHour + 1).padStart(2, '0') + ':00:00';
      var overlapEndStr = '2025-08-01T' + String(baseHour + 3).padStart(2, '0') + ':00:00';

      // First: assign a session at the shared venue
      return request(app)
        .patch('/presenters/' + presenter.id + '/sessions')
        .send({
          session_start: sessionStartStr,
          session_end: sessionEndStr,
          venue_id: sharedVenueId,
          timezone: 'UTC'
        })
        .expect(201)
        .then(function() {
          // Second: attempt overlapping session at SAME venue => 409
          return request(app)
            .patch('/presenters/' + presenter.id + '/sessions')
            .send({
              session_start: overlapStartStr,
              session_end: overlapEndStr,
              venue_id: sharedVenueId,
              timezone: 'UTC'
            })
            .expect(409)
            .then(function(res) {
              expect(res.body).to.have.property('error');
              expect(res.body.error.toLowerCase()).to.include('overlap');

              // Third: same overlapping time range but DIFFERENT venue => 201
              return request(app)
                .patch('/presenters/' + presenter.id + '/sessions')
                .send({
                  session_start: overlapStartStr,
                  session_end: overlapEndStr,
                  venue_id: differentVenueId,
                  timezone: 'UTC'
                })
                .expect(201)
                .then(function(res2) {
                  expect(res2.body.data).to.have.property('venue_id', differentVenueId);
                  expect(res2.body.data).to.have.property('session_id');
                });
            });
        });
    });
  });

  it('should return 409 when session times fall outside presenter availability window', function() {
    // Create a presenter with a narrow availability window in a non-UTC timezone
    var tz = 'America/Chicago'; // UTC-5 in July (CDT = UTC-5)
    // Presenter is available 10:00-14:00 local Chicago time on 2025-07-20
    var availLocalStart = '2025-07-20T10:00:00';
    var availLocalEnd = '2025-07-20T14:00:00';

    // Dynamically compute what UTC availability will be stored
    var availUtcStart = moment.tz(availLocalStart, tz).utc().format('YYYY-MM-DDTHH:mm:ss.SSS') + 'Z';
    var availUtcEnd = moment.tz(availLocalEnd, tz).utc().format('YYYY-MM-DDTHH:mm:ss.SSS') + 'Z';

    return helpers.createPresenter(request, app, {
      timezone: tz,
      available_from: availLocalStart,
      available_until: availLocalEnd
    }).then(function(presenter) {
      // Verify the presenter's stored availability is in UTC
      expect(presenter.available_from).to.equal(availUtcStart);
      expect(presenter.available_until).to.equal(availUtcEnd);

      var venueId = helpers.randomInt(600, 900);

      // Session that falls OUTSIDE the window: 08:00-09:00 local Chicago time
      // which is before the 10:00 local availability start
      var outsideStartLocal = '2025-07-20T08:00:00';
      var outsideEndLocal = '2025-07-20T09:00:00';

      return request(app)
        .patch('/presenters/' + presenter.id + '/sessions')
        .send({
          session_start: outsideStartLocal,
          session_end: outsideEndLocal,
          venue_id: venueId,
          timezone: tz
        })
        .expect(409)
        .then(function(res) {
          expect(res.body).to.have.property('error');
          expect(res.body.error.toLowerCase()).to.include('outside');

          // Verify it did NOT return 200 or 201 (already checked via .expect(409))
          // Also verify a session within the window DOES succeed
          var insideStartLocal = '2025-07-20T11:00:00';
          var insideEndLocal = '2025-07-20T12:00:00';

          return request(app)
            .patch('/presenters/' + presenter.id + '/sessions')
            .send({
              session_start: insideStartLocal,
              session_end: insideEndLocal,
              venue_id: venueId,
              timezone: tz
            })
            .expect(201)
            .then(function(res2) {
              expect(res2.body.data).to.have.property('session_id');
            });
        });
    });
  });

  it('should return only sessions belonging to the requested venue', function() {
    // Create a presenter with wide availability
    return helpers.createPresenter(request, app, {
      timezone: 'UTC',
      available_from: '2025-09-01T00:00:00',
      available_until: '2025-09-01T23:59:59'
    }).then(function(presenter) {
      var venueA = helpers.randomInt(1000, 2000);
      var venueB = venueA + helpers.randomInt(1, 500);

      // Randomly decide how many sessions per venue (at least 1 each, up to 3)
      var countA = helpers.randomInt(1, 4);
      var countB = helpers.randomInt(1, 4);

      var hour = 1;
      var promises = [];

      // Create sessions for venue A
      for (var i = 0; i < countA; i++) {
        var startA = '2025-09-01T' + String(hour).padStart(2, '0') + ':00:00';
        hour++;
        var endA = '2025-09-01T' + String(hour).padStart(2, '0') + ':00:00';
        hour++;
        promises.push({
          session_start: startA,
          session_end: endA,
          venue_id: venueA,
          timezone: 'UTC'
        });
      }

      // Create sessions for venue B
      for (var j = 0; j < countB; j++) {
        var startB = '2025-09-01T' + String(hour).padStart(2, '0') + ':00:00';
        hour++;
        var endB = '2025-09-01T' + String(hour).padStart(2, '0') + ':00:00';
        hour++;
        promises.push({
          session_start: startB,
          session_end: endB,
          venue_id: venueB,
          timezone: 'UTC'
        });
      }

      // Sequentially create all sessions
      var chain = Promise.resolve();
      promises.forEach(function(sessionData) {
        chain = chain.then(function() {
          return request(app)
            .patch('/presenters/' + presenter.id + '/sessions')
            .send(sessionData)
            .expect(201);
        });
      });

      return chain.then(function() {
        // GET sessions for venue A
        return request(app)
          .get('/venues/' + venueA + '/sessions')
          .expect(200)
          .then(function(resA) {
            var sessionsA = resA.body.data;
            expect(sessionsA).to.be.an('array');
            expect(sessionsA).to.have.lengthOf(countA);

            // Every returned session must belong to venueA
            sessionsA.forEach(function(s) {
              expect(s.venue_id).to.equal(venueA);
            });

            // GET sessions for venue B
            return request(app)
              .get('/venues/' + venueB + '/sessions')
              .expect(200)
              .then(function(resB) {
                var sessionsB = resB.body.data;
                expect(sessionsB).to.be.an('array');
                expect(sessionsB).to.have.lengthOf(countB);

                // Every returned session must belong to venueB
                sessionsB.forEach(function(s) {
                  expect(s.venue_id).to.equal(venueB);
                });

                // Verify no cross-contamination: venueA sessions should not appear in venueB results
                var venueAIds = sessionsA.map(function(s) { return s.session_id; });
                var venueBIds = sessionsB.map(function(s) { return s.session_id; });
                venueAIds.forEach(function(id) {
                  expect(venueBIds).to.not.include(id);
                });
              });
          });
      });
    });
  });

});
