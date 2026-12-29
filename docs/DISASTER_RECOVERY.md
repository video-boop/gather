# Disaster recovery

Gather stores member data in Supabase (Postgres, Auth and Storage) and usually runs on
Vercel or another Node.js host. Production member data, uploaded files, backups and
encryption keys must never be committed to Git.

## Backup coverage

Supabase plan backups cover the database, including Auth records and Storage metadata,
but not the uploaded Storage objects themselves, and they are removed if the project is
deleted. Keep a separate encrypted copy of both the database and Storage.

The scripts in `scripts/` create that copy:

- `scripts/create-disaster-recovery-backup.sh` exports database roles, schema, table
  data, Auth records, Storage metadata and migration history, then calls
  `scripts/backup-storage.mjs` to export every object in every Storage bucket with
  hashes and bucket settings.

Required environment variables:

| Variable | Purpose |
| --- | --- |
| `SUPABASE_PROJECT_REF` | Your Supabase project ref |
| `SUPABASE_POOLER_HOST` | Your Supabase pooler host |
| `SUPABASE_DB_PASSWORD` | Database password |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key |
| `BACKUP_OUTPUT_DIR` | Optional output directory |

## Encrypt the backup

Generate an age identity on a trusted computer and keep it offline, for example in an
encrypted password manager:

```bash
age-keygen -o gather-backup-key.txt
age-keygen -y gather-backup-key.txt
```

The second command prints a public recipient beginning with `age1`. Encrypt the archive
with it:

```bash
age --recipient age1... --output gather-YYYYMMDDTHHMMSSZ.backup.tar.gz.age gather-YYYYMMDDTHHMMSSZ.backup.tar.gz
```

Store the encrypted archive off-site. You can schedule the backup and encryption with
your own CI or cron job; keep all credentials in that system's secret store.

## Verify an encrypted backup

```bash
age --decrypt \
  --identity gather-backup-key.txt \
  --output gather-backup.tar.gz \
  gather-YYYYMMDDTHHMMSSZ.backup.tar.gz.age
mkdir gather-backup
tar -xzf gather-backup.tar.gz -C gather-backup
cd gather-backup/gather-YYYYMMDDTHHMMSSZ
shasum -a 256 -c SHA256SUMS
```

All checksum lines must report `OK`.

## Restore sequence

Restoring changes a live system. Create a separate Supabase project first and test the
recovery there.

1. Decrypt and verify the archive.
2. Create the replacement Supabase project.
3. Restore `database/roles.sql`, `database/schema.sql` and `database/data.sql` with
   `psql --single-transaction --variable ON_ERROR_STOP=1`, in that order.
4. Restore the migration-history schema and data files.
5. Recreate each Storage bucket using `storage/storage-manifest.json`, upload its
   objects, and compare their SHA-256 hashes.
6. Reconfigure Auth URLs and providers, API keys, Realtime settings, database
   extensions, webhooks and any Edge Functions.
7. Copy the environment variables listed in `.env.example` to the recovery deployment,
   rotating secrets where possible.
8. Validate sign-in, member roles, posts, comments, courses, events, Gathering Place
   workspaces, photo uploads, Stripe webhooks and email delivery.
9. Switch DNS or the production alias only after validation passes.

## Regular checks

Once a month, confirm backups succeed, decrypt the newest archive and validate every
checksum. Once per quarter, restore into a temporary Supabase project and run the
application smoke tests against it.
