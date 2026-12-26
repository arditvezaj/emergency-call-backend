# Emergency Call Backend

NestJS API for the Emergency Call mobile app and dashboard. Swagger is at `/docs`.

## Project setup

1. `npm install`
2. Copy `.env.example` to `.env` and fill it in. `SUPABASE_SERVICE_ROLE_KEY` must be a secret key, never a publishable one.
3. Database, in the Supabase SQL editor:
   - New project: run `supabase/schema.sql`.
   - Existing project: run `supabase/migrations/002_dispatch_features.sql`, then `004_push_tokens.sql`.
   - Once the dashboard uses this API instead of reading tables directly: run `supabase/migrations/003_lock_down.sql`. Until then the public key can read and change all data.

Prompts for the matching app and dashboard work are in `docs/prompts/`.

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```
