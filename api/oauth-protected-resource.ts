// OAuth protected-resource metadata (RFC 9728) for the MCP endpoint, served at
// /.well-known/oauth-protected-resource and /.well-known/oauth-protected-resource/mcp.
// It tells MCP clients that Supabase Auth issues the tokens.
export default {
  fetch(req: Request) {
    const origin = new URL(req.url).origin
    const body = {
      resource: `${origin}/mcp`,
      authorization_servers: [`${process.env.VITE_SUPABASE_URL}/auth/v1`],
      bearer_methods_supported: ['header'],
      resource_name: 'Capitol of Kwan',
      resource_documentation: origin,
    }
    return new Response(JSON.stringify(body), {
      headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' },
    })
  },
}
