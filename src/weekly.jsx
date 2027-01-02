import React, { useMemo, useState } from 'react';
import { useD, Opts } from './views.jsx';
import { api, AuthError } from './api.js';
import { BS, SLOTS, DOW, ROOMS, CLSR, LABR, isLab, nice, pd, fd, dur, derive, conflicts, fits, starts, slotName, toStored, fromStored } from './lib.js';

const WD = [1, 2, 3, 4, 5, 6, 0]; const ISO = /^\d{4}-\d\d-\d\d$/;

/** Turns the photo by quarter turns and makes it small enough to send while keeping the text readable. */
async function shrink(file, turn) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url;
    try { await img.decode(); } catch (e) { throw new Error('This file cannot be opened as a picture. Use a JPG or PNG photo.'); }
    for (const [max, q] of [[2400, 0.88], [2000, 0.8], [1600, 0.7], [1200, 0.6]]) {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      const w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
      c.width = turn % 2 ? h : w; c.height = turn % 2 ? w : h;
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.translate(c.width / 2, c.height / 2); g.rotate((turn * Math.PI) / 2); g.drawImage(img, -w / 2, -h / 2, w, h);
      const u = c.toDataURL('image/jpeg', q); if (u.length < 1800000) return u;
    }
    throw new Error('The photo is too large.');
  } finally { URL.revokeObjectURL(url); }
}

export function WeeklyView() {
  const { D, meta, mutate, st } = useD(); const { C, FAC, BN, S, ST, byDate } = D;
  const teach = meta.days || [];
  const [batch, setBatch] = useState(''); const [day, setDay] = useState(''); const [file, setFile] = useState(null); const [turn, setTurn] = useState(0); const [faint, setFaint] = useState([]); const [notes, setNotes] = useState([]); const [pic, setPic] = useState(''); const [busy, setBusy] = useState(''); const [msg, setMsg] = useState('');
  const [rows, setRows] = useState([]); const [from, setFrom] = useState(teach[0] || '2027-01-09'); const [to, setTo] = useState(teach[teach.length - 1] || '2027-05-18');
  const [skipH, setSkipH] = useState(false); const [replace, setReplace] = useState(false);

  const show = async (f, t) => { try { setPic(await shrink(f, t)); setFile(f); setTurn(t); } catch (x) { alert(x.message); } };
  const choose = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; setMsg(''); await show(f, 0); };
  const read = async () => {
    setBusy('read'); setMsg('');
    try {
      const j = await api('/api/admin/photo', { image: pic, batch: batch || null, day: day === '' ? null : +day });
      if (!Array.isArray(j.rows)) throw new Error('The photo could not be read. Try again.');
      const got = j.rows.map((r, i) => ({ ...r, start: fromStored(r.start), k: 'p' + Date.now() + i, photo: true, wd: r.wd ?? '', batch: r.batch || '', cid: r.cid ?? '', room: r.room || '', fac: r.fac || '' }));
      const fresh = got.filter((r) => !r.faint), again = new Set(got.map(where)), stay = (r) => !r.photo || !again.has(where(r)); // reading the same page again replaces its rows, other days stay
      setRows([...rows.filter(stay), ...fresh].sort(order)); setFaint([...faint.filter(stay), ...got.filter((r) => r.faint)].sort(order)); setNotes(j.notes || []);
      setMsg(`Found ${fresh.length} weekly classes. Compare every row with the photo before saving. You can then read the photo of the next day; these rows stay.`);
    } catch (x) { if (x instanceof AuthError) location.reload(); else alert(x.message); }
    setBusy('');
  };
  const where = (r) => r.wd + '|' + r.batch, order = (a, b) => (a.wd === '' ? -1 : (a.wd + 6) % 7) - (b.wd === '' ? -1 : (b.wd + 6) % 7) || a.batch.localeCompare(b.batch) || a.start - b.start;
  const modeOf = (r) => (r.cid !== '' ? C[r.cid].mode : r.batch ? (r.batch[0] === 'O' ? 'OJT' : 'Regular') : r.wd === 0 || r.wd === 6 ? 'OJT' : 'Regular');
  const len = (r) => (C[r.cid].ty === 'P' ? r.d : 1);
  const set = (k, ch) => setRows(rows.map((r) => (r.k === k ? { ...r, ...ch } : r)));
  const addRow = () => { const r = { k: 'm' + Date.now(), wd: day === '' ? 1 : +day, batch, d: 1, cid: '', room: '', fac: '', text: '', unsure: false }; setRows([...rows, { ...r, start: starts(1, modeOf(r))[0] }]); };
  const problem = (r) => (r.wd === '' ? 'choose the day' : r.cid === '' ? 'choose the subject' : !r.room ? 'choose the room' : !fits(r.start, 1, modeOf(r)) ? 'weekday classes start at 9:50' : !fits(r.start, len(r), modeOf(r)) ? 'goes past the last lecture' : '');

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
      p.add.push([+r.cid, d, r.start, len(r), r.room, r.fac || null, key]);
    }));
    const before = new Set(conflicts(D)); p.clashes = p.add.length ? conflicts(derive(meta, [...keep, ...p.add], ST)).filter((x) => !before.has(x)) : [];
    return p;
  }, [rows, from, to, skipH, replace, D, meta]);
  /** Fills empty rooms with the room this batch uses most at that time, if it is free on every date. */
  const suggestRooms = () => {
    const used = {}; S.forEach((x) => { const k = C[x[0]].b + '|' + x[2] + '|' + x[4]; used[k] = (used[k] || 0) + 1; });
    const batches = new Set(rows.filter((r) => r.cid !== '').map((r) => C[r.cid].b)), out = rows.map((r) => ({ ...r }));
    const meet = (a, n, b, m) => a < b + m && b < a + n; let left = 0;
    out.forEach((r) => {
      if (r.room || r.cid === '' || r.wd === '') return;
      const c = C[r.cid], n = len(r), list = isLab(c) ? LABR : CLSR, busyRooms = new Set();
      S.forEach((x) => { const gone = replace && batches.has(C[x[0]].b); if (!gone && x[1] >= from && x[1] <= to && pd(x[1]).getDay() === r.wd && meet(x[2], x[3], r.start, n)) busyRooms.add(x[4]); });
      out.forEach((o) => { if (o !== r && o.room && o.cid !== '' && o.wd === r.wd && meet(o.start, len(o), r.start, n)) busyRooms.add(o.room); });
      const free = ROOMS.filter((m) => !busyRooms.has(m) && [...Array(n).keys()].every((i) => (list[r.start + i] || []).includes(m)));
      const count = (m) => used[c.b + '|' + r.start + '|' + m] || 0; free.sort((a, b) => count(b) - count(a));
      if (free.length) { r.room = free[0]; r.guess = true; } else left++;
    });
    setRows(out); if (left) alert(`No free room was found for ${left} row${left > 1 ? 's' : ''}. Choose ${left > 1 ? 'them' : 'it'} by hand.`);
  };
  const same = {}; plan.clashes.forEach((x) => { const k = x.slice(0, 3) + x.slice(15); same[k] = (same[k] || 0) + 1; }); // 'Mon 18-Jan-2027...' every week is one problem
  const clashes = Object.entries(same);
  const bad = rows.filter(problem).length, noRoom = rows.filter((r) => !r.room).length;
  const save = async () => {
    if (!confirm(`Add ${plan.add.length} classes on ${plan.dates.length} dates, from ${nice(from)} to ${nice(to)}?` + (plan.old.length ? `\n\n${plan.old.length} existing classes of these batches on those dates will be DELETED first.` : '') + (plan.clashes.length ? `\n\nThis creates ${clashes.length} clashes or limit problems.` : ''))) return;
    setBusy('save');
    const j = await mutate('/api/edit', { op: 'weekly', from, to, replace, skip: plan.skipped, rows: rows.map((r) => ({ cid: +r.cid, wd: r.wd, start: toStored(r.start), d: len(r), room: r.room, fac: r.fac || null })) });
    setBusy(''); if (j) { setRows([]); setFaint([]); setNotes([]); setPic(''); setMsg(`Saved: ${plan.add.length} classes added${plan.old.length ? `, ${plan.old.length} old classes removed` : ''}.`); }
  };

  return (<>
    <h3>1. Choose the timetable photo</h3>
    <div className="bar">
      <select value={batch} onChange={(e) => setBatch(e.target.value)}><option value="">Divisions: as written in the photo</option><Opts list={Object.entries(BN)} /></select>
      <select value={day} onChange={(e) => setDay(e.target.value)}><option value="">Day: as written in the photo</option><Opts list={WD.map((w) => [w, DOW[w]])} /></select>
      <label className="btnlike">Choose photo<input type="file" accept="image/*" className="hide" onChange={choose} /></label>
      <button className="b" disabled={!pic || !!busy} onClick={() => show(file, (turn + 1) % 4)}>Turn photo</button>
      <button className="b" disabled={!pic || !!busy} onClick={read}>{busy === 'read' ? 'Reading the photo, up to 2 minutes...' : 'Read photo'}</button>
      <button className="b" disabled={!!busy} onClick={addRow}>Add a row by hand</button>
    </div>
    <p className="note">Use one photo for each day with all divisions side by side, or one photo of a single division&apos;s week. Handwriting is fine. If the page is sideways, press Turn photo until you can read it. {meta.reader ? `The photo is sent to ${meta.reader} to be read; it is not stored in this system.` : 'Photo reading is not set up on the server yet, but you can add rows by hand.'}{meta.reader === 'Google Gemini' && ' On the free plan Google may use it to improve its products, so do not send pages with student details.'}</p>
    {msg && <div className="warn">{msg}</div>}
    {pic && <div className="wrap"><img src={pic} alt="Chosen timetable" className="shot" /></div>}
    {notes.length > 0 && <ul>{notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
    {faint.length > 0 && <div className="warn faint"><b>Left out because the writing looks erased or crossed out:</b><ul>{faint.map((r) => <li key={r.k}>{r.wd === '' ? '' : DOW[r.wd] + ' '}{BS[r.batch] || ''} {SLOTS[r.start]}: {r.text} <button className="b" onClick={() => { setRows([...rows, { ...r, faint: false, unsure: true }].sort(order)); setFaint(faint.filter((x) => x.k !== r.k)); }}>Add to the list</button></li>)}</ul></div>}
    {rows.length > 0 && <>
      <h3>2. Check every row</h3>
      {noRoom > 0 && <div className="bar"><button className="b" disabled={!!busy} onClick={suggestRooms}>Suggest free rooms</button><span>{noRoom} row{noRoom > 1 ? 's have' : ' has'} no room in the photo.</span></div>}
      <div className="wrap"><table className="cards"><tbody>
        <tr className="head"><th>Every</th><th>Division</th><th>In the photo</th><th>Subject</th><th>Start lecture</th><th>Room</th><th>Faculty</th><th /></tr>
        {rows.map((r) => { const c = r.cid === '' ? null : C[r.cid], p = problem(r); return (<tr key={r.k} className={p || r.unsure ? 'check' : ''}>
          <td data-l="Every"><select value={r.wd} onChange={(e) => set(r.k, { wd: +e.target.value })}>{r.wd === '' && <option value="">-</option>}<Opts list={WD.map((w) => [w, DOW[w]])} /></select></td>
          <td data-l="Division">{c ? BS[c.b] : BS[r.batch] || '-'}</td>
          <td data-l="In the photo" className="left ttl">{r.text || 'added by hand'}{(p || r.unsure) && <><br /><small className="err">{p || 'please check'}</small></>}{r.guess && <><br /><small>room is a suggestion</small></>}</td>
          <td data-l="Subject"><select value={r.cid} className="subj" onChange={(e) => set(r.k, { cid: e.target.value === '' ? '' : +e.target.value, d: e.target.value === '' ? 1 : dur(C[e.target.value]), unsure: false })}><option value="">- choose -</option>
            {C.filter((x) => !r.batch || x.b === r.batch || x.id === r.cid).map((x) => <option key={x.id} value={x.id}>{BS[x.b]} - {x.name}</option>)}</select></td>
          <td data-l="Start"><select value={r.start} onChange={(e) => set(r.k, { start: +e.target.value })}>{SLOTS.map((s, i) => (fits(i, 1, modeOf(r)) ? <option key={i} value={i}>{slotName(i, modeOf(r))}</option> : i === r.start && <option key={i} value={i}>{s}</option>))}</select>{c && c.ty === 'P' && <> <select aria-label="Length" value={r.d} onChange={(e) => set(r.k, { d: +e.target.value })}><Opts list={[[1, '1 lecture'], [2, '2 lectures'], [3, '3 lectures']]} /></select></>}</td>
          <td data-l="Room"><select value={r.room} onChange={(e) => set(r.k, { room: e.target.value, guess: false })}><option value="">-</option><Opts list={ROOMS} /></select></td>
          <td data-l="Faculty"><select value={r.fac} onChange={(e) => set(r.k, { fac: e.target.value })}><option value="">{c ? `${c.f} (usual)` : 'usual'}</option><Opts list={FAC} /></select></td>
          <td className="act"><button className="b" onClick={() => setRows(rows.filter((x) => x.k !== r.k))}>Remove</button></td></tr>); })}
      </tbody></table></div>
      <h3>3. Repeat every week</h3>
      <div className="bar">From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /> to <input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      <p><label><input type="checkbox" checked={skipH} onChange={(e) => setSkipH(e.target.checked)} /> Skip holidays (dates with no classes in the original timetable)</label></p>
      <p><label><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Delete the existing classes of these batches on those dates first</label></p>
      <p><b>{plan.add.length}</b> classes will be added on <b>{plan.dates.length}</b> dates{plan.same > 0 && `; ${plan.same} already exist and are left as they are`}{plan.old.length > 0 && <>; <b className="err">{plan.old.length} existing classes will be deleted</b></>}.</p>
      {plan.skipped.length > 0 && <p className="note">Skipped as holidays: {plan.skipped.map((d) => nice(d).slice(0, 10)).join(', ')}</p>}
      {plan.clashes.length > 0 && <><p className="err">This creates {clashes.length} new clash{clashes.length > 1 ? 'es' : ''} or limit problem{clashes.length > 1 ? 's' : ''}:</p>{!replace && <p className="note">If this photo is the new timetable for these divisions, tick the delete box above, otherwise the old classes stay and clash with the new ones.</p>}<ul>{clashes.slice(0, 20).map(([x, n]) => <li key={x} className="err">{x} - on {n} date{n > 1 ? 's' : ''}</li>)}{clashes.length > 20 && <li>... and more</li>}</ul></>}
      <div className="bar"><button className="b save" disabled={!!bad || !plan.add.length || !!busy} onClick={save}>{busy === 'save' ? 'Saving...' : 'Save weekly timetable'}</button>
        {bad > 0 && <span className="err">{bad} row{bad > 1 ? 's' : ''} still need{bad > 1 ? '' : 's'} a correction.</span>}
        <a className="btnlike" href="/api/backup">Download a backup first</a></div>
    </>}
  </>);
}
