# Emergency Call Backend

The API for the Emergency Call project, built with NestJS 11, TypeScript and Supabase. It receives reports from the [Emergency Call mobile app](https://github.com/arditvezaj/emergency-call-app), assigns each one to the nearest matching emergency center, and creates the notifications shown in the [Emergency Call dashboard](https://github.com/arditvezaj/emergency-call-dashboard).

## Features

- **Emergency reports:** users send a type, GPS position, address and details. Centers and admins can filter reports and move them through Active, In Progress and Resolved
- **Nearest center:** each new report goes to the closest active center of the right type (police, fire or ambulance), based on straight-line distance
- **Notifications:** a new report creates a notification for its center, which the dashboard can receive through Supabase Realtime
- **Authentication:** email and password login with bcrypt hashing, JWT access tokens (7 days) and rotating refresh tokens (30 days)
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
| `PATCH` | `/reports/:id` | Center, admin |
| `DELETE` | `/reports/:id` | Admin |
| `GET` | `/profile` | Signed in |
| `PATCH` | `/profile` | User |
| `PATCH` | `/profile/center` | Center, admin |
| `PATCH` | `/profile/admin` | Admin |
| `PATCH` | `/profile/password` | Signed in |
| `DELETE` | `/profile` | User, center |
| `GET`, `POST` | `/contacts` | Signed in |
| `DELETE` | `/contacts/:id` | Signed in |
| `GET` | `/notifications` | Center, admin |
| `PATCH` | `/notifications/:id/read` | Center, admin |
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
  reports/           # Emergency reports and nearest-center lookup
  notifications/     # Center notifications
  contacts/          # Emergency contacts
  admin/             # Admin routes
  supabase/          # Supabase client
  common/enums/      # Roles and center types
supabase/
  schema.sql         # Database tables and indexes
```

## Getting started

Requirements: Node.js 20 or newer, and a Supabase project.

1. **Set up the database.** Run `supabase/schema.sql` in the Supabase SQL editor. For live notifications, also add the `notifications` table to the `supabase_realtime` publication.

2. **Add environment variables.** Create `.env` in the project root:

   ```env
   PORT=4321
   SUPABASE_URL=https://<project-ref>.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
   JWT_SECRET=<long-random-string>
   # Optional: receives the notification when no matching center is found
   DEFAULT_CENTER_ID=<center-user-id>
   ```

   The service role key has full access to the database, so keep it on the server and out of git.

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
| `npm run lint` | Runs ESLint and fixes what it can |
| `npm run format` | Formats the code with Prettier |

## Related repositories

- [`emergency-call-app`](https://github.com/arditvezaj/emergency-call-app): Expo mobile app for reporting emergencies
- [`emergency-call-dashboard`](https://github.com/arditvezaj/emergency-call-dashboard): Next.js dashboard for emergency centers

## License

[MIT](LICENSE)
