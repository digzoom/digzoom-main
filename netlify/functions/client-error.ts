import type { Handler } from '@netlify/functions';
import { getSupabaseAdmin } from '../lib/supabase-admin';
import { parseClientError } from '../../src/lib/client-error-privacy';

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: '' };
  if (!event.body || event.isBase64Encoded || Buffer.byteLength(event.body, 'utf8') > 512) return { statusCode: 400, body: '' };
  let input: unknown;
  try { input = JSON.parse(event.body); }
  catch { return { statusCode: 400, body: '' }; }
  const row = parseClientError(input);
  if (!row) return { statusCode: 400, body: '' };
  try {
    const { error } = await getSupabaseAdmin().from('client_error_logs').insert(row);
    return { statusCode: error ? 503 : 204, body: '' };
  } catch { return { statusCode: 503, body: '' }; }
};
