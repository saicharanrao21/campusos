# Driver app UI specification

## Product promise
A driver sees only today's assigned trip, student pickup/drop roster and emergency controls.

## Navigation
Bottom navigation: Trip, Students, Alerts, Profile.

## Core screens
1. Secure sign in and assigned vehicle/route.
2. Trip home: start checklist, assigned route, vehicle details, trip state.
3. Route: ordered stops, map, ETA if GPS integration is active; graceful fallback if unavailable.
4. Student roster: minimum necessary name/photo or approved identifier, pickup/drop status.
5. Boarding: mark boarded/dropped with timestamp and idempotent event; guardian/authorized pickup verification where configured.
6. Incident/SOS: quick emergency action, location capture only with permission, escalation status.
7. Trip completion: reconciliation of expected vs actual boarding events, exceptions and submit.
8. Profile/settings: language, accessibility, device/session.

## UX rules
Never show fee, marks, health notes or unrelated student data. Driver sees only assigned trip and approved student list. Provide clear GPS unavailable and offline queue states. Emergency action must be obvious but protected against accidental activation.
