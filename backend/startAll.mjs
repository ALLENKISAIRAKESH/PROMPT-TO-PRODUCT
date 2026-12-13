// Combined entrypoint for Free-tier Render Web Service:
// Runs both the Backup/Failover HTTP Server (bound to $PORT) and the Certificate PDF Worker.
import './server/backupServer.mjs';
import './worker/certificateWorker.mjs';
