const presenterService = require('../services/presenterService');
const sessionService = require('../services/sessionService');
const { convertToUTC, isWithinRange } = require('../utils/timezoneHelper');

function listPresenters(req, res) {
  const presenters = presenterService.getAllPresenters();
  return res.status(200).json({ data: presenters });
}

function getPresenter(req, res) {
  const presenterId = parseInt(req.params.presenterId, 10);
  if (isNaN(presenterId)) {
    return res.status(400).json({ error: 'Invalid presenter ID' });
  }
  const presenter = presenterService.getPresenterById(presenterId);
  if (!presenter) {
    return res.status(404).json({ error: 'Resource not found' });
  }
  const sessions = sessionService.getSessionsByPresenterId(presenterId);
  const result = Object.assign({}, presenter, { sessions: sessions });
  return res.status(200).json({ data: result });
}

function createPresenter(req, res) {
  const { name, email, available_from, available_until, timezone } = req.body;
  const errors = [];
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    errors.push({ field: 'name', message: 'Name is required' });
  }
  if (!email || typeof email !== 'string' || email.trim().length === 0) {
    errors.push({ field: 'email', message: 'Email is required' });
  }
  if (!available_from || typeof available_from !== 'string') {
    errors.push({ field: 'available_from', message: 'available_from is required' });
  }
  if (!available_until || typeof available_until !== 'string') {
    errors.push({ field: 'available_until', message: 'available_until is required' });
  }
  if (!timezone || typeof timezone !== 'string') {
    errors.push({ field: 'timezone', message: 'timezone is required' });
  }
  if (errors.length > 0) {
    return res.status(400).json({ error: 'Validation failed', errors: errors });
  }
  const utcFrom = convertToUTC(available_from, timezone);
  const utcUntil = convertToUTC(available_until, timezone);
  if (!utcFrom || !utcUntil) {
    return res.status(400).json({ error: 'Invalid datetime or timezone provided' });
  }
  const presenter = presenterService.createPresenter({
    name: name.trim(),
    email: email.trim(),
    available_from: utcFrom,
    available_until: utcUntil,
    timezone: timezone
  });
  return res.status(201).json({ data: presenter });
}

function assignSession(req, res) {
  const presenterId = parseInt(req.params.presenterId, 10);
  if (isNaN(presenterId)) {
    return res.status(400).json({ error: 'Invalid presenter ID' });
  }
  const presenter = presenterService.getPresenterById(presenterId);
  if (!presenter) {
    return res.status(404).json({ error: 'Resource not found' });
  }
  const { session_start, session_end, venue_id, timezone } = req.body;
  const errors = [];
  if (!session_start) errors.push({ field: 'session_start', message: 'session_start is required' });
  if (!session_end) errors.push({ field: 'session_end', message: 'session_end is required' });
  if (venue_id === undefined || venue_id === null) errors.push({ field: 'venue_id', message: 'venue_id is required' });
  if (!timezone) errors.push({ field: 'timezone', message: 'timezone is required' });
  if (errors.length > 0) {
    return res.status(400).json({ error: 'Validation failed', errors: errors });
  }
  const utcStart = convertToUTC(session_start, timezone);
  const utcEnd = convertToUTC(session_end, timezone);
  if (!utcStart || !utcEnd) {
    return res.status(400).json({ error: 'Invalid datetime or timezone provided' });
  }
  if (new Date(utcStart) >= new Date(utcEnd)) {
    return res.status(400).json({ error: 'session_start must be before session_end' });
  }
  const startInRange = isWithinRange(utcStart, presenter.available_from, presenter.available_until);
  const endInRange = isWithinRange(utcEnd, presenter.available_from, presenter.available_until);
  if (!startInRange || !endInRange) {
    return res.status(409).json({ error: 'Session time falls outside presenter availability window' });
  }
  const venueIdNum = parseInt(venue_id, 10);
  const hasOverlap = sessionService.checkVenueOverlap(venueIdNum, utcStart, utcEnd);
  if (hasOverlap) {
    return res.status(409).json({ error: 'Session overlaps with an existing session at this venue' });
  }
  const session = sessionService.createSession({
    presenter_id: presenterId,
    venue_id: venueIdNum,
    session_start: utcStart,
    session_end: utcEnd
  });
  return res.status(201).json({ data: session });
}

function getVenueSessions(req, res) {
  const venueId = parseInt(req.params.venueId, 10);
  if (isNaN(venueId)) {
    return res.status(400).json({ error: 'Invalid venue ID' });
  }
  const sessions = sessionService.getSessionsByVenueId(venueId);
  return res.status(200).json({ data: sessions });
}

module.exports = {
  listPresenters,
  getPresenter,
  createPresenter,
  assignSession,
  getVenueSessions
};
