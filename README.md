# Emergency Call Backend

The API for the Emergency Call project, built with NestJS 11 and TypeScript. It is meant to sit between the [Emergency Call mobile app](https://github.com/arditvezaj/emergency-call-app) and the Supabase database used by the [Emergency Call dashboard](https://github.com/arditvezaj/emergency-call-dashboard).

> **Status: early development.** This repository currently holds the NestJS project setup with a single test route. The reports endpoints and the Supabase connection are not here yet; see the [roadmap](#roadmap).

## Endpoints

| Method | Route | Response |
| --- | --- | --- |
| `GET` | `/` | `Hello World!` |

## Tech stack

| Area | Choice |
| --- | --- |
| Framework | NestJS 11 (Express) |
| Language | TypeScript |
| Tests | Jest, Supertest |
| Code style | ESLint, Prettier |
| Installed, not used yet | `@supabase/supabase-js`, `@nestjs/config` |

## Project structure

```
src/
  main.ts                  # Starts the server
  app.module.ts            # Root module
  app.controller.ts        # GET / route
  app.service.ts
  app.controller.spec.ts   # Unit test
test/
  app.e2e-spec.ts          # End-to-end test
```

## Getting started

Requirements: Node.js 20 or newer.

```bash
npm install
PORT=4321 npm run start:dev    # http://localhost:4321
```

Without `PORT`, the server uses port 3000. The mobile app expects the API on port 4321. The command above is for macOS and Linux; in Windows PowerShell, run `$env:PORT=4321; npm run start:dev`.

| Script | What it does |
| --- | --- |
| `npm run start:dev` | Starts the server and reloads on changes |
| `npm run build` | Compiles to `dist/` |
| `npm run start:prod` | Runs the compiled build |
| `npm test` | Runs the unit tests |
| `npm run test:e2e` | Runs the end-to-end tests |
| `npm run lint` | Runs ESLint and fixes what it can |
| `npm run format` | Formats the code with Prettier |

## Roadmap

- [ ] Connect to Supabase, with keys kept in environment variables
- [ ] `POST /reports` and `GET /reports`, which the mobile app already calls
- [ ] Input validation
- [ ] Authentication

## Related repositories

- [`emergency-call-app`](https://github.com/arditvezaj/emergency-call-app): Expo mobile app for reporting emergencies
- [`emergency-call-dashboard`](https://github.com/arditvezaj/emergency-call-dashboard): Next.js dashboard for emergency centers

## License

[MIT](LICENSE)
