# International Franchise Event Scheduler

## Task

Fix the bugs in an existing Express REST API that manages presenter session scheduling for an international franchise event system. The API must properly handle timezone conversions, prevent venue double-booking, and validate presenter availability windows.

## Context

A mobile-first international franchise system manages corporate B2B events across multiple time zones. Franchises submit presenter session times in their local timezone, and the API is responsible for normalizing these to UTC before storage.

The existing `PATCH /presenters/:presenterId/sessions` endpoint has several issues causing incorrect behavior. The system should:

- Convert all submitted session times from the franchise's local timezone to UTC before storing
- Prevent a presenter from being assigned to overlapping sessions at the same venue
- Reject session assignments that fall outside a presenter's stated availability window with the correct HTTP status code

Your job is to trace through the existing code, identify the root causes of the failing tests, and fix them.

## Functionality Requirements

1. **Timezone Normalization**: When a session is assigned via `PATCH /presenters/:presenterId/sessions`, the `session_start` and `session_end` times submitted in the franchise's local timezone (specified by the `timezone` field in the request body) must be converted to UTC before being stored.

2. **Venue Overlap Detection**: The system must reject session assignments where the requested time range overlaps with any existing session at the same venue. Overlapping sessions at the same venue should return a `409 Conflict` status with an appropriate error message.

3. **Availability Window Validation**: If a session's UTC-normalized start or end time falls outside the presenter's `available_from` / `available_until` window, the API must return a `409 Conflict` status (not `200 OK`) with an error message indicating the availability conflict.

4. **Venue Session Listing**: `GET /venues/:venueId/sessions` must return only the sessions that belong to the specified venue, properly filtered by `venue_id`.

## Data Model

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | integer | yes | Auto-incrementing presenter ID |
| `name` | string | yes | Presenter full name |
| `email` | string | yes | Presenter contact email |
| `available_from` | string | yes | ISO 8601 UTC datetime — start of availability window |
| `available_until` | string | yes | ISO 8601 UTC datetime — end of availability window |
| `timezone` | string | yes | IANA timezone of the submitting franchise (e.g., `America/New_York`) |
| `sessions` | array | no | Array of session objects assigned to this presenter |

### Session Object

| Field | Type | Required | Description |
|---|---|---|---|
| `session_id` | integer | yes | Auto-incrementing session ID |
| `session_start` | string | yes | ISO 8601 UTC datetime for session start |
| `session_end` | string | yes | ISO 8601 UTC datetime for session end |
| `venue_id` | integer | yes | ID of the venue where the session takes place |
| `presenter_id` | integer | yes | ID of the assigned presenter |

## Examples

### Create a presenter
```
POST /presenters
Body: {
  "name": "Alice Chen",
  "email": "alice@example.com",
  "available_from": "2025-03-15T08:00:00Z",
  "available_until": "2025-03-15T18:00:00Z",
  "timezone": "America/Chicago"
}

Response (201):
{
  "data": {
    "id": 1,
    "name": "Alice Chen",
    "email": "alice@example.com",
    "available_from": "2025-03-15T08:00:00Z",
    "available_until": "2025-03-15T18:00:00Z",
    "timezone": "America/Chicago",
    "sessions": []
  }
}
```

### Assign a session to a presenter (times submitted in local timezone)
```
PATCH /presenters/1/sessions
Body: {
  "session_start": "2025-03-15T05:00:00",
  "session_end": "2025-03-15T06:00:00",
  "venue_id": 10,
  "timezone": "America/Chicago"
}

Response (201):
{
  "data": {
    "session_id": 1,
    "session_start": "2025-03-15T10:00:00Z",
    "session_end": "2025-03-15T11:00:00Z",
    "venue_id": 10,
    "presenter_id": 1
  }
}
```
Note: `America/Chicago` is UTC-5 (CDT), so 05:00 local → 10:00 UTC.

### Reject a session outside availability window
```
PATCH /presenters/1/sessions
Body: {
  "session_start": "2025-03-15T15:00:00",
  "session_end": "2025-03-15T16:00:00",
  "venue_id": 10,
  "timezone": "America/Chicago"
}

Response (409):
{
  "error": "Session times fall outside presenter availability window"
}
```
Note: 15:00 CDT → 20:00 UTC, which is after the presenter's `available_until` of 18:00 UTC.

### List sessions at a venue
```
GET /venues/10/sessions

Response (200):
{
  "data": [
    {
      "session_id": 1,
      "session_start": "2025-03-15T10:00:00Z",
      "session_end": "2025-03-15T11:00:00Z",
      "venue_id": 10,
      "presenter_id": 1
    }
  ]
}
```

## Setup

```
npm install && npm test
```

## Notes

- Handle all edge test cases written in `tests/*.test.js`
- The `moment-timezone` library is available for timezone conversion operations
- All times are stored internally in UTC; local timezone conversion happens at the API boundary
- Session overlap is checked per-venue (two sessions at different venues may overlap in time)
