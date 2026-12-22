# PinPitch

Discover local businesses with no independent website listed. Research a lead, create a concept, write a pitch and track the conversation in one freelancer workspace.

![PinPitch search page with a Thane-inspired shopping street](docs/home.webp)

## Try it without accounts

Use Node.js 24 and npm. In a terminal outside your existing assets folder, run

```sh
git clone https://github.com/vinayak1497/PinPitch.git PinPitch-app
cd PinPitch-app
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) and choose **Try demo**. Search Thane, select Butter & Bloom, open Research, then build a concept and prepare a pitch. In Pipeline, select the card, simulate a reply and choose a future meeting time. Settings can reset the sample.

The sample uses fictional businesses. It works without credentials, a billing account or a credit card. Sample leads and concept links stay in the same browser and origin. Sample outreach and meetings never contact anyone. Mapcn uses network tiles with a relative-position view if the map is unavailable.

## Use an existing logo and configuration

Run `npm run setup` before starting the server. The optional setup looks under your home directory in `Desktop/PinPitch`. For a relocated Desktop, run `npm run setup -- "D:/path/to/PinPitch"`.

- **Assets** should contain one trusted logo in PNG, JPEG, SVG or WebP format. Use a transparent symbol alongside the built-in wordmark. The app displays the bundled pin symbol if no local logo is found.
- **Secrets** should contain a single dotenv file named `.env`, `.env.local` or ending in `.env`. Setup imports only fields named in [.env.example](.env.example) and skips an existing `.env.local`. Edit that file directly after setup. Restart Next.js after changes.
- Git ignores both folders, `.env.local` and the installed `public/brand.*`. Assets in public are visible to visitors. A remote build needs its own copy of the approved logo. Never put credentials in public files.
- All `NEXT_PUBLIC_` values are browser-visible. Use the Supabase publishable key and an origin-restricted Geoapify browser key. Keep API tokens and the import connection string private. Never set a service role key in the app.

## Connect Supabase and live data

1. On a fresh project run [supabase/schema.sql](supabase/schema.sql) once in SQL Editor. It creates public places with a PostGIS index, private workspaces, expiring demo snapshots and request counters. Review existing tables before running it on an existing schema.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local`. Enable Google in Supabase Auth. Put the provider client ID and secret in Supabase, and copy its exact callback URL to the Google web client. Allow `http://localhost:3000/auth/callback` and any exact deployment callback in Supabase redirect URLs.
3. Import a small geographic region as described below. Then set `NEXT_PUBLIC_APP_MODE=live`, restart the app and open Discover. Visitors can browse. Google sign-in enables saving, enrichment and publishing. The separate `/sample` route always uses fictional leads.
4. Optional Geoapify geocoding supports additional locations. Search returns results only inside imported coverage. Built-in centres include Thane, Thane West, Majiwada, Vartak Nagar and Naupada.

### Import places on your computer

Use Python 3.11+ and a local virtual environment outside the repo. On Windows use `py` in place of `python` if needed.

```sh
python -m pip install -r scripts/requirements.txt
python -m unittest discover -s scripts
python scripts/import_places.py
```

DuckDB reads the selected Overture Places release from public S3. The first run needs internet access for httpfs and Parquet data. Use `--file path/to/places.parquet` for a local copy. The default box covers the Thane area. Coordinates are west, south, east, north. Start small, check the dry-run count and disk use, and update the release when snapshots rotate.

Only when ready, set `IMPORT_DATABASE_URL` locally to the SSL Supabase Postgres connection string with a URL-encoded password. Run `python scripts/import_places.py --apply`. This upserts by ID in one transaction. Refreshes leave old rows in place, so review stale or closed businesses separately. Keep this URL off deployment hosts.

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

Search ranks up to 25 candidates from the nearest 500 matching records. Scores combine website evidence, contacts, preferred sectors, nearby competitors and distance. Opening a profile checks up to five same-category peers within 2 km, so details can differ from the search estimate. Website absence is unverified until you check it. Marking a site found or setting Do not contact excludes the lead from your search results.

## Optional integrations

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

Each signed-in freelancer has one owner-protected JSON workspace for this small MVP. Concurrent edits across devices use last-write-wins. Public previews contain only the business name, address and editable concept fields. Anyone with an unexpired link can read those fields. Revoke a link from the editor to remove access.
