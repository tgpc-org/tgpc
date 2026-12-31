# D1 migrations

Auth tables for Better Auth (`tgpc-auth` D1 database, binding `AUTH_DB`).

```bash
cd react-ui
npx wrangler d1 migrations apply tgpc-auth --local   # local dev (.wrangler/state)
npx wrangler d1 migrations apply tgpc-auth --remote  # production
```

Remote migrations only touch the auth database; they do not deploy the site.
Keep `0001_auth.sql` in sync with the Better Auth config in
`worker/lib/siteAuth.ts` (rerun `getMigrations` if core tables change).
