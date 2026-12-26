# Prompt: emergency-call-app (Expo)

Run it from the `emergency-call-app` folder.

---

You are working on `emergency-call-app`: Expo SDK 54, expo-router, Redux Toolkit Query, react-hook-form, i18next. It lets people report emergencies to a NestJS API. The backend was just updated. Fix the bugs in part 1 first, then build part 2. Keep the existing folder structure, theme colors and components, and put every new text through `t()` in all existing languages. Verify each bug in the code before changing it.

**Rule above all others:** the user may be in danger. Never show success before the server confirmed it, never block on something optional, and always offer a phone call when sending fails.

## API contract

Base path `/api`, header `Authorization: Bearer <token>`. Successful report, contact and notification reads return `{ success, data }`. Errors return `{ message, statusCode }`, where `message` can be a string or an array of strings.

| Call | Notes |
| --- | --- |
| `POST /reports` | `emergencyType, latitude, longitude, locationAddress, details`, optional `severity` (`low\|medium\|high\|critical`), `locationAccuracy` (meters). `centerId: null` in the answer means no center is assigned yet and admins were alerted. Send `0,0` only when the location is unknown |
| `GET /reports/my` | Own reports |
| `GET /reports/:id` | Report + `center { centerName, phoneNumber, emergencyPhoneNumber }` (or null) + `timeline [{ type, fromStatus, toStatus, note, createdAt }]`; types: `created, assigned, status_changed, location_updated, cancelled` |
| `PATCH /reports/:id/location` | `latitude, longitude, locationAccuracy?, locationAddress?`. 409 once the report is closed |
| `PATCH /reports/:id/cancel` | Only while `Active`, otherwise 409 |
| `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` | Now available to app users. Sent when the status of their report changes or the center writes a message. Read flag: `is_read`; count: `data.count` |
| `POST /notifications/push-token` `{ token, language }`, `DELETE /notifications/push-token` `{ token }` | Registers or removes the Expo push token of this phone. `language` is `sq`, `en` or `sr`. A push has `data.reportId` |
| `PATCH /profile/password` | Now needs `currentPassword` and `newPassword`. Ends other sessions |
| `DELETE /profile` | Deletes the own account |

Statuses: `Active`, `In Progress`, `Resolved`, `Cancelled` (new). Login can return 429 (too many attempts) and 503 (service unavailable).

## Part 1: bugs to fix

1. **Wrong location is sent.** In `src/app/add-report.tsx`, coordinates are only stored after reverse geocoding, so a geocoding failure sends `0,0`. Store the GPS fix first and treat the address as optional. When permission is denied the screen still says "Exact GPS coordinates acquired": show the real state, with a button to open settings and a field to type the address. Still allow sending.
2. **Crash when offline.** `t(error.data.message)` throws when there is no response. Write one helper that turns any RTK Query error into a readable text (no network, 429, 503, array messages) and use it everywhere.
3. **"Call Dispatch Directly" does nothing.** `src/app/report-success.tsx` only shows an alert. Pass the report id to the screen, load `GET /reports/:id` and call `center.emergencyPhoneNumber`, then `center.phoneNumber`, then the national number for that emergency type (reuse the numbers in `ServicesList.tsx`).
4. **"Help is on the way" can be false.** Show it only when the status is `In Progress`. Before that say the report was received; if `centerId` is null, tell the user to call.
5. **Deleting the account fails.** The app calls `DELETE /auth/users/:id`, which does not exist. Use `DELETE /profile` without an id.
6. **Contacts never load.** `getContacts` and `createContact` expect the bare data but the API wraps it in `{ success, data }`. Add `transformResponse`.
7. **Random logouts.** In `api-slice.ts`, two requests that get a 401 together both refresh, and refresh tokens are single-use. Share one refresh promise. Clear the session only when the refresh itself returns 401, never on network errors or 5xx.
8. **API address is hardcoded** to `http://10.0.2.2:4321/api`, which only works in the Android emulator. Use `EXPO_PUBLIC_API_URL` and add `.env.example`.
9. **Misleading text.** The home screen says SOS alerts "all emergency contacts immediately". It does not. Correct the text.
10. Add the `expo-location` config plugin with a clear permission text to `app.json`. Remove the unused package `c`. Run `npm install`; `react-native-toast-message` is declared but was not installed.

## Part 2: features

1. **Live report screen** at `/report/[id]`: status, center with call button, timeline and the latest note. Refetch every 10 seconds while the screen is focused and the report is open, and stop when it is closed. Open it after sending and from "My Reports".
2. **Location sharing while the report is open:** watch the position in the foreground and call `PATCH /reports/:id/location` when the user moved more than 25 m or the accuracy improved clearly, at most every 10 seconds. Show that sharing is on and let the user stop it. Stop on 409.
3. **Severity:** a simple question such as "Is someone's life in danger right now?" (yes = `critical`). It must be optional and must not slow down sending.
4. **Cancel false alarm:** with confirmation, only while `Active`. On 409 explain that help is already responding and offer the call.
5. **Notifications:** bell with unread count, list, and mark as read.
6. **Failed sends:** keep the report, retry when the connection returns, and show "Not sent yet" with a large call button. After a timeout, check `GET /reports/my` before retrying so the same emergency is not reported twice. Do not silently send a stored report after a long time; ask first.
7. **Message emergency contacts:** after sending, offer a prefilled SMS with a map link to the saved contacts (`expo-sms`). The user confirms it.
8. **Change password** screen in settings.

## Done when

- `npx tsc --noEmit` and `npx expo lint` pass.
- You tested on a simulator: location denied, no network, no center assigned, status changed by a center, and cancel.
- You list what changed and anything you could not verify.
