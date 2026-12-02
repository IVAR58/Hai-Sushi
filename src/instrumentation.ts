export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureSeeded } = await import("./lib/seed");
    const { runOrderRetentionCleanup } = await import("./lib/cleanup");

    await ensureSeeded().catch((err) => {
      console.error("[HAI SUSHI] Seed initialization warning:", err);
    });

    const globalForScheduler = globalThis as typeof globalThis & {
      __haiSushiCleanupInterval?: ReturnType<typeof setInterval>;
    };

    if (!globalForScheduler.__haiSushiCleanupInterval) {
      // Run background retention check every 5 minutes on the server
      const interval = setInterval(() => {
        runOrderRetentionCleanup("scheduler").catch((err) => {
          console.error("[HAI SUSHI] Scheduled cleanup error:", err);
        });
      }, 5 * 60 * 1000);

      if (typeof interval.unref === "function") {
        interval.unref();
      }

      globalForScheduler.__haiSushiCleanupInterval = interval;
    }
  }
}
