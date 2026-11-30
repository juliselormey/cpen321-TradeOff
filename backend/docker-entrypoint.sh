#!/bin/sh
set -eu

DATABASE_URL="$(node -e '
const url = new URL(process.env.DATABASE_URL);
if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
  url.hostname = "host.docker.internal";
}
process.stdout.write(url.toString());
')"
export DATABASE_URL

npx prisma migrate deploy
exec "$@"
