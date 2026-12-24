import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors })

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: req.headers.get('Authorization')! } } })
  const { data } = await db.from('profiles').select('id')
  if (!data?.length) return json({ error: 'Tidak diizinkan' }, 401)
  const { messages } = await req.json()
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'claude-sonnet-5-6', max_tokens: 4000, messages: messages.slice(-21),
      system: 'Kamu teman curhat yang hangat untuk pasangan Andre dan Tari. Jawab dalam bahasa Indonesia santai, dengarkan dulu, jangan memihak. Jika ada tanda bahaya atau keinginan menyakiti diri, arahkan dengan lembut ke bantuan darurat 112 dan orang terpercaya.' })
  })
  if (!res.ok) return json({ error: await res.text() }, 502)
  const out = await res.json()
  return json({ reply: out.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('') })
})
