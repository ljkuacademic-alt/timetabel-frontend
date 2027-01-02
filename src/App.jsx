import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, AuthError } from './api.js';
import { derive, fromStored } from './lib.js';
import { DayView, BatchView, FacView, TrackView, ReportView } from './views.jsx';
import { EditView } from './edit.jsx';
import { WeeklyView } from './weekly.jsx';
import { UsersView, LogView, AccountView } from './admin.jsx';

export const Ctx = React.createContext(null);

function Login({ fac, onDone }) {
  const [u, setU] = useState(fac[0]); const [p, setP] = useState(''); const [err, setErr] = useState('');
  const go = async () => {
    try { await api('/api/login', { user: u, pin: p }); onDone(); } catch (e) { setErr(e.message); }
  };
  return (
    <div className="login">
      <h3 style={{ marginTop: 0 }}>Faculty login</h3>
      <p><select value={u} onChange={(e) => setU(e.target.value)} style={{ width: '100%' }}>{fac.map((f) => <option key={f}>{f}</option>)}</select></p>
      <p><input type="password" placeholder="password" value={p} style={{ width: '100%' }} onChange={(e) => setP(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} /></p>
      {err && <p className="err">{err}</p>}
      <p><button className="b" style={{ width: '100%' }} onClick={go}>Log in</button></p>
      <p className="note">Ask the administrator for your password. You can change it after logging in.</p>
    </div>
  );
}

export default function App() {
  const [meta, setMeta] = useState(null);
  const [auth, setAuth] = useState('checking'); // checking | out | in
  const [st, setSt] = useState(null);
  const [live, setLive] = useState(false);
  const [tab, setTab] = useState('day');
  const [boot, setBoot] = useState('Loading...');
  const [toast, setToast] = useState('');
  const ver = useRef(0); const meRef = useRef(null);

  const apply = useCallback((j, force) => {
    if (!force && j.version === ver.current) return;
    ver.current = j.version; meRef.current = j.me.name; setSt(j);
  }, []);
  const handle = useCallback((e) => {
    if (e instanceof AuthError) { setAuth('out'); setSt(null); return; }
    alert(e.message);
  }, []);
  const load = useCallback(async (force) => {
    try { apply(await api('/api/state'), force); } catch (e) { if (e instanceof AuthError) handle(e); }
  }, [apply, handle]);
  const mutate = useCallback(async (path, body) => {
    try {
      const j = await api(path, body);
      if (j.sess) apply(j, true);
      return j;
    } catch (e) { handle(e); return null; }
  }, [apply, handle]);

  useEffect(() => {
    (async () => {
      // A sleeping free server can need about a minute to wake up: keep trying for two minutes.
      const until = Date.now() + 120000; let m = null;
      while (!m) {
        try { const j = await api('/api/meta'); if (!j.courses) throw new Error('no data'); m = j; } catch (e) {
          if (Date.now() > until) { setBoot('Cannot reach the server. Check your internet, then reload this page. (Administrator: check the Render address in client/vercel.json.)'); return; }
          setBoot('Starting the server. This can take about a minute...'); await new Promise((r) => setTimeout(r, 4000));
        }
      }
      setMeta(m);
      const me = await api('/api/me');
      if (me.user) { await load(true); setAuth('in'); } else setAuth('out');
    })().catch((e) => alert(e.message));
  }, [load]);

  useEffect(() => {
    if (auth !== 'in') return undefined;
    let es; let up = false; let last = Date.now();
    // Only the small version number is polled; the timetable is downloaded when it has changed.
    const check = async () => {
      last = Date.now();
      try { if ((await api('/api/version')).version !== ver.current) await load(false); } catch (e) { if (e instanceof AuthError) handle(e); }
    };
    const mark = (v) => { up = v; setLive(v); };
    const connect = () => {
      if (!window.EventSource || es) return;
      es = new EventSource('/api/events');
      es.onopen = () => { mark(true); check(); };
      es.onerror = () => { mark(false); if (es && es.readyState === 2) { es.close(); es = null; } };
      es.onmessage = (ev) => {
        let m = {}; try { m = JSON.parse(ev.data); } catch (e) { /* ignore */ }
        if (m.user && m.user !== meRef.current) { setToast(m.user + ' ' + m.msg); setTimeout(() => setToast(''), 5000); }
        if (m.version !== ver.current) load(false);
      };
    };
    connect();
    const poll = setInterval(() => {
      if (document.hidden) return;
      connect();
      if (Date.now() - last >= (up ? 60000 : 10000)) check();
    }, 5000);
    const vis = () => { if (!document.hidden && Date.now() - last > 2000) check(); };
    document.addEventListener('visibilitychange', vis); window.addEventListener('focus', vis);
    return () => { if (es) es.close(); clearInterval(poll); document.removeEventListener('visibilitychange', vis); window.removeEventListener('focus', vis); setLive(false); };
  }, [auth, load, handle]);

  const D = useMemo(() => (meta && st ? derive(meta, st.sess.map((x) => { const y = [...x]; y[2] = fromStored(x[2]); return y; }), { done: st.done, sub: st.sub, doneBy: st.doneBy || {} }) : null), [meta, st]);

  if (!meta || auth === 'checking') return <><Head /><main>{boot}</main></>;
  if (auth === 'out' || !st) return <><Head /><main><Login fac={meta.fac} onDone={async () => { await load(true); setAuth('in'); }} /></main></>;

  const me = st.me;
  const tabs = [['day', 'Timetable - day'], ['batch', 'Batch week'], ['fac', 'Faculty personal'], ['track', 'Lecture tracking'], ['rep', 'Monthly report']];
  if (me.admin || me.can_edit) tabs.push(['edit', 'Edit timetable'], ['log', 'Activity']);
  if (me.admin) tabs.push(['weekly', 'Weekly from photo'], ['users', 'Users']);
  tabs.push(['acct', 'Account']);
  const cur = tabs.some((t) => t[0] === tab) ? tab : 'day';
  const logout = async () => { try { await api('/api/logout', {}); } catch (e) { /* ignore */ } setAuth('out'); setSt(null); ver.current = 0; };
  const ctx = { D, me, mutate, meta, rooms: meta.rooms || [], logout, st };

  return (
    <Ctx.Provider value={ctx}>
      <Head>
        <button className="b" onClick={() => { setTab('acct'); setTimeout(() => document.getElementById('curpw')?.focus(), 50); }}>Change password</button>
        <button className="b" onClick={logout}>Log out</button>
      </Head>
      <nav>
        {tabs.map((t) => <button key={t[0]} className={cur === t[0] ? 'on' : ''} onClick={(e) => { setTab(t[0]); e.currentTarget.scrollIntoView?.({ inline: 'center', block: 'nearest' }); }}>{t[1]}</button>)}
        <span className="gap" />
        <span className="status">{live ? '\u25CF live' : '\u25CB reconnecting'} &nbsp; <span className="srv">server: {location.host} &nbsp;</span> {me.name}{me.admin ? ' (admin)' : ''}</span>
      </nav>
      <main>
        {cur === 'day' && <DayView />}
        {cur === 'batch' && <BatchView />}
        {cur === 'fac' && <FacView />}
        {cur === 'track' && <TrackView />}
        {cur === 'rep' && <ReportView />}
        {cur === 'edit' && <EditView />}
        {cur === 'weekly' && <WeeklyView />}
        {cur === 'log' && <LogView />}
        {cur === 'users' && <UsersView />}
        {cur === 'acct' && <AccountView />}
      </main>
      {toast && <div className="toast">{toast}</div>}
    </Ctx.Provider>
  );
}
function Head({ children }) {
  return <header><h1>Timetable and Monthly Lecture Report <small>&nbsp; LJ Institute of Computer Applications - SEM 8, Jan-May 2027 (Integrated MCA and Integrated M.Sc IT)</small></h1>{children && <div className="acts">{children}</div>}</header>;
}
