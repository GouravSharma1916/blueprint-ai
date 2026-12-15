# Contributing

## Development

1. Install Node.js 22 and npm 10 or newer.
2. Run `npm ci`.
3. Copy `.env.example` to `.env.local` and provide development credentials.
4. Apply `supabase/schema.sql`.
5. Run `npm run dev`.

## Validation

Before opening a pull request, run:

```bash
npm run lint
npm run typecheck
npm test
npm run audit
npm run build
```

Keep changes focused, add tests for behavior changes, and do not commit secrets or generated build artifacts.
