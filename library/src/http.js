// Response helpers shared by the Functions
export const json = (body, status = 200) => Response.json(body, { status })
export const bad = (error, status = 400) => Response.json({ error }, { status })
export async function body(request) { try { return await request.json() } catch { return undefined } }

// What the app downloads: cached for an hour like library.json, readable from the app's own origin
export const publicJson = obj => new Response(JSON.stringify(obj), { headers: {
  'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=3600',
  'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' } })
export const notFound = () => new Response('Not found', { status: 404 })
