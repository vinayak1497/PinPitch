"""Extract a small Overture Places region. No database writes without --apply."""
import argparse
import json
import os
import re
from urllib.parse import urlparse

import duckdb
from dotenv import load_dotenv


def category(label):
    value = label.replace("_", " ").title()
    for pattern, name in [
        ("cafe|coffee shop", "Café"), ("bakery", "Bakery"),
        ("fitness|gymnasium|^gym$", "Fitness"), ("florist|flower shop", "Florist"),
        ("salon|barber", "Salon"), ("school|education|tutor", "Education"),
        ("boutique|clothing store", "Boutique")
    ]:
        if re.search(pattern, value, re.I):
            return name
    return value


def extract(db, src, box, minimum, release):
    west, south, east, north = box
    if not (-180 <= west < east <= 180 and -90 <= south < north <= 90 and 0 <= minimum <= 1):
        raise ValueError("Invalid bounding box or confidence")
    # Overture places are points. Use the midpoint of the point bbox for
    # sub-metre precision without loading the spatial extension or geometry.
    result = db.execute("""
      SELECT id, names."primary", concat_ws(', ',addresses[1].freeform,addresses[1].locality),
        coalesce(taxonomy."primary",basic_category,'other'),
        (bbox.ymin::double+bbox.ymax)/2,(bbox.xmin::double+bbox.xmax)/2,
        websites, socials[1], phones[1], emails[1], confidence, to_json(sources)
      FROM read_parquet(?,hive_partitioning=false)
      WHERE bbox.xmin BETWEEN ? AND ? AND bbox.ymin BETWEEN ? AND ?
        AND confidence >= ? AND coalesce(operating_status,'open') NOT IN ('permanently_closed','temporarily_closed')
        AND length(trim(names."primary")) > 0
    """, [src, west, east, south, north, minimum])
    while batch := result.fetchmany(1000):
        for uid, name, address, label, lat, lng, sites, social, phone, email, score, sources in batch:
            website = None
            for url in sites or []:
                if not url or not url.strip():
                    continue
                url = url.strip()
                if '://' not in url:
                    url = 'https://' + url
                try:
                    parsed = urlparse(url)
                    host = (parsed.hostname or '').lower()
                except ValueError:
                    continue
                if parsed.scheme not in ('http', 'https') or '.' not in host:
                    continue
                if re.search(r'(^|\.)(instagram\.com|facebook\.com|wa\.me|linkedin\.com|x\.com|twitter\.com)$', host):
                    social = social or url
                else:
                    website = website or url
            phone = re.sub(r'[^\d+]', '', phone or '') or None
            email = (email or '').strip() or None
            # Keep per-record source attributions supplied by Overture.
            credits = [{k: s[k] for k in ('dataset', 'record_id', 'license') if s.get(k)}
                       for s in json.loads(sources or '[]')]
            yield (uid, name.strip(), address or "Address unavailable", category(label),
                   lat, lng, website, social, phone, email, "Overture Maps " + release, score,
                   json.dumps(credits))


def main():
    load_dotenv(".env.local", interpolate=False)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--file", help="Read an already downloaded Places Parquet file")
    args = parser.parse_args()
    db = duckdb.connect()
    release = os.getenv("OVERTURE_RELEASE") or "2026-12-16.0"
    if not re.fullmatch(r'\d{4}-\d\d-\d\d\.\d+', release):
        raise ValueError("Check OVERTURE_RELEASE")
    src = args.file
    if not src:
        db.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
        src = f"s3://overturemaps-us-west-2/release/{release}/theme=places/type=place/*.parquet"
    rows = extract(db, src, list(map(float, os.getenv("OVERTURE_BBOX", "72.85,19.10,73.10,19.36").split(","))),
                   float(os.getenv("OVERTURE_MIN_CONFIDENCE", ".70")), release)
    if not args.apply:
        flags = [row[6] is None for row in rows]
        print(f"Dry run: {len(flags)} places, {sum(flags)} without independent websites listed")
        return
    import psycopg
    uri = os.environ.get("IMPORT_DATABASE_URL", "").replace(r'\$', '$')
    if not uri:
        raise SystemExit("Set IMPORT_DATABASE_URL locally before using --apply")
    fields = "id,name,address,category,lat,lng,website,social,phone,email,source,confidence,source_credits"
    try:
        from psycopg.conninfo import conninfo_to_dict
        mode = conninfo_to_dict(uri).get("sslmode", "require")
        if mode not in ("require", "verify-ca", "verify-full"):
            raise SystemExit("Use SSL for the import connection")
        with psycopg.connect(uri, sslmode=mode, connect_timeout=15) as conn:
            with conn.cursor() as cur:
                cur.execute(f"create temp table incoming as select {fields} from public.places with no data")
                with cur.copy(f"copy incoming ({fields}) from stdin") as writer:
                    for row in rows:
                        writer.write_row(row)
                changes = ','.join(f"{x}=excluded.{x}" for x in fields.split(',')[1:])
                cur.execute(f"""insert into public.places ({fields})
                    select distinct on(id) * from incoming order by id,confidence desc
                    on conflict (id) do update set {changes}""")
                count = cur.rowcount
    except psycopg.Error as err:
        raise SystemExit(f"Import failed ({err.sqlstate or 'connection'}). Check URL, SSL and schema.") from None
    print(f"Committed {count} places. No records were deleted.")


if __name__ == "__main__":
    main()
