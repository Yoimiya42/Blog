import vinextHandler from "vinext/server/fetch-handler";
import { BACKUP_CRON, runBackup } from "../src/features/backup";
import {
  MEDIA_UPLOAD_PATH,
  serveMedia,
  uploadMedia,
} from "../src/features/media";
import { purgeExpiredRecords } from "../src/lib/db/retention";

interface FetchHandler {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response>;
}

const MEDIA_PATH = /^\/media\/([^/]+)$/;

/**
 * `/media/*` is answered before vinext. vinext's Cloudflare CDN adapter
 * rewrites every cacheable `Cache-Control` to `max-age=0, must-revalidate`,
 * and the edge never answers those revalidations with 304, so browsers would
 * re-download every image on every visit (ADR-0023).
 */
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const { pathname } = new URL(request.url);
    const match = MEDIA_PATH.exec(pathname);

    if (match && (request.method === "GET" || request.method === "HEAD")) {
      return serveMedia(request, match[1]);
    }

    // Uploads bypass vinext so the owner check runs before the body is read
    // (ADR-0024).
    if (pathname === MEDIA_UPLOAD_PATH && request.method === "POST") {
      return uploadMedia(request);
    }

    return (vinextHandler as FetchHandler).fetch(request, env, ctx);
  },

  // Two triggers, so a failure of one does not stop the other.
  async scheduled(controller: ScheduledController, env: Env) {
    if (controller.cron === BACKUP_CRON) {
      const backup = await runBackup(env.DB, env.BACKUP);
      console.log(JSON.stringify({ event: "backup.stored", ...backup }));
      return;
    }

    // Daily: the retention periods stated on /blog/privacy (ADR-0043).
    const purged = await purgeExpiredRecords(env.DB);
    console.log(JSON.stringify({ event: "retention.purged", ...purged }));
  },
} satisfies ExportedHandler<Env>;
