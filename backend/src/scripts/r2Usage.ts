// Prints how much of the photo bucket is used. Only reads; the server doesn't need to be running.
//
//   npm run r2:usage

import "dotenv/config";
import { bucketUsage } from "../storage";

/** A size in the largest unit that fits, e.g. "1.50 GB" (1024-based, like MAX_BUCKET_BYTES). */
function formatBytes(bytes: number): string {
  const units = ["bytes", "KB", "MB", "GB"];
  let unit = 0;
  while (bytes >= 1024 && unit < units.length - 1) {
    bytes /= 1024;
    unit++;
  }
  return `${unit === 0 ? bytes : bytes.toFixed(2)} ${units[unit]}`;
}

async function main() {
  const { usedBytes, limitBytes, full } = await bucketUsage();
  const percent = ((usedBytes / limitBytes) * 100).toFixed(2);
  console.log(`${formatBytes(usedBytes)} of ${formatBytes(limitBytes)} used (${percent}%)`);
  if (full) console.log("The bucket is full: new photos are being refused.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
