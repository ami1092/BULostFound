// Item photos live in a Cloudflare R2 bucket, reached through R2's S3-compatible API.
// The browser never sees the R2 keys: it asks the backend for a short-lived upload link,
// sends the photo straight to R2 with it, and then saves the photo's public URL on the post.
//
// Settings (backend/.env): R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL.

import { DeleteObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "crypto";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** The photo types people may upload, and the file extension each is saved with. */
export const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

/** How long an upload link works, in seconds. */
const UPLOAD_LINK_SECONDS = 5 * 60;

/** Once the bucket holds this much, no more photos are accepted (R2's free tier is 10 GB). */
export const MAX_BUCKET_BYTES = 9 * 1024 ** 3;

/** How long a measurement of the bucket is reused before it is measured again. */
const USAGE_CACHE_MS = 60 * 1000;

/** A photo URL that can't be used, with a message that is safe to show the user. */
export class ImageError extends Error {}

/** The bucket is full (see MAX_BUCKET_BYTES), with a message that is safe to show the user. */
export class StorageFullError extends Error {
  constructor() {
    super("Photo storage is full, so new photos can't be added right now. Remove the photo to post without one.");
  }
}

/** An S3 client for R2's API, signed with one R2 API token's keys. */
export function makeR2Client(accountId: string, accessKeyId: string, secretAccessKey: string): S3Client {
  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
    // Links look like <account>.r2.cloudflarestorage.com/<bucket>/<key>, which works for any bucket name
    forcePathStyle: true,
    // Newer SDK versions otherwise put checksum headers in upload links, which a browser upload can't match
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

type R2 = { client: S3Client; bucket: string; publicUrl: string };
let r2: R2 | undefined;

/** The R2 client, created the first time a photo is handled so a missing setting only breaks photos. */
function getR2(): R2 {
  if (r2) return r2;
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL } = process.env;
  const missing = Object.entries({ R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL })
    .filter(([, value]) => !value)
    .map(([name]) => name);
  if (missing.length) throw new Error(`Photo storage is not set up: add ${missing.join(", ")} to backend/.env`);

  r2 = {
    client: makeR2Client(R2_ACCOUNT_ID!, R2_ACCESS_KEY_ID!, R2_SECRET_ACCESS_KEY!),
    bucket: R2_BUCKET!,
    publicUrl: R2_PUBLIC_URL!.replace(/\/+$/, ""),
  };
  return r2;
}

let usage: { bytes: number; measuredAt: number } | undefined;
let measuring: Promise<number> | undefined;

/** Adds up the size of every file in the bucket, 1000 files per request. */
async function measureBucket(): Promise<number> {
  const { client, bucket } = getR2();
  let bytes = 0;
  let next: string | undefined;
  do {
    const page = await client.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: next }));
    for (const file of page.Contents ?? []) bytes += file.Size ?? 0;
    next = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (next);
  return bytes;
}

/**
 * How much the bucket holds. A measurement is reused for a minute, and uploads handed out since
 * then are added to it, so busy moments don't list the whole bucket on every photo.
 */
export async function bucketUsage() {
  if (!usage || Date.now() - usage.measuredAt > USAGE_CACHE_MS) {
    // Requests arriving together share one measurement
    measuring ??= measureBucket().finally(() => (measuring = undefined));
    const measuredAt = Date.now();
    usage = { bytes: await measuring, measuredAt };
  }
  return { usedBytes: usage.bytes, limitBytes: MAX_BUCKET_BYTES, full: usage.bytes >= MAX_BUCKET_BYTES };
}

/**
 * A link the signed-in user can PUT one photo to, and the public URL it will have.
 * Photos are stored as items/<user id>/<random id>.<ext>, so each person can only attach their own.
 * Throws StorageFullError once the bucket holds MAX_BUCKET_BYTES or more.
 */
export async function createImageUpload(userId: string, contentType: string, size: number) {
  if ((await bucketUsage()).full) throw new StorageFullError();
  // Count this photo until the next measurement sees it
  if (usage) usage.bytes += size;

  const { client, bucket, publicUrl } = getR2();
  const key = `items/${userId}/${randomUUID()}.${IMAGE_TYPES[contentType]}`;
  const uploadUrl = await getSignedUrl(
    client,
    new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }),
    { expiresIn: UPLOAD_LINK_SECONDS }
  );
  return { uploadUrl, imageUrl: `${publicUrl}/${key}` };
}

/** The bucket key of one of this user's photos, or undefined if the URL is anything else. */
function ownImageKey(imageUrl: string, userId: string): string | undefined {
  const prefix = `${getR2().publicUrl}/`;
  if (!imageUrl.startsWith(prefix)) return undefined;
  const key = imageUrl.slice(prefix.length);
  const name = /^items\/([^/]+)\/[0-9a-f-]{36}\.(jpg|png|webp)$/.exec(key);
  return name && name[1] === userId ? key : undefined;
}

/**
 * Checks a photo URL before it is saved on a post: it must be one this user uploaded through
 * createImageUpload, and the upload must have finished as an image within the size limit.
 * An upload link can't limit the file's size, so an oversized file is removed here.
 */
export async function checkUploadedImage(imageUrl: string, userId: string): Promise<void> {
  const key = ownImageKey(imageUrl, userId);
  if (!key) throw new ImageError("That photo wasn't uploaded here. Choose the photo again.");

  const { client, bucket } = getR2();
  let head;
  try {
    head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
  } catch (err: any) {
    if (err?.name === "NotFound" || err?.$metadata?.httpStatusCode === 404) {
      throw new ImageError("The photo didn't finish uploading. Choose it again.");
    }
    throw err;
  }

  const tooBig = (head.ContentLength ?? 0) > MAX_IMAGE_BYTES;
  if (tooBig || !IMAGE_TYPES[head.ContentType ?? ""]) {
    await deleteImage(imageUrl);
    throw new ImageError(tooBig ? "Keep the photo under 10 MB." : "Choose a JPG, PNG or WebP image.");
  }
}

/** Removes a photo from the bucket. Does nothing for an empty or outside URL; failures are only logged. */
export async function deleteImage(imageUrl: string): Promise<void> {
  if (!imageUrl) return;
  try {
    const { client, bucket, publicUrl } = getR2();
    if (!imageUrl.startsWith(`${publicUrl}/items/`)) return;
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: imageUrl.slice(publicUrl.length + 1) }));
    usage = undefined; // measure again next time, now there is room
  } catch (err) {
    console.error("Failed to delete photo:", err);
  }
}
