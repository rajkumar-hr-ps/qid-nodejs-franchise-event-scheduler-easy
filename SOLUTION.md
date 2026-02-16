# SOLUTION GUIDE — International Franchise Event Scheduler

## Challenge Summary

| ID | Type | File | Test | Description |
|---|---|---|---|---|
| CHAL-001 | bug | src/utils/timezoneHelper.js | should convert session times from local timezone to UTC before storing | Missing `.utc()` call in timezone conversion returns local time with Z suffix instead of actual UTC |
| CHAL-002 | bug | src/services/sessionService.js | should reject sessions that overlap with existing sessions at the same venue | Overlap detection checks all sessions globally instead of filtering by venue_id |
| CHAL-003 | bug | src/controllers/presenterController.js | should return 409 when session times fall outside presenter availability window | Wrong HTTP status code (200 instead of 409) for availability conflict |
| CHAL-004 | bug | src/services/sessionService.js | should return only sessions belonging to the requested venue | Missing filter by venueId parameter returns all sessions instead of venue-scoped results |

## Detailed Fix Descriptions

### CHAL-001: Timezone Conversion Missing UTC Transformation
**File**: `src/utils/timezoneHelper.js`  
**Function**: `convertToUTC`  
**Complexity**: Easy  
**Pattern**: Business Logic  

**What's wrong**:
```javascript
// BUGGY CODE (line ~15)
return parsed.format('YYYY-MM-DDTHH:mm:ss.SSS') + 'Z';
```

The `convertToUTC` function formats the parsed datetime in its local timezone and appends a 'Z' suffix, making it appear to be UTC when it is not. The critical `.utc()` method call is missing from the moment-timezone chain.

**Correct fix**:
```javascript
// SOLUTION CODE
return parsed.utc().format('YYYY-MM-DDTHH:mm:ss.SSS') + 'Z';
```

**Why it matters**: 
- Without UTC normalization, sessions are stored in local time
- All downstream comparisons (overlap detection, availability validation) operate on incorrect absolute times
- A session scheduled for "2:00 PM EST" would be stored as "2:00 PM UTC", causing 5-hour time shifts in comparisons
- This is a subtle bug because the output format looks correct (ISO 8601 with Z suffix) but the value is wrong

**AI-Resistant Design**: The function returns a properly formatted ISO string with Z suffix, appearing valid at first glance. Diagnosing requires understanding moment-timezone's method chain and recognizing that `.format()` without `.utc()` returns local time.

---

### CHAL-002: Venue Overlap Detection Missing Venue Filter
**File**: `src/services/sessionService.js`  
**Function**: `checkVenueOverlap`  
**Complexity**: Easy  
**Pattern**: Business Logic  

**What's wrong**:
```javascript
// BUGGY CODE (lines ~25-40)
function checkVenueOverlap(venueId, newStart, newEnd) {
  var allSessions = store.sessions;  // ← Should filter by venueId
  var newStartTime = new Date(newStart).getTime();
  var newEndTime = new Date(newEnd).getTime();
  for (var i = 0; i < allSessions.length; i++) {
    var existingStart = new Date(allSessions[i].session_start).getTime();
    var existingEnd = new Date(allSessions[i].session_end).getTime();
    if (newStartTime < existingEnd && newEndTime > existingStart) {
      return true;  // Overlap detected
    }
  }
  return false;
}
```

The function checks the incoming session against **all** existing sessions across all venues, rather than filtering to only sessions at the same `venue_id`. This causes false positives: rejecting valid sessions at different venues that happen to have overlapping times.

**Correct fix**:
```javascript
// SOLUTION CODE
function checkVenueOverlap(venueId, newStart, newEnd) {
  var venueSessions = store.sessions.filter(function(s) {
    return s.venue_id === venueId;  // ← Filter to matching venue
  });
  var newStartTime = new Date(newStart).getTime();
  var newEndTime = new Date(newEnd).getTime();
  for (var i = 0; i < venueSessions.length; i++) {
    var existingStart = new Date(venueSessions[i].session_start).getTime();
    var existingEnd = new Date(venueSessions[i].session_end).getTime();
    if (newStartTime < existingEnd && newEndTime > existingStart) {
      return true;
    }
  }
  return false;
}
```

**Why it matters**:
- Business rule: Two presenters can have simultaneous sessions at **different** venues
- Without venue filtering, the system incorrectly rejects valid concurrent sessions
- The test creates sessions at Venue A and Venue B with overlapping times; the buggy code rejects the second session even though it's at a different venue

**AI-Resistant Design**: The function still correctly detects overlaps and returns the right boolean type. The bug only manifests when the test attempts to create an overlapping session at a **different** venue (expecting success but getting a false conflict). Requires understanding the business rule and tracing the data flow.

---

### CHAL-003: Wrong HTTP Status Code for Availability Conflict
**File**: `src/controllers/presenterController.js`  
**Function**: `assignSession` (POST /presenters/:presenter_id/sessions)  
**Complexity**: Easy  
**Pattern**: Integration/Response Handling  

**What's wrong**:
```javascript
// BUGGY CODE (lines ~55-60)
if (sessionStart < presenter.available_from || sessionEnd > presenter.available_until) {
  return res.status(200).json({  // ← Wrong status code
    error: 'Session time falls outside presenter availability window'
  });
}
```

When the presenter availability validation fails, the response is sent with HTTP status `200 OK` instead of the correct `409 Conflict` status code. The error message content is correct, but the status code misleads the client.

**Correct fix**:
```javascript
// SOLUTION CODE
if (sessionStart < presenter.available_from || sessionEnd > presenter.available_until) {
  return res.status(409).json({  // ← Correct status code
    error: 'Session time falls outside presenter availability window'
  });
}
```

**Why it matters**:
- HTTP 200 signals success; HTTP 409 signals a conflict/constraint violation
- Returning 200 for a conflict misleads the client into thinking the session was successfully assigned
- Clients rely on status codes to determine retry logic and error handling
- REST API contract is broken: error conditions must use appropriate 4xx status codes

**AI-Resistant Design**: The response body contains the correct error message, so inspecting only the JSON content would not reveal the issue. The bug is specifically in the HTTP status code, requiring the candidate to trace the full request-response cycle and check status codes, not just response content.

---

### CHAL-004: Venue Sessions Not Filtered by Venue ID
**File**: `src/services/sessionService.js`  
**Function**: `getSessionsByVenueId`  
**Complexity**: Easy  
**Pattern**: Business Logic  

**What's wrong**:
```javascript
// BUGGY CODE (lines ~70-85)
function getSessionsByVenueId(venueId) {
  return store.sessions
    .map(function(s) {  // ← Missing filter step
      return {
        session_id: s.session_id,
        presenter_id: s.presenter_id,
        venue_id: s.venue_id,
        session_start: s.session_start,
        session_end: s.session_end
      };
    });
}
```

The function returns **all** sessions from the store without filtering by the `venueId` parameter. The filter step is completely missing, so the function ignores the `venueId` argument entirely.

**Correct fix**:
```javascript
// SOLUTION CODE
function getSessionsByVenueId(venueId) {
  return store.sessions
    .filter(function(s) {  // ← Add filter by venueId
      return s.venue_id === venueId;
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
```

**Why it matters**:
- The endpoint GET `/venues/:venue_id/sessions` is supposed to show sessions for a specific venue
- Without filtering, the endpoint returns all sessions system-wide, violating data isolation
- Clients cannot distinguish which sessions belong to which venue
- In a multi-venue system, this is a critical data scoping bug

**AI-Resistant Design**: The function accepts the `venueId` parameter and returns properly shaped session objects, so the structure looks correct at first glance. The missing filter is a logical omission that only becomes apparent when multiple venues have sessions and the test verifies that results are scoped to a single venue. Requires reading the test expectations and tracing the data flow.

---

## Grading Criteria

| Criterion | Weight | Description |
|---|---|---|
| Test 1 Pass (CHAL-001) | 25% | Timezone conversion correctly normalizes local times to UTC using `.utc()` method |
| Test 2 Pass (CHAL-002) | 25% | Venue overlap detection properly scoped to same venue using `.filter()` |
| Test 3 Pass (CHAL-003) | 25% | Correct 409 status code returned for availability conflicts instead of 200 |
| Test 4 Pass (CHAL-004) | 25% | Venue session listing properly filtered by venue ID using `.filter()` |

## Evaluation Notes

- **Architecture**: Each bug is localized to a single function in a single file, but spans multiple layers (utility → service → controller)
- **Debugging Approach**: Candidates should demonstrate ability to:
  1. Read test expectations first to understand what should happen
  2. Trace data flow across layers (controller → service → utility)
  3. Identify where actual behavior diverges from expected behavior
  4. Locate the root cause in the source code
  5. Apply the minimal fix without introducing new issues
- **AI Assistant Role**: The AI can help candidates understand the architecture, navigate the codebase, and explain what each layer does. However, it should NOT reveal specific bug locations or provide fixes. Candidates should use the AI to form hypotheses and validate them through code inspection.
- **Real-World Relevance**: These bugs mirror common production issues:
  - CHAL-001: Timezone bugs are notoriously difficult and costly in real systems
  - CHAL-002: Scope/filtering bugs cause data leaks and incorrect business logic
  - CHAL-003: Status code mismatches break client error handling
  - CHAL-004: Missing filters cause data isolation violations
