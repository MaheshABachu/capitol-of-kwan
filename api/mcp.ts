// Remote MCP endpoint (served at /mcp). Sign-in is Supabase Auth's OAuth 2.1 server:
// a request without a valid access token gets a 401 pointing at the protected-resource
// metadata, which names Supabase as the authorization server. Each request is stateless.
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { createClient } from '@supabase/supabase-js'
import { buildServer } from './_mcp/tools.js'

const SUPABASE_URL = process.env.VITE_SUPABASE_URL!
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY!

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })

function unauthorized(req: Request, error = 'invalid_token') {
  const origin = new URL(req.url).origin
  return json(401, { error, error_description: 'Sign in to Capitol of Kwan to use this connector.' }, {
    'WWW-Authenticate': `Bearer error="${error}", resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`,
  })
}

async function handle(req: Request) {
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1]
  if (!token) return unauthorized(req, 'invalid_request')

  const db = createClient(SUPABASE_URL, SUPABASE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data, error } = await db.auth.getClaims(token)
  const userId = data?.claims?.sub
  if (error || !userId || data.claims.role !== 'authenticated') return unauthorized(req)

  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  await buildServer(db, userId).connect(transport)
  return transport.handleRequest(req)
}

export default {
  async fetch(req: Request) {
    try {
      return await handle(req)
    } catch (e) {
      console.error(e)
      return json(500, { error: 'server_error' })
    }
  },
}
