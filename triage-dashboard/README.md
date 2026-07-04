# triage-dashboard

Next.js officer dashboard for CaseTriage. Handles appeal submission and provides a case management interface for human reviewers and approvers.

## What it does

- **/apply** — businesses submit resource allocation appeals
- **/** — officer queue dashboard with case list, AI pre-assessment summaries, and quota metrics
- **/cases/[id]** — full case detail view: AI recommendation, reasoning, supporting documents, and officer action panel (approve / reject / escalate)

Appeals are written to DynamoDB and queued on SQS. The `triage-appeal-bot` Lambda picks them up asynchronously and writes AI decisions back to DynamoDB, which the dashboard reads on next load.

## Architecture

```
Browser
  └── Next.js (App Router)
        ├── /app/api/appeals   → DynamoDB PutItem + SQS SendMessage
        ├── /app/api/decisions → DynamoDB TransactWriteItems + SQS re-queue
        └── /app/*             → Server components reading DynamoDB directly
```

## Local setup

```bash
npm install
cp .env.example .env.local  # fill in AWS credentials and table/queue names
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Required environment variables (see `.env.example`):

| Variable | Description |
|---|---|
| `AWS_REGION` | e.g. `ap-southeast-1` |
| `AWS_ACCESS_KEY_ID` | IAM credentials |
| `AWS_SECRET_ACCESS_KEY` | IAM credentials |
| `SQS_APPEALS_URL` | High-priority SQS queue URL |
| `SQS_APPEALS_NORMAL_URL` | Normal-priority SQS queue URL |

## Deploy on Vercel

```bash
vercel deploy
```

Set the environment variables above in the Vercel project settings.

## Project layout

```
triage-dashboard/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── appeals/route.ts     # POST — submit appeal
│   │   │   └── decisions/route.ts   # POST — officer decision
│   │   ├── apply/page.tsx           # Appeal submission form
│   │   ├── cases/[id]/page.tsx      # Case detail view
│   │   └── page.tsx                 # Officer queue dashboard
│   ├── components/                  # UI components
│   └── lib/                         # DynamoDB helpers, SLA, SQS
└── infra/                           # See root infra/ directory
```
