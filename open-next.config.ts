import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import memoryQueue from "@opennextjs/cloudflare/overrides/queue/memory-queue";

// Phase 2 (staging): ISR/data cache in R2. Time-based revalidation uses the
// in-memory queue (needs the WORKER_SELF_REFERENCE service binding).
// The app does not use revalidateTag/revalidatePath, so no tag cache yet.
// For production, consider the Durable Object queue (do-queue) instead.
export default defineCloudflareConfig({
  incrementalCache: r2IncrementalCache,
  queue: memoryQueue,
});
