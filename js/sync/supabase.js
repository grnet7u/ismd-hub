// Optional Supabase sync (Track 2). No config → startSync() does nothing; the localStorage demo path is untouched.
// shortcut: syncs only feed posts with scope 'all' — demo course/team/chat ids (ch1, tm1…) don't exist in the DB yet.
//           Extend table by table once store data uses DB ids.
import { config } from '../config.js';
import * as store from '../store.js';

const CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
let sb = null;

export const toUser = (p) => ({ id: p.id, role: p.role, name: p.full_name || 'Хэрэглэгч' });
export const rowToPost = (r) => ({ id: r.id, uid: r.author_id, scope: 'all', target: null, kind: r.kind, text: r.text, at: Date.parse(r.created_at), likes: [], remote: true });
export const postToRow = (p, authorId) => ({ id: p.id, author_id: authorId, scope: 'all', target: null, kind: p.kind || 'post', text: p.text });

async function client(cfg) {
  if (!sb) sb = (await import(CDN)).createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  return sb;
}

// Magic-link login. Only @ufe.edu.mn (the DB trigger enforces it too).
export async function signIn(email, { cfg = config } = {}) {
  if (!cfg) return { error: 'Supabase тохиргоо алга (demo горим)' };
  if (!/^[^@\s]+@ufe\.edu\.mn$/i.test(email || '')) return { error: 'Зөвхөн @ufe.edu.mn имэйл' };
  const { error } = await (await client(cfg)).auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin } });
  return { error: error?.message || null };
}
export async function signOut() { if (sb) await sb.auth.signOut(); }

// Returns null (demo mode), { signedIn: false } or { signedIn: true, stop }.
export async function startSync({ cfg = config, sbClient = null } = {}) {
  if (!cfg) return null;
  try { sb = sbClient || (await client(cfg)); } catch (e) { console.warn('Supabase client load failed; demo mode', e); return null; }

  const { data } = await sb.auth.getSession();
  const me = data?.session?.user?.id;
  if (!me) { console.info('Supabase: not signed in; demo mode. signIn(email) to connect.'); return { signedIn: false }; }

  const known = new Set(store.get().posts.map((p) => p.id)); // local seed posts are never pushed

  // Author must be in state.users before its post (feed.js reads users[p.uid].name).
  const addRemote = (rows, profiles) => store.update((s) => {
    profiles.forEach((p) => { s.users[p.id] = { ...s.users[p.id], ...toUser(p) }; });
    rows.forEach((r) => {
      known.add(r.id);
      if (s.users[r.author_id] && !s.posts.some((p) => p.id === r.id)) s.posts.unshift(rowToPost(r));
    });
    s.posts.sort((a, b) => b.at - a.at);
  });

  const [prof, posts] = await Promise.all([
    sb.from('profiles').select('id, full_name, role'),
    sb.from('posts').select('*').eq('scope', 'all').order('created_at', { ascending: false }).limit(100),
  ]);
  if (prof.error || posts.error) console.error('Supabase load failed', prof.error || posts.error);
  else addRemote(posts.data, prof.data);

  const channel = sb.channel('posts-all')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts', filter: 'scope=eq.all' }, async ({ new: r }) => {
      if (known.has(r.id)) return;
      let profiles = [];
      if (!store.get().users[r.author_id]) {
        const res = await sb.from('profiles').select('id, full_name, role').eq('id', r.author_id);
        profiles = res.data || [];
      }
      addRemote([r], profiles);
    })
    .subscribe();

  // Push new local 'all' posts. Upsert-ignore: two tabs of one browser may both see the same new post.
  const unsub = store.subscribe((s) => {
    s.posts.filter((p) => !known.has(p.id) && !p.remote && p.scope === 'all').forEach(async (p) => {
      known.add(p.id);
      const { error } = await sb.from('posts').upsert(postToRow(p, me), { onConflict: 'id', ignoreDuplicates: true });
      if (error) console.error('Supabase: post not saved (stays local only)', error.message);
    });
  });

  return { signedIn: true, stop: () => { unsub(); sb.removeChannel(channel); } };
}
