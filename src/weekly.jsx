import React, { useMemo, useState } from 'react';
import { useD, Opts } from './views.jsx';
import { api, AuthError } from './api.js';
import { BS, SLOTS, DOW, ROOMS, nice, pd, fd, dur, derive, conflicts } from './lib.js';

const WD = [1, 2, 3, 4, 5, 6, 0]; const ISO = /^\d{4}-\d\d-\d\d$/;
const fits = (p, d) => p + d <= 6 && !(p < 3 && 3 < p + d);

/** Makes the photo small enough to send while keeping the text readable. */
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url;
    try { await img.decode(); } catch (e) { throw new Error('This file cannot be opened as a picture. Use a JPG or PNG photo.'); }
    for (const [max, q] of [[2400, 0.88], [2000, 0.8], [1600, 0.7], [1200, 0.6]]) {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      const u = c.toDataURL('image/jpeg', q); if (u.length < 1800000) return u;
    }
    throw new Error('The photo is too large.');
  } finally { URL.revokeObjectURL(url); }
}

export function WeeklyView() {
  const { D, meta, mutate, st } = useD(); const { C, FAC, BN, S, ST, byDate } = D;
  const teach = meta.days || [];
  const [batch, setBatch] = useState(''); const [pic, setPic] = useState(''); const [busy, setBusy] = useState(''); const [msg, setMsg] = useState('');
  const [rows, setRows] = useState([]); const [from, setFrom] = useState(teach[0] || '2027-01-09'); const [to, setTo] = useState(teach[teach.length - 1] || '2027-05-18');
  const [skipH, setSkipH] = useState(true); const [replace, setReplace] = useState(false);

  const choose = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; setMsg(''); try { setPic(await shrink(f)); } catch (x) { alert(x.message); } };
  const read = async () => {
    if (rows.length && !confirm('Replace the rows below with the ones from this photo?')) return;
    setBusy('read'); setMsg('');
    try {
      const j = await api('/api/admin/photo', { image: pic, batch: batch || null });
      if (!Array.isArray(j.rows)) throw new Error('The photo could not be read. Try again.');
      setRows(j.rows.map((r, i) => ({ ...r, k: 'p' + Date.now() + i, cid: r.cid ?? '', room: r.room || '', fac: r.fac || '' }))); setMsg(`Found ${j.rows.length} weekly classes. Compare every row with the photo before saving.`);
    } catch (x) { if (x instanceof AuthError) location.reload(); else alert(x.message); }
    setBusy('');
  };
  const set = (k, ch) => setRows(rows.map((r) => (r.k === k ? { ...r, ...ch } : r)));
  const addRow = () => setRows([...rows, { k: 'm' + Date.now(), wd: 1, start: 0, cid: '', room: '', fac: '', text: '', unsure: false }]);
  const problem = (r) => (r.cid === '' ? 'choose the subject' : !r.room ? 'choose the room' : !fits(r.start, dur(C[r.cid])) ? 'does not fit before/after lunch' : '');

  const plan = useMemo(() => {
    const p = { dates: [], skipped: [], add: [], same: 0, old: [], clashes: [] };
    if (!ISO.test(from) || !ISO.test(to) || from > to || pd(to) - pd(from) > 200 * 864e5) return p;
    const good = rows.filter((r) => !problem(r)), wds = new Set(good.map((r) => r.wd)), batches = new Set(good.map((r) => C[r.cid].b));
    for (let d = pd(from); fd(d) <= to; d.setDate(d.getDate() + 1)) if (wds.has(d.getDay())) (skipH && teach.length && !teach.includes(fd(d)) ? p.skipped : p.dates).push(fd(d));
    const keep = S.filter((x) => { const gone = replace && p.dates.includes(x[1]) && batches.has(C[x[0]].b); if (gone) p.old.push(x); return !gone; });
    const have = new Set(keep.map((x) => x[0] + '|' + x[1] + '|' + x[2]));
    p.dates.forEach((d) => good.forEach((r) => {
      if (r.wd !== pd(d).getDay()) return;
      const key = r.cid + '|' + d + '|' + r.start; if (have.has(key)) { p.same++; return; } have.add(key);
      p.add.push([+r.cid, d, r.start, dur(C[r.cid]), r.room, r.fac || null, key]);
    }));
    const before = new Set(conflicts(D)); p.clashes = p.add.length ? conflicts(derive(meta, [...keep, ...p.add], ST)).filter((x) => !before.has(x)) : [];
    return p;
  }, [rows, from, to, skipH, replace, D, meta]);
  const bad = rows.filter(problem).length;
  const save = async () => {
    if (!confirm(`Add ${plan.add.length} classes on ${plan.dates.length} dates, from ${nice(from)} to ${nice(to)}?` + (plan.old.length ? `\n\n${plan.old.length} existing classes of these batches on those dates will be DELETED first.` : '') + (plan.clashes.length ? `\n\nThis creates ${plan.clashes.length} clashes.` : ''))) return;
    setBusy('save');
    const j = await mutate('/api/edit', { op: 'weekly', from, to, replace, skip: plan.skipped, rows: rows.map((r) => ({ cid: +r.cid, wd: r.wd, start: r.start, room: r.room, fac: r.fac || null })) });
    setBusy(''); if (j) { setRows([]); setPic(''); setMsg(`Saved: ${plan.add.length} classes added${plan.old.length ? `, ${plan.old.length} old classes removed` : ''}.`); }
  };

  return (<>
    <h3>1. Choose the timetable photo</h3>
    <div className="bar">
      <select value={batch} onChange={(e) => setBatch(e.target.value)}><option value="">Batch: as written in the photo</option><Opts list={Object.entries(BN)} /></select>
      <label className="btnlike">Choose photo<input type="file" accept="image/*" className="hide" onChange={choose} /></label>
      <button className="b" disabled={!pic || !!busy} onClick={read}>{busy === 'read' ? 'Reading the photo, up to 2 minutes...' : 'Read photo'}</button>
      <button className="b" disabled={!!busy} onClick={addRow}>Add a row by hand</button>
    </div>
    <p className="note">Use a straight, sharp photo of one weekly timetable. The photo is sent to Anthropic&apos;s Claude service to be read; it is not stored in this system.</p>
    {msg && <div className="warn">{msg}</div>}
    {pic && <div className="wrap"><img src={pic} alt="Chosen timetable" className="shot" /></div>}
    {rows.length > 0 && <>
      <h3>2. Check every row</h3>
      <div className="wrap"><table className="cards"><tbody>
        <tr className="head"><th>Every</th><th>In the photo</th><th>Subject</th><th>Start lecture</th><th>Room</th><th>Faculty</th><th /></tr>
        {rows.map((r) => { const c = r.cid === '' ? null : C[r.cid], p = problem(r); return (<tr key={r.k} className={p || r.unsure ? 'check' : ''}>
          <td data-l="Every"><select value={r.wd} onChange={(e) => set(r.k, { wd: +e.target.value })}><Opts list={WD.map((w) => [w, DOW[w]])} /></select></td>
          <td data-l="In the photo" className="left ttl">{r.text || 'added by hand'}{(p || r.unsure) && <><br /><small className="err">{p || 'please check'}</small></>}</td>
          <td data-l="Subject"><select value={r.cid} className="subj" onChange={(e) => set(r.k, { cid: e.target.value === '' ? '' : +e.target.value, unsure: false })}><option value="">- choose -</option>
            {C.filter((x) => !batch || x.b === batch || x.id === r.cid).map((x) => <option key={x.id} value={x.id}>{BS[x.b]} - {x.name}</option>)}</select></td>
          <td data-l="Start"><select value={r.start} onChange={(e) => set(r.k, { start: +e.target.value })}>{SLOTS.map((s, i) => <option key={i} value={i}>{i + 1}: {s}{c && dur(c) > 1 ? ` (+${dur(c) - 1})` : ''}</option>)}</select></td>
          <td data-l="Room"><select value={r.room} onChange={(e) => set(r.k, { room: e.target.value })}><option value="">-</option><Opts list={ROOMS} /></select></td>
          <td data-l="Faculty"><select value={r.fac} onChange={(e) => set(r.k, { fac: e.target.value })}><option value="">{c ? `${c.f} (usual)` : 'usual'}</option><Opts list={FAC} /></select></td>
          <td className="act"><button className="b" onClick={() => setRows(rows.filter((x) => x.k !== r.k))}>Remove</button></td></tr>); })}
      </tbody></table></div>
      <h3>3. Repeat every week</h3>
      <div className="bar">From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /> to <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      <p><label><input type="checkbox" checked={skipH} onChange={(e) => setSkipH(e.target.checked)} /> Skip holidays (dates with no classes in the original timetable)</label></p>
      <p><label><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Delete the existing classes of these batches on those dates first</label></p>
      <p><b>{plan.add.length}</b> classes will be added on <b>{plan.dates.length}</b> dates{plan.same > 0 && `; ${plan.same} already exist and are left as they are`}{plan.old.length > 0 && <>; <b className="err">{plan.old.length} existing classes will be deleted</b></>}.</p>
      {plan.skipped.length > 0 && <p className="note">Skipped as holidays: {plan.skipped.map((d) => nice(d).slice(0, 10)).join(', ')}</p>}
      {plan.clashes.length > 0 && <><p className="err">This creates {plan.clashes.length} new clashes or limit problems:</p><ul>{plan.clashes.slice(0, 15).map((x, i) => <li key={i} className="err">{x}</li>)}{plan.clashes.length > 15 && <li>... and more</li>}</ul></>}
      <div className="bar"><button className="b save" disabled={!!bad || !plan.add.length || !!busy} onClick={save}>{busy === 'save' ? 'Saving...' : 'Save weekly timetable'}</button>
        {bad > 0 && <span className="err">{bad} row{bad > 1 ? 's' : ''} still need{bad > 1 ? '' : 's'} a correction.</span>}
        <a className="btnlike" href="/api/backup">Download a backup first</a></div>
    </>}
  </>);
}
