# Prompt: emergency-call-dashboard (Next.js)

Run it from the `emergency-call-dashboard` folder.

---

You are working on `emergency-call-dashboard`: Next.js 16 App Router, React 19, Tailwind 4, shadcn/ui. Emergency centers and admins use it to handle reports. Today it signs in with Supabase Auth and reads the database directly from the browser. The NestJS API has its own accounts and rules, so the two do not fit together. **Move the dashboard fully onto the NestJS API**, then add the features in part 3. Verify each problem in the code before changing it, and keep the current look.

## Why this comes first

- The browser runs `users.select("*")` with the public Supabase key. Row level security is off in the backend schema, so password hashes and medical data can reach the browser.
- Every center sees every report, and `updateReportStatus` writes to the table directly. That skips the API's permission check, the timeline and the notification to the person who reported.
- `center_id` holds the id from the API's `users` table, but the bell filters by the Supabase Auth id, so notifications do not match.
- `emergency_centers` is queried by `user_id` in two places, a column that does not exist in `scripts/001_create_schema.sql`.

The database can only be locked down (`003_lock_down.sql` in the backend) after this move.

## API contract

Base `${NESTJS_API_URL}/api`, header `Authorization: Bearer <token>`. Errors: `{ message, statusCode }`, `message` can be a string or an array.

| Call | Notes |
| --- | --- |
| `POST /auth/login` | `{ email, password, platform: "dashboard" }` → `access_token` (7 days), `refresh_token` (30 days, single use), `user` with `role` `center` or `admin`. Can return 429 and 503 |
| `POST /auth/refresh` | `{ refresh_token }` → new pair |
| `POST /auth/logout`, `GET /auth/me` | |
| `GET /reports` | `page, limit (max 100), status, emergencyType, severity`, admins also `unassigned=true` → `{ data, total, page, limit }`. Each report has `reporter { fullName, email, phoneNumber }`. Centers only get their own |
| `GET /reports/stats?days=7` | `{ data: { total, byStatus, openCritical, days, byType, byDay: [{ date, count }], avgResponseMinutes } }`. `byType`, `byDay` and `avgResponseMinutes` cover the chosen days. `avgResponseMinutes` can be null |
| `GET /reports/:id` | Adds `center`, `timeline`, `reporter`. While the report is open also medical data in `reporter` (`bloodType, allergies, conditions, medications, dateOfBirth, height, weight`) and `emergencyContacts` |
| `PATCH /reports/:id` | `status` (`Active\|In Progress\|Resolved`), `severity`, `note`. 409 if it was cancelled or changed meanwhile |
| `PATCH /reports/:id/assign` | Admin: `{ centerId }` |
| `DELETE /reports/:id` | Admin |
| `GET /notifications`, `GET /notifications/unread-count`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` | Use `is_read` and `report_id` |
| `GET /notifications/stream` | Server-Sent Events: `notification` (with `report`), `report` (current state of a report), `ping`. Closes after an hour |
| `GET /profile`, `PATCH /profile/center`, `PATCH /profile/admin` | |
| `PATCH /profile/password` | `{ currentPassword, newPassword }` |
| `GET /admin/stats`, `/admin/users`, `/admin/centers` | `page, limit`; lists return `{ data, total, page, limit }` |
| `POST /users/center`; `PATCH`, `DELETE /admin/centers/:id`; `PATCH /admin/centers/:id/activate` and `/deactivate`; `PATCH`, `DELETE /admin/users/:id` | Admin |

Report statuses: `Active`, `In Progress`, `Resolved`, `Cancelled` (new, set by the reporter only). Severity: `low, medium, high, critical`. Fields are camelCase. All details are in Swagger at `${NESTJS_API_URL}/docs`.

## Part 1: move to the API

1. **Session on the server.** Log in through a server action or route handler and keep both tokens in `httpOnly`, `secure` (in production), `sameSite=lax` cookies. Never expose them to browser code. Check the session in `proxy.ts` and again wherever data is read.
2. **One server-only API client** with typed responses. Refresh on 401 and make sure parallel requests share one refresh, because refresh tokens are single use. Refresh where cookies can be written (`proxy.ts`, server action or route handler), not while rendering a server component.
3. **Replace every Supabase call** in pages, `app/actions`, `hooks` and `components`. Use `/reports/stats` for cards and charts instead of loading all reports, and server-side pagination and filters in the table.
4. **Live updates:** a route handler that forwards `/notifications/stream` with the token from the cookie. Open it **once** in the dashboard shell and share it through context. Reconnect with increasing delay and refetch lists after each reconnect. Show a clear "Live updates lost" banner while disconnected.
5. Then delete the Supabase clients, packages, SQL scripts and environment variables, and update the README.

## Part 2: bugs to fix

1. `EmergencyAlert` holds one report, so a second emergency replaces the first. Use a queue and keep sounding until each one is acknowledged. The alarm is silent if the browser blocks audio: show an "Enable sound" button until audio works.
2. `console.log(report)` in `emergency-alert.tsx` prints personal data. Remove it.
3. The type icons are looked up without lowercasing in `notification-bell.tsx`, so they never match.
4. The report modal calls the note "Internal Notes", but the reporter sees it in the app. Rename it to "Message to reporter", show the existing note, and allow saving it without a status change.
5. "Forgot password?" links to `#`. Remove it until the API supports it.
6. `next.config.mjs` ignores TypeScript errors. Turn that off and fix the errors.
7. Remove the unused packages `g` and `pnpm`, and keep only one lockfile.

## Part 3: features

1. **Report detail for responders:** large location with map link, accuracy radius, call button, medical ID with allergies clearly highlighted, emergency contacts and the timeline.
2. **Severity:** badge, filter, editing, and open critical reports pinned on top and counted in the cards.
3. **Map** of open reports, colored by severity and updated live. Reports at `0,0` have no known location: list them separately, never draw them.
4. **Admin area** (admins only): platform statistics, a prominent **Unassigned reports** list with an "Assign to center" action, centers (create, edit, activate, deactivate, delete) and users. Confirm deletions.
5. **Average response time** card, showing "No data yet" for null.
6. **Change password** in settings.

## Done when

- `npx tsc --noEmit` and the build pass, and a search for `supabase` in the source finds nothing.
- You tested as center A, center B and admin: A cannot see or open B's reports, a new report rings without a reload, and an admin can assign an unassigned report.
- You list what changed and anything you could not verify. Then tell me that `003_lock_down.sql` can be run.
