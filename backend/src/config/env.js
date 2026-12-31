const { z } = require('zod');
const origin = z
  .url({ protocol: /^https?$/ })
  .refine(
    (value) => URL.canParse(value) && new URL(value).origin === value,
    'Use an origin without a trailing slash',
  );
const config = z.object({
  MONGO_URI: z.string().regex(/^mongodb(\+srv)?:\/\/.+/),
  JWT_SECRET: z.string().trim().min(32),
  NIBSS_BASE_URL: z.url({ protocol: /^https$/ }),
  NIBSS_API_KEY: z.string().trim().min(1),
  NIBSS_API_SECRET: z.string().trim().min(1),
  CLIENT_URL: z
    .string()
    .default('http://localhost:5173')
    .transform((v) => v.split(',').map((s) => s.trim().replace(/\/$/, '')))
    .pipe(z.array(origin)),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
});
function readConfig(env) {
  const result = config.safeParse(env);
  if (!result.success)
    throw new Error(
      'Check configuration keys: ' + result.error.issues.map((i) => i.path[0]).join(', '),
    );
  return result.data;
}
module.exports = { readConfig };
