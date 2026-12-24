import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'

const db = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)
const THEMES = { sakura: ['Bunga sakura', '🌸'], aurora: ['Aurora', '✨'], fire: ['Fire', '🔥'], lightning: ['Lightning', '⚡'], pantai: ['Pantai', '🐚'] }
const check = ({ error }) => error && alert('Gagal: ' + error.message)

export default function App() {
  const [session, setSession] = useState(null)
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  return session ? <Home uid={session.user.id} /> : <Login />
}

function Login() {
  const submit = async e => {
    e.preventDefault()
    const f = new FormData(e.target)
    check(await db.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') }))
  }
  return (
    <form className="card login" onSubmit={submit}>
      <h1>andre&tari</h1>
      <p>Arsip kenangan kita berdua</p>
      <input name="email" type="email" placeholder="Email" required />
      <input name="password" type="password" placeholder="Kata sandi" required />
      <button>Masuk</button>
    </form>
  )
}

function Home({ uid }) {
  const [people, setPeople] = useState([])
  const [posts, setPosts] = useState([])
  const [online, setOnline] = useState([])
  const [tab, setTab] = useState('kenangan')

  const load = async () => {
    const p = await db.from('profiles').select('*')
    const r = await db.from('posts').select('*, likes(user_id), comments(id, user_id, body, created_at)')
      .order('created_at', { ascending: false }).order('created_at', { referencedTable: 'comments' })
    if (p.error || r.error) return check(p.error ? p : r)
    const paths = r.data.map(x => x.path)
    const signed = paths.length ? (await db.storage.from('kenangan').createSignedUrls(paths, 86400)).data : []
    setPeople(p.data)
    setPosts(r.data.map((x, i) => ({ ...x, url: signed?.[i]?.signedUrl })))
  }

  useEffect(() => {
    load()
    const data = db.channel('data').on('postgres_changes', { event: '*', schema: 'public' }, load).subscribe()
    const room = db.channel('online', { config: { presence: { key: uid } } })
    room.on('presence', { event: 'sync' }, () => setOnline(Object.keys(room.presenceState())))
      .subscribe(s => s === 'SUBSCRIBED' && room.track({ at: Date.now() }))
    return () => { db.removeChannel(data); db.removeChannel(room) }
  }, [uid])

  const me = people.find(p => p.id === uid)
  const theme = me?.theme || 'sakura'
  useEffect(() => { document.body.dataset.theme = theme }, [theme])
  const name = id => people.find(p => p.id === id)?.name || '...'

  const setTheme = async t => {
    check(await db.from('profiles').update({ theme: t }).eq('id', uid))
    load()
  }

  return (
    <>
      <div className="sky" aria-hidden="true">{Array.from({ length: 14 }, (_, i) =>
        <i key={i} style={{ left: `${i * 7.3}%`, animationDelay: `-${i * 1.7}s` }}>{THEMES[theme][1]}</i>)}</div>
      <main>
        <header>
          <h1>andre&tari</h1>
          <div>{people.map(p => <span key={p.id} className="status">
            <b className={online.includes(p.id) ? 'on' : ''} />{p.name}: {online.includes(p.id) ? 'online' : 'offline'}</span>)}</div>
          <select aria-label="Tema" value={theme} onChange={e => setTheme(e.target.value)}>
            {Object.entries(THEMES).map(([k, [label, icon]]) => <option key={k} value={k}>{icon} {label}</option>)}
          </select>
          <button onClick={() => db.auth.signOut()}>Keluar</button>
        </header>
        <nav>{['kenangan', 'curhat'].map(t =>
          <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t === 'curhat' ? 'Curhat AI' : 'Kenangan'}</button>)}</nav>
        <div hidden={tab !== 'kenangan'}>
          <Upload uid={uid} done={load} />
          {!posts.length && <p className="card">Belum ada kenangan. Unggah foto pertama kalian.</p>}
          {posts.map(p => <Post key={p.id} p={p} uid={uid} name={name} done={load} />)}
        </div>
        <div hidden={tab !== 'curhat'}><Chat /></div>
      </main>
    </>
  )
}

function Upload({ uid, done }) {
  const [busy, setBusy] = useState(false)
  const submit = async e => {
    e.preventDefault()
    const form = e.target, file = form.file.files[0]
    setBusy(true)
    const path = `${uid}/${crypto.randomUUID()}.${file.name.split('.').pop()}`
    let res = await db.storage.from('kenangan').upload(path, file)
    if (!res.error) res = await db.from('posts').insert({ path, caption: form.caption.value, is_video: file.type.startsWith('video') })
    check(res)
    if (!res.error) { form.reset(); done() }
    setBusy(false)
  }
  return (
    <form className="card" onSubmit={submit}>
      <input name="file" type="file" accept="image/*,video/*" required />
      <input name="caption" placeholder="Ceritakan momen ini" />
      <button disabled={busy}>{busy ? 'Mengunggah...' : 'Unggah kenangan'}</button>
    </form>
  )
}

function Post({ p, uid, name, done }) {
  const liked = p.likes.some(l => l.user_id === uid)
  const like = async () => {
    check(liked ? await db.from('likes').delete().match({ post_id: p.id, user_id: uid })
      : await db.from('likes').insert({ post_id: p.id }))
    done()
  }
  const comment = async e => {
    e.preventDefault()
    const form = e.target
    const res = await db.from('comments').insert({ post_id: p.id, body: form.body.value })
    check(res)
    if (!res.error) { form.reset(); done() }
  }
  return (
    <article className="card">
      {p.is_video ? <video src={p.url} controls /> : <img src={p.url} alt={p.caption} />}
      <p>{p.caption}</p>
      <small>{name(p.user_id)}, {new Date(p.created_at).toLocaleDateString('id-ID', { dateStyle: 'long' })}</small>
      <div><button onClick={like} aria-pressed={liked}>{liked ? '❤️' : '🤍'} {p.likes.length}</button></div>
      {p.comments.map(c => <p key={c.id}><b>{name(c.user_id)}</b> {c.body}</p>)}
      <form onSubmit={comment}><input name="body" placeholder="Tulis komentar" required /><button>Kirim</button></form>
    </article>
  )
}

function Chat() {
  const [msgs, setMsgs] = useState([])
  const [busy, setBusy] = useState(false)
  const send = async e => {
    e.preventDefault()
    const form = e.target
    const next = [...msgs, { role: 'user', content: form.text.value }]
    setMsgs(next); setBusy(true); form.reset()
    const { data, error } = await db.functions.invoke('curhat', { body: { messages: next } })
    if (error) { alert('AI belum bisa menjawab. Coba lagi.'); setMsgs(msgs); form.text.value = next.at(-1).content }
    else setMsgs([...next, { role: 'assistant', content: data.reply }])
    setBusy(false)
  }
  return (
    <section className="card">
      <p>Cerita, curhat, atau tanya apa saja. Obrolan ini tidak disimpan.</p>
      {msgs.map((m, i) => <p key={i} className={'bubble ' + m.role}>{m.content}</p>)}
      <form onSubmit={send}><input name="text" placeholder="Lagi kepikiran apa?" required /><button disabled={busy}>{busy ? '...' : 'Kirim'}</button></form>
    </section>
  )
}
