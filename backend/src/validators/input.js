const { z } = require('zod');
const { toKobo } = require('../utils/money');
const ApiError = require('../utils/ApiError');
const email = z.email().max(254).toLowerCase();
const name = z
  .string()
  .trim()
  .min(1)
  .max(50)
  .regex(/^[\p{L}][\p{L} .'-]*$/u);
const accountNumber = z.string().regex(/^\d{10}$/);
const login = z.strictObject({ email, password: z.string().min(1).max(256) });
const register = login.extend({
  firstName: name,
  lastName: name,
  email: email.refine((v) => v.endsWith('@example.com'), 'Use an example.com address'),
  password: z
    .string()
    .min(10)
    .refine((v) => Buffer.byteLength(v) <= 72, 'Use at most 72 bytes'),
  dob: z.iso
    .date()
    .refine(
      (d) => d >= '1900-01-01' && d < new Date().toISOString().slice(0, 10),
      'Use a past date',
    ),
  phone: z.string().regex(/^0\d{10}$/),
});
const transfer = z.strictObject({
  toAccountNumber: accountNumber,
  recipientName: z.string().trim().min(1).max(200),
  amount: z
    .union([z.string(), z.number()])
    .transform(toKobo)
    .refine(
      (n) => n !== null && n >= 100 && n <= 100000000,
      'Enter ₦1 to ₦1,000,000 with at most two decimals',
    ),
  narration: z.string().trim().max(120).default(''),
});
const positiveInt = z
  .string()
  .regex(/^[1-9]\d{0,5}$/)
  .transform(Number);
const history = z.strictObject({
  page: positiveInt.default(1),
  limit: positiveInt.refine((n) => n <= 100).default(20),
  type: z.enum(['INTRA_BANK', 'INTER_BANK']).optional(),
  status: z.enum(['SUCCESS', 'PENDING', 'FAILED']).optional(),
});
function parse(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new ApiError(
      400,
      issue.code === 'custom' ? issue.message : 'Invalid ' + (issue.path[0] || 'request'),
      'INVALID_INPUT',
    );
  }
  return result.data;
}
module.exports = {
  parse,
  login,
  register,
  transfer,
  history,
  accountNumber,
  key: z.uuid(),
  empty: z.strictObject({}),
};
