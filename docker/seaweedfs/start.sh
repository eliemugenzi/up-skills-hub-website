#!/bin/sh
# Starts SeaweedFS for Up Skills Hub:
#   - the S3 API on $PORT (8333 by default; Railway sets PORT), the only port
#     other services use. It accepts one key pair, the API's, and refuses
#     everything else.
#   - the master, volume and filer servers on 127.0.0.1 inside the container,
#     so nothing else on the network can reach them (INTERNAL_BIND=0.0.0.0
#     opens them, which development uses for the filer's file browser).
#   - the bucket S3_BUCKET, created on first start if it does not exist.
#
# Variables:
#   S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY  required; the API uses the same pair
#   S3_BUCKET        default up-skills-hub
#   PORT             S3 port, default 8333
#   INTERNAL_BIND    default 127.0.0.1
#   ALLOW_DEV_KEYS   "true" accepts short keys (development only)
#   VOLUME_SIZE_LIMIT_MB  size of one volume file, default 128. SeaweedFS
#                    stores files in volumes and gives each collection (one
#                    per bucket) several of them; the disk holds about
#                    free space / this size. With 1024 a 5 GB Railway volume
#                    had only 4 slots, all taken by the default collection,
#                    so the bucket had none and every upload failed.
#   VOLUME_MAX       volume slots, default 0 (worked out from free space)
set -eu

fail() {
  echo "storage: $1" >&2
  exit 1
}

key_id="${S3_ACCESS_KEY_ID:-}"
secret="${S3_SECRET_ACCESS_KEY:-}"
bucket="${S3_BUCKET:-up-skills-hub}"
port="${PORT:-8333}"
internal_bind="${INTERNAL_BIND:-127.0.0.1}"
volume_size_mb="${VOLUME_SIZE_LIMIT_MB:-128}"
volume_max="${VOLUME_MAX:-0}"

[ -n "$key_id" ] || fail "S3_ACCESS_KEY_ID is not set."
[ -n "$secret" ] || fail "S3_SECRET_ACCESS_KEY is not set."
# Only characters that need no escaping in the JSON config below.
printf '%s' "$key_id$secret" | grep -Eq '^[A-Za-z0-9+/=_.-]+$' ||
  fail "Use only letters, digits and + / = _ . - in the S3 keys."
if [ "${ALLOW_DEV_KEYS:-false}" != "true" ]; then
  [ "${#key_id}" -ge 16 ] || fail "S3_ACCESS_KEY_ID must be at least 16 characters."
  [ "${#secret}" -ge 32 ] || fail "S3_SECRET_ACCESS_KEY must be at least 32 characters."
fi
printf '%s' "$bucket" | grep -Eq '^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$' ||
  fail "S3_BUCKET must be 3-63 lowercase letters, digits, dots or dashes."

# The S3 identity: the API's key pair, with full rights on the buckets.
config_dir=/etc/seaweedfs
mkdir -p "$config_dir"
cat > "$config_dir/s3.json" <<JSON
{
  "identities": [
    {
      "name": "up-skills-hub-api",
      "credentials": [{ "accessKey": "$key_id", "secretKey": "$secret" }],
      "actions": ["Admin", "Read", "List", "Tagging", "Write"]
    }
  ]
}
JSON
chown seaweed:seaweed "$config_dir/s3.json"
chmod 600 "$config_dir/s3.json"

# Creates the bucket once the servers answer; "already exists" is fine.
(
  attempt=0
  while [ "$attempt" -lt 90 ]; do
    attempt=$((attempt + 1))
    sleep 2
    output=$(echo "s3.bucket.create -name $bucket" |
      timeout 20 weed shell -master=127.0.0.1:9333 2>&1 || true)
    case "$output" in
      *"created bucket"*)
        echo "storage: created bucket $bucket"
        exit 0
        ;;
      *"already exists"*) exit 0 ;;
    esac
  done
  echo "storage: could not create bucket $bucket; uploads will fail until it exists" >&2
) &

# The image's own entrypoint fixes /data ownership and drops root.
exec /entrypoint.sh server \
  -dir=/data \
  -ip=127.0.0.1 \
  -ip.bind="$internal_bind" \
  -master.volumeSizeLimitMB="$volume_size_mb" \
  -volume.max="$volume_max" \
  -s3 \
  -s3.port="$port" \
  -s3.ip.bind=:: \
  -s3.config="$config_dir/s3.json" \
  -s3.port.iceberg=0 \
  -s3.port.lance=0
