# Encrypted backups and restore checks

## Schedule and storage

The GitHub Actions workflow `Encrypted database backup` runs daily at **03:17 Asia/Ulaanbaatar** (19:17 UTC). It is independent of this Mac. GitHub scheduled jobs can be delayed; this is not an exact-time guarantee. Scheduled workflows in an inactive public repository can be disabled by GitHub after 60 days without repository activity, so check the Actions page regularly.

Backups are encrypted with AES-256-GCM before leaving the runner. The private existing R2 bucket holds only encrypted backup archives under `backups/sevenk/v1/`. Backups older than 30 days are removed only after a new upload has been downloaded and checksum-verified. Photo objects outside that backup prefix are never pruned by these tools. R2 storage and request usage follow the account’s existing billing; no Neon or Workers plan upgrade is required.

Each archive contains a PostgreSQL custom-format dump, a manifest of table row counts and SHA-256 fingerprints from the same repeatable-read snapshot, and copies of all referenced R2 member images. A missing or external-provider referenced image causes the run to fail rather than claim a complete backup. Snapshots include schema, migrations, account IDs, password hashes, permanent member codes and profile/event/shop data. Active sessions, password reset tokens/attempts, phone verification challenges/attempts and authentication rate-limit counters are intentionally restored empty. OAuth/MFA application secrets are separate infrastructure credentials and must be recovered separately. Database roles and Hyperdrive/Worker configuration are not included in a single-database dump.

The dedicated `sevenk_backup` database role has CONNECT, schema USAGE and SELECT only. Future tables and sequences created by the migration owner inherit SELECT grants to that role. It has no write, schema creation, role creation or database creation permission. `scripts/prepare-backup-database.mjs` creates it once and refuses automatic credential rotation.

## Restore verification

Every Sunday (Ulaanbaatar time) and every manual workflow run downloads the exact newly-created R2 backup into a disposable PostgreSQL 18 service. The checker authenticates the encrypted archive, validates its contents, restores schema/data in one transaction, verifies every table fingerprint, validates constraints and verifies the archived image checksums. The service is discarded with the job. Production is never a restore target. All temporary plaintext is removed after the check; raw data and dumps are never uploaded as GitHub artifacts or printed to Actions logs.

`restore-test.mjs` rejects non-localhost targets and refuses any database that already has public tables. `scripts/check-backup-restore-local.mjs` creates a uniquely named local database and drops only that database afterward.

## GitHub setup

The workflow has only `contents: read`, is restricted to `the7kclub/7k-system` on `master`, and runs only on a schedule or a manual dispatch. It never runs on pull requests. Official checkout/Node/pnpm actions are pinned to commit hashes. Dependencies have an isolated frozen lockfile under `ops/backups`; they do not change the web app’s runtime or deployment.

Repository administrators install six Actions secrets:

- `BACKUP_DATABASE_URL`: dedicated read-only login, direct Neon host, TLS required.
- `BACKUP_ENCRYPTION_KEY`: 32 random bytes encoded as 64 hex characters.
- `BACKUP_R2_ACCOUNT_ID`
- `BACKUP_R2_BUCKET`
- `BACKUP_R2_ACCESS_KEY_ID`
- `BACKUP_R2_SECRET_ACCESS_KEY`

The existing R2 key is bucket-scoped and can modify that bucket; repository write/admin access must therefore remain restricted. Do not expose secrets to PR-triggered jobs. Configure GitHub Actions failure notifications in the owning account; a failed run is visible on the repository’s Actions page. There is no independent heartbeat alarm yet.

The ignored mode-0600 `.local-preview/backup-credentials.json` holds the backup login and encryption recovery key. **Keep an additional offline copy in a password manager or encrypted drive.** R2 alone cannot decrypt a backup, and GitHub cannot display a saved secret for recovery. Never commit this file, paste it into chat, or upload it with the backup archive. Keep separately recorded application secret keys needed to decrypt MFA/provider data.

## Manual check

With the secrets set in a private environment:

```
pnpm --dir ops/backups install --ignore-workspace --frozen-lockfile --ignore-scripts
node --test ops/backups/crypto.test.mjs
node ops/backups/backup.mjs
```

To verify restoration, set `RESTORE_DATABASE_URL` to an empty disposable localhost PostgreSQL database and run `node ops/backups/restore-test.mjs`. `BACKUP_OBJECT_KEY` selects a specific backup; otherwise the latest is used. PostgreSQL client tools must be at least as new as the source major version, currently 18. Timestamp fingerprints use UTC on both sides.

## Recovery procedure

1. Pause writes to the production app and preserve an additional copy of its current database before attempting recovery. Decide the exact backup timestamp; daily copies can lose changes made after that snapshot.
2. Fetch the chosen encrypted object from R2 and the offline recovery key. Run the isolated restore check first, using the matching PostgreSQL major version. Do not overwrite the live database as a test.
3. Restore the verified dump into a **new** hosted database with `pg_restore --single-transaction --exit-on-error --no-owner --no-acl`. PostgreSQL already supplies the `public` schema: exclude its `SCHEMA - public` TOC entry, as the test helper does. Re-run all table/constraint checks there.
4. Restore any missing image bytes from the archive’s `media/<id>` files to the exact R2 keys recorded in its encrypted manifest. Verify checksums; do not overwrite a newer object silently.
5. Recreate narrowly scoped runtime/backup roles, migration-owner default grants, and application secrets. Configure a new Hyperdrive origin to the restored database. This is a deliberate production cutover, requiring operator review.
6. Verify member sign-in/IDs, permissions, QR check-in, events/orders, and private image access. Old sessions/reset codes are absent, so everyone signs in again. Resume writes only after verification, and retain the old database until recovery is accepted.

References: [PostgreSQL pg_dump](https://www.postgresql.org/docs/18/app-pgdump.html), [Neon backup options](https://neon.com/docs/postgres/backup-restore/backups), [GitHub scheduled workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule).

## Verified setup — 2026-12-16

The schedule is active in `the7kclub/7k-system`. [Cloud verification run](https://github.com/the7kclub/7k-system/actions/runs/49766199846) completed successfully: both `backup` and `restore-check` passed, restoring all 45 tables with matching row checksums into disposable PostgreSQL 18. There were zero uploaded media records at verification time, so no real member image bytes were available to restore. The earlier downloaded-copy restore also passed against a disposable local database. Production was never a restore target.

The backup role was checked for INSERT/UPDATE/DELETE/TRUNCATE privileges on every public table: none were granted. Authenticated-encryption, tamper/wrong-key rejection, restore-target and retention-prefix safety tests passed. The isolated dependency audit reported zero known advisories. Timestamp fingerprints explicitly use UTC and text sorting explicitly uses PostgreSQL's `C` collation for portability across database locales.

Six backup Actions secrets are configured. The recovery credentials remain only in the ignored mode-0600 local file and encrypted GitHub Actions secrets; the key is not stored beside the R2 archives. Keep the offline recovery copy described above.
