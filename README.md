# PinPitch

Discover local businesses with no independent website listed. Research a lead, create a concept, write a pitch and track the conversation in one freelancer workspace.

![PinPitch search page with a Thane-inspired shopping street](docs/home.webp)

## Local development

In this checkout, use Node.js 22.18 or 24 and npm.

```sh
npm ci
npm run setup
npm run dev
```

Open [PinPitch](http://localhost:3000). The landing-page search opens Discover. **Try demo** opens a separate fictional workspace. Develop and verify changes in this folder before pushing them to GitHub.

The setup command reads `Secrets/env.example` or a single dotenv file from `Secrets/` and copies allowlisted settings to an ignored `.env.local`. It preserves an existing local configuration. To use assets from a different directory, run `npm run setup -- "D:/path/to/PinPitch"`. The supplied PinPitch logo is bundled as an optimized WebP and a favicon. A local brand image can override the bundled wordmark symbol.

Private provider tokens, OAuth client JSON and the database connection string belong in the ignored local files. Next.js exposes variables prefixed with `NEXT_PUBLIC_` to the browser. Use a Supabase publishable key and restrict the Geoapify browser key to your approved origins. Keep the import database URL on the development machine.

The fictional demo needs no credentials. Select Butter & Bloom, run sample research, edit a concept, prepare a pitch, simulate a reply and schedule a meeting. Its CRM data and preview links stay in that browser. Reset it from the freelancer account menu under **Profile & settings**.

## Connect Supabase and live data

1. On a fresh project, run [the base schema](supabase/schema.sql), followed in order by [001_discovery.sql](supabase/migrations/001_discovery.sql) and [002_freelancer_crm.sql](supabase/migrations/002_freelancer_crm.sql). Each file runs once in its own transaction. For an original PinPitch database with the base schema already installed, apply only the two migrations. The CRM migration copies existing freelancer data into owner-protected relational tables.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. Enable Google in Supabase Auth. Put the provider client ID and secret in Supabase, and copy its exact callback URL to the Google web client. Allow `http://localhost:3000/auth/callback` and any exact deployment callback in Supabase redirect URLs.
3. Import a small geographic region as described below. Then set `NEXT_PUBLIC_APP_MODE=live`, restart the app and open Discover. Visitors can browse. Google sign-in enables saving, enrichment and publishing. The separate `/sample` route always uses fictional leads.
4. Optional Geoapify geocoding supports additional locations. Search returns results only inside imported coverage. Built-in centres include Thane, Thane West, Majiwada, Vartak Nagar and Naupada.

### Import places on your computer

Use Python 3.11+ and a local virtual environment. Git ignores `.venv/`. On Windows use `py` in place of `python` if needed.

```sh
python -m pip install -r scripts/requirements.txt
python -m unittest discover -s scripts
python scripts/import_places.py
```

DuckDB reads the selected Overture Places release from public S3. The first run needs internet access for httpfs and Parquet data. Use `--file path/to/places.parquet` for a local copy. The default box covers the Thane area. Coordinates are west, south, east, north. Start small, check the dry-run count and disk use, and update the release when snapshots rotate.

Set `IMPORT_DATABASE_URL` locally to the SSL Supabase Postgres connection string with a URL-encoded password. Use the project’s Session pooler on IPv4-only networks. The importer preserves an explicitly configured `verify-full` SSL mode and CA certificate. Run `python scripts/import_places.py --apply`. This upserts by ID in one transaction. Refreshes leave old rows in place, so review stale or closed businesses separately. Keep this URL off deployment hosts.

Places data comes from the [Overture Maps Foundation and contributors](https://docs.overturemaps.org/guides/places/) under the [published source licences](https://docs.overturemaps.org/attribution/). The public places table includes any imported business contact fields. Review the data before making it public. Google Maps is linked for manual verification. PinPitch does not scrape Google reviews.

## Navigation

| Route | Purpose |
| --- | --- |
| / and /auth | Search, product walkthrough and Google sign-in |
| /discover | Radius, category, contact filter, ranked cards and interactive map |
| /leads/[id] | Contact details, score breakdown, website status, research and pitch editor |
| /leads/[id]/demo | Edit a template, switch mobile preview, copy a builder prompt, publish or revoke |
| /demo/[slug] | Unofficial concept. Live snapshots expire after seven days |
| /pipeline | Drag leads between stages, save notes and follow-ups, review replies, schedule calls |
| /demos and /meetings | Saved concepts and scheduled appointments |
| /analytics and /settings | Stage counts, won revenue, pitch language and profile |

Search ranks up to 25 opportunities from the nearest 500 matching records. Website and contact filters run before the database limit. Scores combine website evidence, contacts, preferred sectors, the five closest same-category peers within 2 km and distance. The map shows the search radius. Pan and choose **Search this area** to search around a new centre. Website absence is unverified until you check it. Marking a site found or setting Do not contact excludes the lead from your search results.

## Optional integrations

### Business research

In a business profile, open **Research** and run a report. Existing reports can be upgraded using **Refresh research**. Each saved report includes the business summary, offerings, customers, digital presence, publisher-specific review evidence, website opportunities and nearby comparisons. The timestamp records when PinPitch checked the sources. The report is stored in the existing freelancer-owned `business_analyses` row. Opening it again uses the saved copy.

| Source | What it contributes |
| --- | --- |
| [Overture Places](https://docs.overturemaps.org/guides/places/) and Supabase PostGIS | Recorded address and contacts, category, distinct nearby businesses, distances and listed websites |
| [Geoapify Place Details](https://apidocs.geoapify.com/docs/place-details/place-details/) | Hours, website and contacts when a nearby map feature matches the business name |
| [Tavily Search](https://docs.tavily.com/documentation/api-reference/endpoint/search) and [Extract](https://docs.tavily.com/documentation/api-reference/endpoint/extract) | Separate business and reputation searches, an additional Indian directory lookup when a rating is missing, and targeted reading of matched pages |
| [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/features/json-mode/) | Optional structured synthesis. Each accepted finding must reference a supplied source and a supporting passage present in that source |

A full check uses up to five reservations from the shared daily web budget, including the Geoapify lookup, and one AI reservation. Business records and matched source excerpts still populate the report if synthesis is unavailable. Ratings remain attached to their publishers. A rating is displayed only when its associated count is available and the extracted figures agree. Nearby records are potential comparisons. Category overlap alone cannot establish direct competition.

- Tavily and Cloudflare Workers AI run server-side on authenticated research requests. Only public business context is used. Review sources and drafts before sharing. Without keys or on provider failure the app keeps category suggestions and templates. Daily project caps limit attempts and do not guarantee provider quotas. Use free accounts only and leave optional credentials blank if unavailable.
- Keep `NEXT_PUBLIC_ENABLE_WORKSPACE=false` on public deployments. For private tests use a separate Google testing project with Gmail and Calendar APIs enabled. Add test users and the exact localhost origin, set the public client ID and enable the flag. The browser requests gmail.send, gmail.readonly or calendar.events.owned on demand. Tokens are used in memory. Test only with addresses you control.
- Reply checks are manual. A local keyword classifier suggests a stage for review. No mailbox text is sent to AI. Booking requires an agreed time and confirmation. With Workspace disabled, meetings are recorded internally. Gmail and Calendar actions in live mode can send real messages or invites.

## Development and deployment

Next.js App Router, React, TypeScript, Tailwind CSS, Radix, Mapcn, MapLibre, GSAP, Motion, TanStack Query, dnd-kit, React Hook Form, Zod, Recharts and Supabase. [Mapcn](https://www.mapcn.dev/) is included with its [MIT licence](lib/mapcn-LICENSE). The MapLibre worker is copied from npm on install.

```sh
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
```

For a personal recruiter demo, import the repository in Vercel using the Next.js defaults and sample mode. No external credentials are required. Check current plan eligibility before any commercial use. Rebuild after changing public variables.

Profiles, saved leads, website checks, research, outreach threads, history, follow-ups and meetings use freelancer-owned rows with row-level security. Lead edits update the affected fields and related records in one transaction. Run [the RLS regression](tests/freelancer_rls.sql) with psql on a migrated local Supabase database to check two-user isolation and partial updates. Public previews contain only the business name, address and editable concept fields. Anyone with an unexpired link can read those fields. Revoke a link from the editor to remove access.
