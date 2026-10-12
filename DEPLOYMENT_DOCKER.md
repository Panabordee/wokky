# Pengu Docker deployment

Production directory: `/home/snowball/apps/wokky`.

```sh
sudo docker compose -p pengu -f compose.pengu.yml build
sudo docker compose -p pengu -f compose.pengu.yml up -d
sudo docker compose -p pengu -f compose.pengu.yml ps
sudo docker compose -p pengu -f compose.pengu.yml logs --tail=50
```

The container runs as UID 1000. `.env.local` is mounted read-only and excluded
from image builds. `uploads/` stays on the VM across container replacement.
PostgreSQL stays on the VM; host networking preserves its loopback connection.
The app binds `10.60.2.14:3334`, keeping the existing reverse proxy and HTTPS.
Images are built from source, with the lockfile and pinned Node image.

Do not run the legacy `pengu.service` and Docker together: both use port 3334.
After Docker passes health checks, the legacy service is disabled.

To return to the preserved systemd deployment:

```sh
sudo docker compose -p pengu -f compose.pengu.yml down
sudo systemctl enable --now pengu.service
```

This command does not remove uploads or the PostgreSQL database. Database
migrations remain a separate backed-up operation; deployment does not run seeds.
