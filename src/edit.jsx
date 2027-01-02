import React, { useEffect, useState } from 'react';
import { useD, Opts } from './views.jsx';
import { BR, BS, LUNCH, nice, fits, starts, slotName, lectNo, durAfter, toStored, conflicts, loadCheck, ROOMS } from './lib.js';
import { fullExcel } from './excel.js';

export function EditView() {
  const { D, me, mutate } = useD(); const { C, byDate, dates, days, fOf, FAC } = D;
  const [mode, setMode] = useState('Regular'); const [date, setDate] = useState(dates.Regular[0]); const [msg, setMsg] = useState('');
  const [chk, setChk] = useState(null); const [mv, setMv] = useState('');
  const [add, setAdd] = useState({ c: '', s: '', r: ROOMS[0], f: '' });
  const [sel, setSel] = useState([]); const [ed, setEd] = useState(null); const [busy, setBusy] = useState(false); // ticked ids; row being edited
  useEffect(() => { setSel([]); setEd(null); }, [date]);
  const ds = Array.from(new Set([...days[mode], date])).sort();
  const ss = (byDate[date] || []).slice().sort((a, b) => a[2] - b[2] || C[a[0]].b.localeCompare(C[b[0]].b));
  const cs = C.filter((c) => c.mode === mode); const addC = add.c !== '' && cs.some((c) => c.id === +add.c) ? +add.c : cs[0].id;
  const addS = add.s !== '' && fits(add.s, 1, mode) ? add.s : starts(1, mode)[0]; // the first lecture of the day until one is chosen
  const picked = ss.filter((x) => sel.includes(x[6])).map((x) => x[6]);
  const values = (x) => ({ batch: C[x[0]].b, cid: x[0], start: x[2], room: x[4], fac: fOf(x), date: x[1] });
  const startEdit = (x) => setEd({ id: x[6], old: values(x), now: values(x) });
  const change = (field, v) => setEd({ ...ed, now: { ...ed.now, [field]: v } });
  /** Another subject brings its usual faculty; going back to the old subject brings back the old faculty. */
  const pick = (batch, cid) => setEd({ ...ed, now: { ...ed.now, batch, cid, fac: cid === '' ? ed.now.fac : cid === ed.old.cid ? ed.old.fac : C[cid].f } });
  const pickBatch = (b) => { const { name } = C[ed.now.cid === '' ? ed.old.cid : ed.now.cid], same = C.find((c) => c.b === b && c.name === name); pick(b, same ? same.id : ''); };
  const save = async () => {
    const { old, now } = ed, other = now.cid !== old.cid; if (now.cid === '') { alert('Choose the subject'); return; }
    // with another subject the faculty is always sent, otherwise the server takes the usual one
    const fields = Object.fromEntries(Object.entries(now).filter(([k, v]) => k !== 'batch' && (v !== old[k] || (other && k === 'fac'))));
    if (!Object.keys(fields).length) { setEd(null); return; }
    if (fields.start !== undefined) fields.start = toStored(fields.start);
    if (fields.date !== undefined && !/^\d{4}-\d\d-\d\d$/.test(fields.date)) { alert('Pick a valid date'); return; }
    setBusy(true); const j = await mutate('/api/edit', { op: 'update', id: ed.id, fields }); setBusy(false);
    if (j) { setEd(null); setMsg(fields.date ? `Moved to ${nice(fields.date)}. Use the date box to open that day.` : 'Changes saved.'); }
  };
  const delPicked = async () => {
    if (!confirm(`Delete ${picked.length} selected session${picked.length > 1 ? 's' : ''} on ${nice(date)}?`)) return;
    setBusy(true); const j = await mutate('/api/edit', { op: 'delmany', ids: picked }); setBusy(false);
    if (j) { setSel([]); setMsg(`Deleted ${picked.length} session${picked.length > 1 ? 's' : ''}.`); }
  };
  const del = (x) => { if (confirm('Delete this session?')) mutate('/api/edit', { op: 'del', id: x[6] }); };
  const moveDay = async () => {
    if (!/^\d{4}-\d\d-\d\d$/.test(mv)) { alert('Pick a target date'); return; }
    if ((byDate[mv] || []).length && !confirm('The target date already has classes. Merge them (conflicts will be listed)?')) return;
    if (await mutate('/api/edit', { op: 'moveday', from: date, to: mv })) { setMsg(`All sessions moved to ${nice(mv)}.`); setDate(mv); }
  };
  const cf = conflicts(D, date);
  return (<>
    <div className="bar">
      <select value={mode} onChange={(e) => { setMode(e.target.value); setDate(dates[e.target.value][0]); setMsg(''); }}><Opts list={['Regular', 'OJT']} /></select>
      <select value={date} onChange={(e) => { setDate(e.target.value); setMsg(''); }}><Opts list={ds.map((d) => [d, nice(d)])} /></select>
      or date <input type="date" value={date} onChange={(e) => { if (e.target.value) { setDate(e.target.value); setMsg(''); } }} />
      <button className="b" onClick={() => setMsg('')}>Refresh</button>
    </div>
    {msg && <div className="warn">{msg}</div>}
    <h3>{nice(date)}</h3>
    {!ss.length ? <p className="note">No sessions on this date.</p> : <>
    <div className="bar">
      <label><input type="checkbox" checked={picked.length === ss.length} onChange={(e) => setSel(e.target.checked ? ss.map((x) => x[6]) : [])} /> Select all</label>
      <button className="b del" disabled={!picked.length || busy} onClick={delPicked}>Delete selected ({picked.length})</button>
    </div>
    <div className="wrap"><table className="cards"><tbody>
      <tr className="head"><th>Select</th><th>Batch</th><th>Subject</th><th>Start lecture</th><th>Room</th><th>Faculty</th><th>{ed ? 'Move to date' : 'Date'}</th><th>Action</th></tr>
      {ss.map((x) => {
        const on = !!ed && ed.id === x[6], c = C[x[0]], n = on && ed.now.cid !== '' ? C[ed.now.cid] : c, d = n === c ? x[3] : durAfter(x[3], c, n); // n: the subject as edited
        const st = starts(d, c.mode); if (on && !st.includes(ed.now.start)) st.push(ed.now.start); // too late for the new length: still shown, the server refuses it
        return (<tr key={x[6]} className={n.ty === 'P' ? 'lab' : ''}>
          <td data-l="Select"><input type="checkbox" aria-label={'Select ' + BS[c.b] + ' ' + c.name} checked={sel.includes(x[6])} onChange={(e) => setSel(e.target.checked ? [...sel, x[6]] : sel.filter((i) => i !== x[6]))} /></td>
          {on ? <>
          <td data-l="Batch and subject" className="left ttl" colSpan={2}>
            <select aria-label="Batch" className="fill" value={ed.now.batch} onChange={(e) => pickBatch(e.target.value)}><Opts list={BR[c.mode].map((b) => [b, BS[b]])} /></select>
            <select aria-label="Subject" className="fill" value={ed.now.cid} onChange={(e) => pick(ed.now.batch, +e.target.value)}>{ed.now.cid === '' && <option value="" disabled>- choose the subject -</option>}<Opts list={C.filter((y) => y.b === ed.now.batch).map((y) => [y.id, y.name])} /></select>
            {ed.now.cid === '' ? <small className="err">choose the subject</small> : <small>{d} lecture{d > 1 ? 's' : ''}</small>}</td>
          <td data-l="Start"><select value={ed.now.start} onChange={(e) => change('start', +e.target.value)}>{st.map((p) => <option key={p} value={p}>{slotName(p, c.mode)}{d > 1 ? ` (+${d - 1})` : ''}</option>)}</select></td>
          <td data-l="Room"><select value={ed.now.room} onChange={(e) => change('room', e.target.value)}><Opts list={ROOMS} /></select></td>
          <td data-l="Faculty"><select value={ed.now.fac} onChange={(e) => change('fac', e.target.value)}><Opts list={FAC} /></select></td>
          <td data-l="Move to"><input type="date" value={ed.now.date} onChange={(e) => change('date', e.target.value)} /></td>
          <td className="act"><button className="b" disabled={busy} onClick={save}>Save</button> <button className="b" disabled={busy} onClick={() => setEd(null)}>Cancel</button></td>
          </> : <>
          <td data-l="Batch">{BS[c.b]}</td><td className="left ttl">{c.name}<br /><small>{d} lecture{d > 1 ? 's' : ''}</small></td>
          <td data-l="Start">{slotName(x[2], c.mode)}{d > 1 ? ` (+${d - 1})` : ''}</td><td data-l="Room">{x[4]}</td><td data-l="Faculty">{fOf(x)}</td><td data-l="Date">{nice(x[1])}</td>
          <td className="act"><button className="b" onClick={() => startEdit(x)}>Edit</button> <button className="b" onClick={() => del(x)}>Delete</button></td>
          </>}</tr>);
      })}
    </tbody></table></div></>}
    <h3>Add a session on this date</h3>
    <div className="bar">
      <select value={addC} onChange={(e) => setAdd({ ...add, c: e.target.value })}>{cs.map((c) => <option key={c.id} value={c.id}>{BS[c.b] + ' - ' + c.name}</option>)}</select>
      <select value={addS} onChange={(e) => setAdd({ ...add, s: +e.target.value })}>{starts(1, mode).map((p) => <option key={p} value={p}>{slotName(p, mode)}</option>)}</select>
      <select value={add.r} onChange={(e) => setAdd({ ...add, r: e.target.value })}><Opts list={ROOMS} /></select>
      <select value={add.f} onChange={(e) => setAdd({ ...add, f: e.target.value })}><option value="">Faculty as per course</option>{FAC.map((f) => <option key={f}>{f}</option>)}</select>
      <button className="b" onClick={() => mutate('/api/edit', { op: 'add', cid: addC, date, start: toStored(addS), room: add.r, fac: add.f || null })}>Add</button>
    </div>
    <p className="note">Practicals add 2 consecutive lectures, React Native 3. 12:35 - 1:25 (lecture {lectNo(LUNCH, mode)}) is the lunch break for divisions without a class then.</p>
    <h3>Whole day</h3>
    <div className="bar">Move all sessions of this day to <input type="date" value={mv} onChange={(e) => setMv(e.target.value)} /><button className="b" onClick={moveDay}>Move day</button>
      <button className="b" onClick={() => { if (confirm('Delete ALL sessions on ' + nice(date) + '? (use for a new holiday or event)')) mutate('/api/edit', { op: 'cancelday', date }); }}>Cancel this day (holiday/event)</button></div>
    <h3>Problems on this date</h3>
    {cf.length ? <ul>{cf.map((x, i) => <li key={i} className="err">{x}</li>)}</ul> : <p className="note good">No clashes on this date.</p>}
    <h3>Whole timetable</h3>
    <div className="bar"><button className="b" onClick={() => setChk({ cf: conflicts(D), lc: loadCheck(D) })}>Check everything (clashes and loads)</button>
      <button className="b" onClick={() => fullExcel(D)}>Download full timetable (Excel)</button>
      {me.admin && <button className="b" onClick={() => { if (confirm('Discard ALL timetable changes for everyone and go back to the original timetable?')) mutate('/api/edit', { op: 'reset' }); }}>Reset to original timetable (admin)</button>}</div>
    {chk && <><p><b>{chk.cf.length}</b> clash/limit problems; <b>{chk.lc.length}</b> courses where scheduled lectures differ from the load.</p>
      {chk.cf.length > 0 && <ul>{chk.cf.slice(0, 60).map((x, i) => <li key={i}>{x}</li>)}{chk.cf.length > 60 && <li>... and more</li>}</ul>}
      {chk.lc.length > 0 && <ul>{chk.lc.map((x, i) => <li key={i}>{x}</li>)}</ul>}</>}
  </>);
}
