// src/instrumentation.ts
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { validateAuthConfig } = await import('./lib/server/session');
    try {
      validateAuthConfig();
    } catch (err) {
      console.error(err instanceof Error ? err.message : err);
      if (!process.env.VERCEL) {
        process.exit(1);
      }
      throw err;
    }
  }
}
