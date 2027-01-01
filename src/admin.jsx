import React, { useEffect, useState } from 'react';
import { useD } from './views.jsx';
import { api } from './api.js';

export function UsersView() {
  const { me, mutate, st } = useD(); const [users, setUsers] = useState(null);
  const load = async () => { try { setUsers(await api('/api/users')); } catch (e) { alert(e.message); } };
  useEffect(() => { load(); }, [st.version]);
  const perm = async (name, can, adm) => { await mutate('/api/admin/user', { name, action: 'perm', can_edit: can, is_admin: adm }); load(); };
  const reset = async (name) => {
    if (!confirm('Reset the password of ' + name + '?')) return;
    const j = await mutate('/api/admin/user', { name, action: 'reset' });
    if (j && j.pin) alert('New password for ' + name + ': ' + j.pin + '\n\nNote it down and give it to them.');
  };
  if (!users) return <p>Loading...</p>;
  return (<>
    <h3>Users</h3>
    <table><tbody>
      <tr><th>Faculty</th><th>Can edit timetable</th><th>Administrator</th><th /></tr>
      {users.map((u) => <tr key={u.name}><td><b>{u.name}</b></td>
        <td><input type="checkbox" checked={u.can_edit || u.is_admin} disabled={u.is_admin} onChange={(e) => perm(u.name, e.target.checked, u.is_admin)} /></td>
        <td><input type="checkbox" checked={u.is_admin} onChange={(e) => perm(u.name, u.can_edit, e.target.checked)} /></td>
        <td><button className="b" onClick={() => reset(u.name)}>Reset password</button></td></tr>)}
    </tbody></table>
    <p className="note">Administrators can edit everything, manage users and restore backups. (You are {me.name}.)</p>
  </>);
}
export function LogView() {
  const { st } = useD(); const [log, setLog] = useState(null);
  useEffect(() => { api('/api/log').then(setLog).catch((e) => alert(e.message)); }, [st.version]);
  if (!log) return <p>Loading...</p>;
  return (<><h3>Recent activity</h3><table><tbody>
    <tr><th>When</th><th>Who</th><th>What</th></tr>
    {log.map((l, i) => <tr key={i}><td>{l.ts}</td><td>{l.user}</td><td className="left">{l.msg}</td></tr>)}
  </tbody></table></>);
}
export function AccountView() {
  const { me, mutate, logout, st } = useD(); const [o, setO] = useState(''); const [n, setN] = useState('');
  const change = async () => { const j = await mutate('/api/pin', { old: o, new: n }); if (j) { alert('password changed'); setO(''); setN(''); } };
  const restore = (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (!confirm('Replace the whole timetable and all entered lectures with this backup, for everyone?')) { e.target.value = ''; return; }
    const r = new FileReader();
    r.onload = async () => { let o2; try { o2 = JSON.parse(r.result); } catch (x) { alert('Not a valid backup file'); return; } await mutate('/api/restore', o2); };
    r.readAsText(f);
  };
  return (<>
    <h3>Account - {me.name}</h3>
    <div className="bar">Current password <input id="curpw" type="password" style={{ width: 90 }} value={o} onChange={(e) => setO(e.target.value)} />
      New password (6+ characters) <input type="password" style={{ width: 110 }} value={n} onChange={(e) => setN(e.target.value)} />
      <button className="b" onClick={change}>Change password</button><button className="b" onClick={logout}>Log out</button></div>
    {me.admin && <><h3>Backup (administrator)</h3><div className="bar">
      <a className="btnlike" href="/api/backup">Download full backup</a>
      <label className="btnlike">Restore backup<input type="file" accept=".json" className="hide" onChange={restore} /></label></div></>}
    <h3>How it works</h3>
    <ul><li>Everyone sees the same live timetable. When anyone makes a change, every open screen updates within a second or two.</li>
      <li>Faculty enter their own lectures in <b>Lecture tracking</b>. If a colleague took a lecture, choose them under "Taken by".</li>
      <li>People with edit rights (set by the administrator) use <b>Edit timetable</b>; all changes appear in <b>Activity</b>.</li>
      <li>Downloads (Excel / print) always use the current timetable.</li></ul>
    <p className="note">Total lectures in timetable: {st.sess.reduce((a, x) => a + x[3], 0)}.</p>
  </>);
}
