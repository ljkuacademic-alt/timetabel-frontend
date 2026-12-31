import React, { useState } from 'react';
import { useD, Opts } from './views.jsx';
import { BS, SLOTS, DOW, nice, pd, conflicts, loadCheck, dlXLS, ROOMS } from './lib.js';

export function EditView() {
  const { D, me, mutate } = useD(); const { C, S, byDate, dates, fOf, FAC, BN } = D;
  const [mode, setMode] = useState('Regular'); const [date, setDate] = useState(dates.Regular[0]); const [msg, setMsg] = useState('');
  const [chk, setChk] = useState(null); const [mv, setMv] = useState('');
  const [add, setAdd] = useState({ c: '', s: 0, r: ROOMS[0], f: '' });
  const ds = Array.from(new Set([...dates[mode], date])).sort();
  const ss = (byDate[date] || []).slice().sort((a, b) => a[2] - b[2] || C[a[0]].b.localeCompare(C[b[0]].b));
  const cs = C.filter((c) => c.mode === mode); const addC = add.c !== '' && cs.some((c) => c.id === +add.c) ? +add.c : cs[0].id;
  const set = (x, field, v) => {
    if (field === 'date') { if (!/^\d{4}-\d\d-\d\d$/.test(v)) { alert('Pick a valid date'); return; } setMsg(`Moved to ${nice(v)}. Use the date box to open that day.`); }
    mutate('/api/edit', { op: 'set', id: x[6], field, value: field === 'start' ? +v : (v === '' ? null : v) });
  };
  const del = (x) => { if (confirm('Delete this session?')) mutate('/api/edit', { op: 'del', id: x[6] }); };
  const moveDay = async () => {
    if (!/^\d{4}-\d\d-\d\d$/.test(mv)) { alert('Pick a target date'); return; }
    if ((byDate[mv] || []).length && !confirm('The target date already has classes. Merge them (conflicts will be listed)?')) return;
    if (await mutate('/api/edit', { op: 'moveday', from: date, to: mv })) { setMsg(`All sessions moved to ${nice(mv)}.`); setDate(mv); }
  };
  const exportAll = () => dlXLS('Timetable-edited.xls', '<table><tr><th>Date</th><th>Day</th><th>Mode</th><th>Time</th><th>Batch</th><th>Subject</th><th>Faculty</th><th>Room</th></tr>' +
    S.slice().sort((a, b) => a[1].localeCompare(b[1]) || a[2] - b[2]).map((x) => { const c = C[x[0]]; return `<tr><td>${x[1]}</td><td>${DOW[pd(x[1]).getDay()]}</td><td>${c.mode}</td><td>${SLOTS[x[2]].split(' - ')[0]}-${SLOTS[x[2] + x[3] - 1].split(' - ')[1]}</td><td>${BN[c.b]}</td><td>${c.name.replace(/</g, '&lt;')}</td><td>${fOf(x)}</td><td>${x[4]}</td></tr>`; }).join('') + '</table>');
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
    {!ss.length ? <p className="note">No sessions on this date.</p> : <div className="wrap"><table className="cards"><tbody>
      <tr className="head"><th>Batch</th><th>Subject</th><th>Start lecture</th><th>Room</th><th>Faculty</th><th>Move to date</th><th /></tr>
      {ss.map((x) => {
        const c = C[x[0]], d = x[3], st = [0, 1, 2, 3, 4, 5].filter((p) => p + d <= 6 && !(p < 3 && 3 < p + d));
        return (<tr key={x[6]} className={c.ty === 'P' ? 'lab' : ''}>
          <td data-l="Batch">{BS[c.b]}</td><td className="left ttl">{c.name}<br /><small>{d} lecture{d > 1 ? 's' : ''}</small></td>
          <td data-l="Start"><select value={x[2]} onChange={(e) => set(x, 'start', e.target.value)}>{st.map((p) => <option key={p} value={p}>{p + 1}: {SLOTS[p]}{d > 1 ? ` (+${d - 1})` : ''}</option>)}</select></td>
          <td data-l="Room"><select value={x[4]} onChange={(e) => set(x, 'room', e.target.value)}><Opts list={ROOMS} /></select></td>
          <td data-l="Faculty"><select value={fOf(x)} onChange={(e) => set(x, 'fac', e.target.value)}><Opts list={FAC} /></select></td>
          <td data-l="Move to"><input type="date" value={x[1]} onChange={(e) => set(x, 'date', e.target.value)} /></td>
          <td><button className="b" onClick={() => del(x)}>Delete</button></td></tr>);
      })}
    </tbody></table></div>}
    <h3>Add a session on this date</h3>
    <div className="bar">
      <select value={addC} onChange={(e) => setAdd({ ...add, c: e.target.value })}>{cs.map((c) => <option key={c.id} value={c.id}>{BS[c.b] + ' - ' + c.name}</option>)}</select>
      <select value={add.s} onChange={(e) => setAdd({ ...add, s: +e.target.value })}>{SLOTS.map((s, p) => <option key={p} value={p}>{p + 1}: {s}</option>)}</select>
      <select value={add.r} onChange={(e) => setAdd({ ...add, r: e.target.value })}><Opts list={ROOMS} /></select>
      <select value={add.f} onChange={(e) => setAdd({ ...add, f: e.target.value })}><option value="">Faculty as per course</option>{FAC.map((f) => <option key={f}>{f}</option>)}</select>
      <button className="b" onClick={() => mutate('/api/edit', { op: 'add', cid: addC, date, start: add.s, room: add.r, fac: add.f || null })}>Add</button>
    </div>
    <p className="note">Practicals add 2 consecutive lectures, React Native 3. Choose a start lecture that fits before or after lunch.</p>
    <h3>Whole day</h3>
    <div className="bar">Move all sessions of this day to <input type="date" value={mv} onChange={(e) => setMv(e.target.value)} /><button className="b" onClick={moveDay}>Move day</button>
      <button className="b" onClick={() => { if (confirm('Delete ALL sessions on ' + nice(date) + '? (use for a new holiday or event)')) mutate('/api/edit', { op: 'cancelday', date }); }}>Cancel this day (holiday/event)</button></div>
    <h3>Problems on this date</h3>
    {cf.length ? <ul>{cf.map((x, i) => <li key={i} className="err">{x}</li>)}</ul> : <p className="note good">No clashes on this date.</p>}
    <h3>Whole timetable</h3>
    <div className="bar"><button className="b" onClick={() => setChk({ cf: conflicts(D), lc: loadCheck(D) })}>Check everything (clashes and loads)</button>
      <button className="b" onClick={exportAll}>Download full timetable (Excel)</button>
      {me.admin && <button className="b" onClick={() => { if (confirm('Discard ALL timetable changes for everyone and go back to the original timetable?')) mutate('/api/edit', { op: 'reset' }); }}>Reset to original timetable (admin)</button>}</div>
    {chk && <><p><b>{chk.cf.length}</b> clash/limit problems; <b>{chk.lc.length}</b> courses where scheduled lectures differ from the load.</p>
      {chk.cf.length > 0 && <ul>{chk.cf.slice(0, 60).map((x, i) => <li key={i}>{x}</li>)}{chk.cf.length > 60 && <li>... and more</li>}</ul>}
      {chk.lc.length > 0 && <ul>{chk.lc.map((x, i) => <li key={i}>{x}</li>)}</ul>}</>}
  </>);
}
