import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { parseEnv } from "node:util";
const base = process.argv[2] || path.join(os.homedir(), "Desktop", "PinPitch");
function choose(dir, re) {
  const folder = path.join(base, dir);
  if (!fs.existsSync(folder)) return;
  const names = fs.readdirSync(folder).filter((x) => re.test(x));
  if (names.length === 1) return path.join(folder, names[0]);
  console.log("Expected one matching file in " + dir + ". Skipping.");
}
const env = choose("Secrets", /^(\.env(\.local)?|.+\.env)$/i);
if (env && !fs.existsSync(".env.local")) {
  const fields = parseEnv(fs.readFileSync(".env.example", "utf8"));
  const input = parseEnv(fs.readFileSync(env, "utf8"));
  const key = input.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (key && !key.startsWith("sb_publishable_"))
    throw new Error(
      "Use the Supabase publishable key, never the service role key.",
    );
  const privateValues = [
    "TAVILY_API_KEY",
    "CLOUDFLARE_API_TOKEN",
    "IMPORT_DATABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "GOOGLE_CLIENT_SECRET",
  ]
    .map((k) => input[k])
    .filter(Boolean);
  for (const [k, v] of Object.entries(input))
    if (
      k.startsWith("NEXT_PUBLIC_") &&
      v &&
      (/sb_secret_|postgres(ql)?:\/\/|tvly-|GOCSPX-/i.test(v) ||
        privateValues.includes(v))
    )
      throw new Error("Unsafe public configuration. Check " + k);
  const output = Object.entries(fields)
    .map(
      ([k, v]) =>
        k + "=" + JSON.stringify(input[k] ?? v).replaceAll("$", "\\$"),
    )
    .join("\n");
  fs.writeFileSync(".env.local", output + "\n", { mode: 0o600, flag: "wx" });
  console.log(
    "Created ignored .env.local. Review public values before building.",
  );
}
const logo = choose("Assets", /\.(png|webp|jpe?g|svg)$/i);
if (logo && !fs.existsSync("public/brand" + path.extname(logo).toLowerCase())) {
  fs.copyFileSync(
    logo,
    "public/brand" + path.extname(logo).toLowerCase(),
    fs.constants.COPYFILE_EXCL,
  );
  console.log("Installed local brand image.");
}
