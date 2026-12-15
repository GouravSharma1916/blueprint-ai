# Blueprint AI

Blueprint AI turns a short founder interview into a structured startup blueprint. It combines live competitor research with an AI-generated score, risk profile, MVP scope, build estimate, and go-to-market plan.

## Features

- Five-question founder interview
- Live competitor, market, Reddit, and failure research
- Structured 12-section startup analysis
- Risk and hidden-assumption assessment
- MVP build estimate and go-to-market strategy
- Clerk authentication and per-user blueprint history
- PDF export and blueprint chat
- Generated MVP source ZIP
- Request validation, body limits, and route-level rate limits

## Stack

- Next.js 16 App Router and React 19
- TypeScript and Tailwind CSS
- Clerk authentication
- Supabase PostgreSQL
- OpenRouter with DeepSeek
- Tavily research
- jsPDF and JSZip
- Vitest and GitHub Actions

## Local setup

Requirements:

- Node.js 22+
- npm 10+
- Clerk application
- Supabase project
- OpenRouter API key
- Tavily API key

1. Install dependencies:

   ```bash
   npm ci
   ```

2. Copy the environment template:

   ```bash
   cp .env.example .env.local
   ```

3. Fill in `.env.local` with your own credentials.
4. Apply [`supabase/schema.sql`](./supabase/schema.sql) to your Supabase project.
5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open `http://localhost:3000`.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Browser-side Clerk configuration |
| `CLERK_SECRET_KEY` | Yes | Server-side Clerk authentication |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only database access |
| `OPENROUTER_API_KEY` | Yes | Blueprint, chat, and MVP generation |
| `TAVILY_API_KEY` | Yes | Live research |

Never expose server-only keys through `NEXT_PUBLIC_` variables.

## Commands

```bash
npm run dev        # Development server
npm run lint       # ESLint
npm run typecheck  # TypeScript
npm test           # Unit tests
npm run audit      # Production dependency audit
npm run build      # Production build
npm start          # Production server
```

## Data model

The database schema is in [`supabase/schema.sql`](./supabase/schema.sql). It contains:

- `blueprints`: saved founder answers and generated output
- `mvp_generations`: cached generated files and verification details
- `build_interest`: founder interest responses and optional contact details

RLS is enabled. The application uses the Supabase service-role key only from server routes, and all user-scoped queries include the authenticated Clerk user ID.

## Security

- API keys remain server-only.
- API bodies are schema-validated and size-limited.
- AI and build routes are authenticated or rate-limited.
- Database errors are logged server-side without exposing internals to clients.
- Generated code is syntax-checked, but it is not a substitute for a full build and security review.

Report vulnerabilities privately through the repository owner's GitHub contact options rather than opening a public issue.

## Deployment

Configure the environment variables in Vercel, apply the Supabase schema, and deploy `main`. The CI workflow runs lint, type checking, tests, dependency audit, and production build for pull requests and pushes to `main`.

## License

No license has been selected yet. Until one is added, the repository owner retains all rights and reuse is not granted.
