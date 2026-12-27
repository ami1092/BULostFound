// Sets the photo bucket's CORS policy, so the frontend is allowed to upload photos straight to R2.
//
//   npm run r2:cors              apply the policy
//   npm run r2:cors -- --dry-run show the policy without changing anything
//
// The frontend's address comes from PORT in the frontend's env files (read the way Vite reads
// them in development: .env, .env.local, .env.development, .env.development.local; later files win).
// Add deployed sites with R2_CORS_ORIGINS in backend/.env, comma-separated, e.g. https://lostfound.example.edu
//
// Changing a bucket's settings needs an R2 API token with "Admin Read & Write". If the token in
// R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY is "Object Read & Write" only, put an admin token's keys in
// R2_ADMIN_ACCESS_KEY_ID / R2_ADMIN_SECRET_ACCESS_KEY; the server never uses them.

import "dotenv/config";
import { GetBucketCorsCommand, PutBucketCorsCommand } from "@aws-sdk/client-s3";
import { parse } from "dotenv";
import { existsSync, readFileSync } from "fs";
import path from "path";
import { makeR2Client } from "../storage";

const FRONTEND_DIR = path.resolve(__dirname, "../../../frontend");
const FRONTEND_ENV_FILES = [".env", ".env.local", ".env.development", ".env.development.local"];

/** PORT from the frontend's env files, the last one that sets it winning, as in Vite. */
function frontendPort(): number {
  let port: string | undefined;
  for (const file of FRONTEND_ENV_FILES) {
    const full = path.join(FRONTEND_DIR, file);
    if (existsSync(full)) port = parse(readFileSync(full)).PORT ?? port;
  }
  const value = Number(port);
  if (!port || !Number.isInteger(value) || value < 1 || value > 65535) {
    throw new Error(`Set PORT to the frontend's port number in ${path.join(FRONTEND_DIR, ".env")}`);
  }
  return value;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Add ${name} to backend/.env`);
  return value;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const port = frontendPort();
  const extra = (process.env.R2_CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  const origins = [`http://localhost:${port}`, `http://127.0.0.1:${port}`, ...extra];

  const rules = [
    {
      AllowedOrigins: origins,
      // PUT uploads a photo; GET and HEAD let pages load them
      AllowedMethods: ["PUT", "GET", "HEAD"],
      AllowedHeaders: ["Content-Type"],
      MaxAgeSeconds: 3600,
    },
  ];

  const bucket = required("R2_BUCKET");
  console.log(`CORS policy for bucket "${bucket}":`);
  console.log(JSON.stringify(rules, null, 2));
  if (dryRun) {
    console.log("Dry run: nothing was changed.");
    return;
  }

  const client = makeR2Client(
    required("R2_ACCOUNT_ID"),
    process.env.R2_ADMIN_ACCESS_KEY_ID || required("R2_ACCESS_KEY_ID"),
    process.env.R2_ADMIN_SECRET_ACCESS_KEY || required("R2_SECRET_ACCESS_KEY")
  );
  try {
    await client.send(new PutBucketCorsCommand({ Bucket: bucket, CORSConfiguration: { CORSRules: rules } }));
  } catch (err: any) {
    if (err?.name === "AccessDenied" || err?.$metadata?.httpStatusCode === 403) {
      throw new Error(
        "This R2 token can't change bucket settings. Create one with \"Admin Read & Write\" and put its keys in " +
          "R2_ADMIN_ACCESS_KEY_ID and R2_ADMIN_SECRET_ACCESS_KEY in backend/.env, or paste the policy above into " +
          "the bucket's Settings → CORS policy in the Cloudflare dashboard."
      );
    }
    throw err;
  }

  const saved = await client.send(new GetBucketCorsCommand({ Bucket: bucket }));
  console.log(`Saved. The bucket now allows: ${saved.CORSRules?.flatMap((r) => r.AllowedOrigins ?? []).join(", ")}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
