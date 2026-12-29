import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable, Transform } from "node:stream";

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = requiredEnvironmentVariable(
  "SUPABASE_URL",
  process.env.NEXT_PUBLIC_SUPABASE_URL,
).replace(/\/$/, "");
const serviceRoleKey = requiredEnvironmentVariable("SUPABASE_SERVICE_ROLE_KEY");
const outputRoot = path.resolve(
  process.env.BACKUP_OUTPUT_DIR ?? path.join(process.cwd(), "backups", "storage"),
);

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

await mkdir(outputRoot, { recursive: true });

const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();
if (bucketError) {
  throw new Error(`Could not list Storage buckets: ${bucketError.message}`);
}

const manifest = {
  formatVersion: 1,
  createdAt: new Date().toISOString(),
  buckets: [],
};

for (const bucket of buckets ?? []) {
  const bucketRoot = safeDestination(outputRoot, bucket.id);
  await mkdir(bucketRoot, { recursive: true });

  const bucketManifest = {
    id: bucket.id,
    name: bucket.name,
    public: bucket.public,
    fileSizeLimit: bucket.file_size_limit ?? null,
    allowedMimeTypes: bucket.allowed_mime_types ?? null,
    objects: [],
  };

  await backUpPrefix(bucket.id, "", bucketRoot, bucketManifest.objects);
  manifest.buckets.push(bucketManifest);

  const bytes = bucketManifest.objects.reduce((total, object) => total + object.size, 0);
  console.log(`Backed up bucket ${bucket.id}: ${bucketManifest.objects.length} objects, ${bytes} bytes`);
}

await writeFile(
  path.join(outputRoot, "storage-manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
  { mode: 0o600 },
);

console.log(`Storage backup complete: ${manifest.buckets.length} buckets`);

async function backUpPrefix(bucketId, prefix, bucketRoot, objects) {
  const pageSize = 1000;
  let offset = 0;

  while (true) {
    const { data: entries, error } = await supabase.storage.from(bucketId).list(prefix, {
      limit: pageSize,
      offset,
      sortBy: { column: "name", order: "asc" },
    });

    if (error) {
      throw new Error(`Could not list ${bucketId}/${prefix}: ${error.message}`);
    }

    for (const entry of entries ?? []) {
      const objectPath = prefix ? `${prefix}/${entry.name}` : entry.name;

      if (entry.id === null) {
        await backUpPrefix(bucketId, objectPath, bucketRoot, objects);
        continue;
      }

      const destination = safeDestination(bucketRoot, objectPath);
      await mkdir(path.dirname(destination), { recursive: true });
      const result = await downloadObject(bucketId, objectPath, destination);

      objects.push({
        path: objectPath,
        size: result.size,
        sha256: result.sha256,
        contentType: entry.metadata?.mimetype ?? null,
        cacheControl: entry.metadata?.cacheControl ?? null,
        createdAt: entry.created_at ?? null,
        updatedAt: entry.updated_at ?? null,
      });
    }

    if ((entries?.length ?? 0) < pageSize) {
      break;
    }

    offset += pageSize;
  }
}

async function downloadObject(bucketId, objectPath, destination) {
  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const encodedBucket = encodeURIComponent(bucketId);
  const url = `${supabaseUrl}/storage/v1/object/authenticated/${encodedBucket}/${encodedPath}`;

  let response;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    response = await fetch(url, {
      headers: {
        apikey: serviceRoleKey,
        authorization: `Bearer ${serviceRoleKey}`,
      },
    });

    if (response.ok || response.status < 500 || attempt === 3) {
      break;
    }

    await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
  }

  if (!response?.ok || !response.body) {
    throw new Error(
      `Could not download ${bucketId}/${objectPath}: HTTP ${response?.status ?? "unknown"}`,
    );
  }

  const hash = createHash("sha256");
  let size = 0;
  const hasher = new Transform({
    transform(chunk, _encoding, callback) {
      size += chunk.length;
      hash.update(chunk);
      callback(null, chunk);
    },
  });

  await pipeline(
    Readable.fromWeb(response.body),
    hasher,
    createWriteStream(destination, { mode: 0o600 }),
  );

  return { size, sha256: hash.digest("hex") };
}

function safeDestination(root, relativePath) {
  const resolvedRoot = path.resolve(root);
  const destination = path.resolve(resolvedRoot, relativePath);

  if (destination !== resolvedRoot && !destination.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new Error(`Unsafe Storage object path: ${relativePath}`);
  }

  return destination;
}

function requiredEnvironmentVariable(name, fallback) {
  const value = (process.env[name] ?? fallback)?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}
