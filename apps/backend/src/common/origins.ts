/** Websites that may call the API from a browser. The mobile app sends no origin and is not affected. */
export const allowedOrigins = (): string[] =>
  (
    process.env.WEB_ORIGINS ?? 'http://localhost:5173,http://localhost:8081'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
