const moment = require('moment-timezone');

function convertToUTC(dateTimeStr, timezone) {
  if (!dateTimeStr || !timezone) {
    return null;
  }
  if (!moment.tz.zone(timezone)) {
    return null;
  }
  var parsed = moment.tz(dateTimeStr, timezone);
  if (!parsed.isValid()) {
    return null;
  }
  return parsed.utc().format('YYYY-MM-DDTHH:mm:ss.SSS') + 'Z';
}

function isWithinRange(utcDateTimeStr, rangeStartUTC, rangeEndUTC) {
  if (!utcDateTimeStr || !rangeStartUTC || !rangeEndUTC) {
    return false;
  }
  var checkTime = new Date(utcDateTimeStr).getTime();
  var rangeStart = new Date(rangeStartUTC).getTime();
  var rangeEnd = new Date(rangeEndUTC).getTime();
  return checkTime >= rangeStart && checkTime <= rangeEnd;
}

function formatUTC(dateObj) {
  if (!(dateObj instanceof Date) || isNaN(dateObj.getTime())) {
    return null;
  }
  return dateObj.toISOString();
}

function getOffsetMinutes(timezone, dateTimeStr) {
  if (!timezone || !dateTimeStr) {
    return null;
  }
  if (!moment.tz.zone(timezone)) {
    return null;
  }
  var m = moment.tz(dateTimeStr, timezone);
  if (!m.isValid()) {
    return null;
  }
  return m.utcOffset();
}

module.exports = {
  convertToUTC,
  isWithinRange,
  formatUTC,
  getOffsetMinutes
};
