# Emergency Call Backend

The API for the Emergency Call project, built with NestJS 11, TypeScript and Supabase. It receives reports from the [Emergency Call mobile app](https://github.com/arditvezaj/emergency-call-app), assigns each one to the nearest matching emergency center, and alerts the center live in the [Emergency Call dashboard](https://github.com/arditvezaj/emergency-call-dashboard).

## Features

- **Emergency reports:** users send a type, GPS position, address and details. Centers and admins can filter reports and move them through Active, In Progress and Resolved. Users can share their live location and cancel a report nobody has started on
- **Nearest center:** each new report goes to the closest active center that can handle it, based on straight-line distance. Admins are alerted when there is none, and when a center is deleted its open reports move to another one
- **Live alerts:** centers and admins receive new reports and changes over one Server-Sent Events connection
- **Push notifications:** the reporter hears about a new status or message on the phone. The text leaves out the emergency type and the message, because others can read the lock screen
- **Authentication:** email and password login with bcrypt hashing, JWT access tokens (7 days) and rotating refresh tokens (30 days). Login and registration are rate limited
- **Roles:** `user`, `center` and `admin`. Users log in through the mobile app; centers and admins log in through the dashboard
- **Profiles and contacts:** medical details and emergency contacts for users, center details for centers
- **Admin tools:** platform statistics, plus managing users, centers and reports
- **API docs:** Swagger UI at `/docs`

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | NestJS 11 (Express) |
| Language | TypeScript |
| Database | Supabase (Postgres) |
| Authentication | Passport JWT, bcrypt |
| Validation | `class-validator`, `class-transformer` |
| Push notifications | Expo Push Service |
| API docs | Swagger (`@nestjs/swagger`) |
| Tests | Jest, Supertest |

## Endpoints

All routes start with `/api`. Protected routes need an `Authorization: Bearer <access_token>` header.

| Method | Route | Access |
| --- | --- | --- |
| `POST` | `/auth/register`, `/auth/login`, `/auth/refresh` | Public |
| `POST` | `/auth/logout` | Signed in |
| `GET` | `/auth/me` | Signed in |
| `POST` | `/reports` | Signed in |
| `GET` | `/reports/my` | Signed in |
| `GET` | `/reports` | Center (own reports), admin (all) |
| `GET` | `/reports/stats` | Center (own reports), admin (all) |
| `GET` | `/reports/:id` | Reporter, assigned center, admin |
| `PATCH` | `/reports/:id` | Center, admin |
| `PATCH` | `/reports/:id/assign` | Admin |
| `PATCH` | `/reports/:id/location`, `/reports/:id/cancel` | User |
| `DELETE` | `/reports/:id` | Admin |
| `GET` | `/profile` | Signed in |
| `PATCH` | `/profile` | User |
| `PATCH` | `/profile/center` | Center, admin |
| `PATCH` | `/profile/admin` | Admin |
| `PATCH` | `/profile/password` | Signed in |
| `DELETE` | `/profile` | User, center |
| `GET`, `POST` | `/contacts` | Signed in |
| `DELETE` | `/contacts/:id` | Signed in |
| `GET` | `/notifications`, `/notifications/unread-count`, `/notifications/stream` | Signed in |
| `PATCH` | `/notifications/:id/read`, `/notifications/read-all` | Signed in |
| `POST`, `DELETE` | `/notifications/push-token` | Signed in |
| `POST` | `/users/center` | Admin |
| `GET` | `/admin/stats`, `/admin/users`, `/admin/centers`, `/admin/reports` | Admin |
| `PATCH` | `/admin/users/:id`, `/admin/centers/:id` | Admin |
| `PATCH` | `/admin/centers/:id/activate`, `/admin/centers/:id/deactivate` | Admin |
| `DELETE` | `/admin/users/:id`, `/admin/centers/:id`, `/admin/reports/:id` | Admin |

## Project structure

```
src/
  main.ts            # Startup, validation and Swagger
  auth/              # Login, tokens, JWT and role guards
  users/             # User accounts and center creation
  profile/           # Profile, password and account deletion
  reports/           # Emergency reports and dispatch to a center
  notifications/     # Notifications and the live event stream
  push/              # Push notifications through Expo
  contacts/          # Emergency contacts
  admin/             # Admin routes
  supabase/          # Supabase client
  common/            # Roles, center types and shared helpers
supabase/
  schema.sql         # Database for a new project
  migrations/        # Changes for an existing database
docs/prompts/        # Prompts for the matching app and dashboard work
```

## Getting started

Requirements: Node.js 20 or newer, and a Supabase project.

1. **Set up the database** in the Supabase SQL editor.
   - New project: run `supabase/schema.sql`.
   - Existing project: run `supabase/migrations/002_dispatch_features.sql`, then `004_push_tokens.sql`.
   - Once the dashboard uses this API instead of reading tables directly: run `supabase/migrations/003_lock_down.sql`. Until then the public key can read and change all data.

2. **Add environment variables.** Copy `.env.example` to `.env` and fill it in; the file explains each value. `SUPABASE_SERVICE_ROLE_KEY` must be a secret key, never a publishable one. It has full access to the database, so keep it on the server and out of git.

3. **Install and run:**

   ```bash
   npm install
   npm run start:dev    # http://localhost:4321/docs
   ```

Without `PORT`, the server uses port 3000.

| Script | What it does |
| --- | --- |
| `npm run start:dev` | Starts the server and reloads on changes |
| `npm run build` | Compiles to `dist/` |
| `npm run start:prod` | Runs the compiled build |
| `npm test` | Runs the unit tests |
| `npm run test:e2e` | Runs the end-to-end test |
| `npm run lint` | Runs ESLint and fixes what it can |
| `npm run format` | Formats the code with Prettier |

## Related repositories

- [`emergency-call-app`](https://github.com/arditvezaj/emergency-call-app): Expo mobile app for reporting emergencies
- [`emergency-call-dashboard`](https://github.com/arditvezaj/emergency-call-dashboard): Next.js dashboard for emergency centers

## License

[MIT](LICENSE)
