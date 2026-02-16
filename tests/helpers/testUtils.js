const moment = require('moment-timezone');

/**
 * Generate a random integer between min (inclusive) and max (exclusive)
 */
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min)) + min;
}

/**
 * Generate a random string of given length
 */
function randomString(length) {
  var chars = 'abcdefghijklmnopqrstuvwxyz';
  var result = '';
  for (var i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Generate a random email
 */
function randomEmail() {
  return randomString(8) + '_' + Date.now() + '@test.com';
}

/**
 * Generate a random presenter name
 */
function randomName() {
  return 'Presenter_' + randomString(6) + '_' + randomInt(100, 999);
}

/**
 * Pick a random timezone from a curated list of well-known timezones
 * that have known, stable UTC offsets (no DST ambiguity for chosen dates)
 */
function pickTimezone() {
  var timezones = [
    { tz: 'Asia/Tokyo', offsetHours: 9 },
    { tz: 'Asia/Kolkata', offsetHours: 5.5 },
    { tz: 'Australia/Brisbane', offsetHours: 10 },
    { tz: 'Pacific/Auckland', offsetHours: 12 },
    { tz: 'Asia/Shanghai', offsetHours: 8 }
  ];
  return timezones[randomInt(0, timezones.length)];
}

/**
 * Create a presenter via the API and return the response body's data
 */
function createPresenter(request, app, options) {
  var name = (options && options.name) || randomName();
  var email = (options && options.email) || randomEmail();
  var timezone = (options && options.timezone) || 'UTC';
  var available_from = (options && options.available_from) || '2025-07-01T00:00:00';
  var available_until = (options && options.available_until) || '2025-07-01T23:59:59';

  return request(app)
    .post('/presenters')
    .send({
      name: name,
      email: email,
      timezone: timezone,
      available_from: available_from,
      available_until: available_until
    })
    .expect(201)
    .then(function(res) {
      return res.body.data;
    });
}

module.exports = {
  randomInt: randomInt,
  randomString: randomString,
  randomEmail: randomEmail,
  randomName: randomName,
  pickTimezone: pickTimezone,
  createPresenter: createPresenter
};
