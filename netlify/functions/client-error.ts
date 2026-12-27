import type { Handler } from '@netlify/functions';
import { getSupabaseAdmin } from '../lib/supabase-admin';
import { parseClientError } from '../../src/lib/client-error-privacy';

export const handler: Handler = async (event) => {
  if (event.httpMethod !== 'POST') return { statusCode: 405, body: '' };
  if (!event.body || event.isBase64Encoded || event.body.length > 512) return { statusCode: 400, body: '' };
  try {
    const row = parseClientError(JSON.parse(event.body));
    if (!row) return { statusCode: 400, body: '' };
    const { error } = await getSupabaseAdmin().from('client_error_logs').insert(row);
    if (error) return { statusCode: 503, body: '' };
    return { statusCode: 204, body: '' };
  } catch { return { statusCode: 400, body: '' }; }
};
