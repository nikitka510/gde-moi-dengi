import { ApiError } from '../errors/ApiError.js';
import { formatIssues } from '../schemas/auth.js';

export function parse(schema, payload, { status, code, message }) {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new ApiError(status, code, message, formatIssues(result.error));
  }
  return result.data;
}
