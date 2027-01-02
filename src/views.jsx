import React, { useContext, useRef, useState } from 'react';
import { Ctx } from './App.jsx';
import { BR, BS, SLOTS, MON, mondays, nice, code, weekDates, timeRange, dlXLS, pct, facRows, report, courseTotals, lectures, isLunch, lectNo, fits, LUNCH } from './lib.js';
import { dayExcel, batchExcel, facultyExcel } from './excel.js';

export const useD = () => useContext(Ctx);

export function Opts({ list, label }) {
  return list.map((x) => { const v = Array.isArray(x) ? x[0] : x, l = Array.isArray(x) ? x[1] : x; return <option key={v} value={v}>{label ? label(l) : l}</option>; });
}
const cellClass = (c) => 'cell' + (c.ty === 'P' ? ' lab' : '');
/** Lecture number. Without a mode (a week with regular and OJT classes) both numbers are shown. */
const No = ({ p, mode }) => (mode ? <b>{lectNo(p, mode)}</b> : <>{fits(p, 1, 'Regular') && <><b>{lectNo(p, 'Regular')}</b><br /></>}<small>OJT {lectNo(p, 'OJT')}</small></>);
const Lunch = ({ span, mode }) => <tr><td><No p={LUNCH} mode={mode} /></td><td className="lunch" colSpan={span - 1}>LUNCH BREAK 12:30 - 1:30</td></tr>;
const Slot = ({ p, mode }) => <><td><No p={p} mode={mode} /></td><td className="stick time"><b>{SLOTS[p]}</b></td></>;
function Toolbar({ children, onExcel }) {
  return (
    <div className="bar">{children}
      <button className="b" onClick={onExcel}>Download Excel</button>
      <button className="b" onClick={() => window.print()}>Print / PDF</button>
    </div>
  );
}
/* ---- day ---- */
export function DayView() {
  const { D } = useD(); const { C, byDate, dates, days, fOf, BN } = D;
  const [mode, setMode] = useState('Regular'); const [date, setDate] = useState(dates.Regular[0]);
  const list = days[mode]; const cur = list.includes(date) ? date : list[0];
  const step = (n) => { const i = list.indexOf(cur) + n; if (i >= 0 && i < list.length) setDate(list[i]); };
  const bs = BR[mode], ss = (byDate[cur] || []).filter((x) => C[x[0]].mode === mode), occ = {};
  const rows = [];
  for (const p of lectures(ss, mode)) {
    if (isLunch(p, ss)) { rows.push(<Lunch key="l" span={2 + bs.length} mode={mode} />); continue; }
    rows.push(<tr key={p}><Slot p={p} mode={mode} />{bs.map((b) => {
      if (occ[b + p]) return null;
      const x = ss.find((y) => C[y[0]].b === b && y[2] === p);
      if (!x) return <td key={b} className="cell" />;
      const c = C[x[0]]; for (let q = p; q < p + x[3]; q++) occ[b + q] = 1;
      return <td key={b} className={cellClass(c)} rowSpan={x[3]}>{code(c)} [{fOf(x)}] [{x[4]}]</td>;
    })}</tr>);
  }
  return (<>
    <Toolbar onExcel={() => dayExcel(D, cur, mode)}>
      <select value={mode} onChange={(e) => { setMode(e.target.value); setDate(dates[e.target.value][0]); }}><Opts list={['Regular', 'OJT']} /></select>
      <button className="b" onClick={() => step(-1)}>&lt; Prev</button>
      <select value={cur} onChange={(e) => setDate(e.target.value)}><Opts list={list.map((d) => [d, nice(d)])} /></select>
      <button className="b" onClick={() => step(1)}>Next &gt;</button>
    </Toolbar>
    <div className="wrap"><table><tbody>
      <tr><th className="title" colSpan={2 + bs.length}>{nice(cur)} - SEM-8 {mode}</th></tr>
      <tr><th>Lect</th><th className="stick">Time</th>{bs.map((b) => <th key={b}>{BN[b]}</th>)}</tr>{rows}
    </tbody></table></div>
    {!ss.length && <p className="note"><b>No classes on this date.</b></p>}
    <p className="note">Green = practical (continuous block). Cell = Subject-Th/Pr [Faculty] [Room].</p>
  </>);
}
/* ---- batch week ---- */
export function BatchView() {
  const { D } = useD(); const { C, byDate, fOf, BN } = D;
  const [b, setB] = useState('R1'); const [week, setWeek] = useState('2027-01-18');
  const mode = b[0] === 'R' ? 'Regular' : 'OJT', ds = weekDates(week, mode), occ = {}, rows = [], ss = ds.flatMap((d) => byDate[d] || []).filter((x) => C[x[0]].b === b);
  for (const p of lectures(ss, mode)) {
    if (isLunch(p, ss)) { rows.push(<Lunch key="l" span={2 + ds.length} mode={mode} />); continue; }
    rows.push(<tr key={p}><Slot p={p} mode={mode} />{ds.map((d) => {
      if (occ[d + p]) return null;
      const x = (byDate[d] || []).find((y) => C[y[0]].b === b && y[2] === p);
      if (!x) return <td key={d} className={'cell' + (byDate[d] ? '' : ' off')} />;
      const c = C[x[0]]; for (let q = p; q < p + x[3]; q++) occ[d + q] = 1;
      return <td key={d} className={cellClass(c)} rowSpan={x[3]}>{code(c)} [{fOf(x)}] [{x[4]}]</td>;
    })}</tr>);
  }
  return (<>
    <Toolbar onExcel={() => batchExcel(D, b, week)}>
      <select value={b} onChange={(e) => { setB(e.target.value); setWeek(e.target.value[0] === 'R' ? '2027-01-18' : '2027-01-04'); }}><Opts list={Object.keys(BN)} label={(x) => BN[x]} /></select>
      <select value={week} onChange={(e) => setWeek(e.target.value)}><Opts list={mondays.map((d) => [d, 'Week of ' + nice(d)])} /></select>
    </Toolbar>
    <div className="wrap"><table><tbody>
      <tr><th className="title" colSpan={2 + ds.length}>{BN[b]} - week of {nice(week)}</th></tr>
      <tr><th>Lect</th><th className="stick">Time</th>{ds.map((d) => <th key={d}>{nice(d)}</th>)}</tr>{rows}
    </tbody></table></div>
  </>);
}
/* ---- faculty personal ---- */
export function FacView() {
  const { D, me } = useD(); const { C, byDate, fOf, FAC } = D;
  const [f, setF] = useState(FAC.includes(me.name) ? me.name : FAC[0]); const [week, setWeek] = useState('2027-01-18');
  const ds = weekDates(week, null), ss = ds.flatMap((d) => byDate[d] || []).filter((x) => fOf(x) === f);
  const modes = ['Regular', 'OJT'].filter((m) => ss.some((x) => C[x[0]].mode === m)), mode = modes.length === 2 ? null : modes[0] || 'Regular';
  return (<>
    <Toolbar onExcel={() => facultyExcel(D, f, week)}>
      <select value={f} onChange={(e) => setF(e.target.value)}><Opts list={FAC} /></select>
      <select value={week} onChange={(e) => setWeek(e.target.value)}><Opts list={mondays.map((d) => [d, 'Week of ' + nice(d)])} /></select>
    </Toolbar>
    <div className="wrap"><table><tbody>
      <tr><th className="title" colSpan={2 + ds.length}>{f} - personal timetable, week of {nice(week)}</th></tr>
      <tr><th>Lect</th><th className="stick">Time</th>{ds.map((d) => <th key={d}>{nice(d)}</th>)}</tr>
      {lectures(ss, mode).map((p) => (isLunch(p, ss) ? <Lunch key={p} span={2 + ds.length} mode={mode} /> :
          <tr key={p}><Slot p={p} mode={mode} />{ds.map((d) => {
            const x = (byDate[d] || []).find((y) => fOf(y) === f && y[2] <= p && p < y[2] + y[3]);
            if (!x) return <td key={d} className={'cell' + (byDate[d] ? '' : ' off')} />;
            const c = C[x[0]];
            return <td key={d} className={cellClass(c)}>{code(c)} {BS[c.b]} [{x[4]}]</td>;
          })}</tr>))}
    </tbody></table></div>
    <p className="note">Mon-Fri are regular classes, Sat-Sun are OJT. OJT starts at 8:00, so the same time has a different lecture number there.</p>
  </>);
}
/* ---- tracking ---- */
export function NumCell({ value, disabled, onCommit }) {
  const [v, setV] = useState(null); // null = not editing
  const shown = v === null ? (value === undefined ? '' : String(value)) : v;
  const commit = () => { if (v !== null && v !== (value === undefined ? '' : String(value))) onCommit(v); setV(null); };
  return <input className="num" type="number" inputMode="numeric" min="0" max="6" value={shown} disabled={disabled}
    onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />;
}
export function useMark() {
  const { D, me, mutate } = useD(); const { ST, facFor } = D;
  const can = (cid, d) => me.admin || me.can_edit || facFor(cid, d) === me.name || ST.sub[cid + '|' + d] === me.name;
  const setDone = (cid, date, v) => mutate('/api/done', { cid, date, n: v === '' ? null : Math.max(0, Math.min(6, parseInt(v, 10) || 0)) });
  const setSub = (cid, date, fac) => mutate('/api/sub', { cid, date, fac: fac || null });
  return { can, setDone, setSub };
}
function DayEntry({ date }) {
  const { D, mutate } = useD(); const { C, byDate, fOf, FAC, ST, alloc } = D; const { can, setDone, setSub } = useMark();
  const ss = (byDate[date] || []).slice().sort((a, b) => a[2] - b[2] || C[a[0]].b.localeCompare(C[b[0]].b));
  if (!ss.length) return <p className="note">No classes on this date (holiday, event, exam break or other mode).</p>;
  return (<table className="cards"><tbody>
    <tr className="head"><th>Time</th><th>Batch</th><th>Subject</th><th>Faculty (timetable)</th><th>Room</th><th>Allocated</th><th>Conducted</th><th>Taken by (if proxy)</th></tr>
    {ss.map((x) => {
      const c = C[x[0]], k = x[0] + '|' + date, v = ST.done[k], ok = can(x[0], date);
      return (<tr key={x[6]}>
        <td data-l="Time">{timeRange(x)}</td><td data-l="Batch">{BS[c.b]}</td><td className="left ttl">{c.name}</td><td data-l="Faculty">{fOf(x)}</td><td data-l="Room">{x[4]}</td><td data-l="Allocated">{alloc[k]}</td>
        <td data-l="Conducted"><NumCell value={v} disabled={!ok} onCommit={(n) => setDone(x[0], date, n)} />{ST.doneBy[k] && v !== undefined && <><br /><small>{ST.doneBy[k]}</small></>}</td>
        <td data-l="Taken by"><select disabled={!ok} value={ST.sub[k] || ''} onChange={(e) => setSub(x[0], date, e.target.value)}>
          <option value="">{fOf(x)} (same)</option>{FAC.filter((f) => f !== fOf(x)).map((f) => <option key={f}>{f}</option>)}</select></td>
      </tr>);
    })}
  </tbody></table>);
}
function TrackGrid({ b, tref }) {
  const { D } = useD(); const { C, dates, alloc, ST } = D; const { can, setDone } = useMark();
  const mode = b[0] === 'R' ? 'Regular' : 'OJT', cs = C.filter((c) => c.b === b), ds = dates[mode];
  return (<table ref={tref}><tbody>
    <tr><th rowSpan={3} className="stick">Date</th>{cs.map((c) => <th key={c.id} colSpan={2}>{c.short}</th>)}</tr>
    <tr>{cs.map((c) => <th key={c.id} colSpan={2}>{c.f}</th>)}</tr>
    <tr>{cs.map((c) => <React.Fragment key={c.id}><th>Alloc</th><th>Cond</th></React.Fragment>)}</tr>
    {ds.filter((d) => cs.some((c) => alloc[c.id + '|' + d])).map((d) => (
      <tr key={d}><td className="stick">{nice(d)}</td>{cs.map((c) => {
        const a = alloc[c.id + '|' + d];
        return a ? <React.Fragment key={c.id}><td>{a}</td><td><NumCell value={ST.done[c.id + '|' + d]} disabled={!can(c.id, d)} onCommit={(n) => setDone(c.id, d, n)} /></td></React.Fragment>
          : <React.Fragment key={c.id}><td className="off" /><td className="off" /></React.Fragment>;
      })}</tr>))}
    <tr><th className="stick">Total</th>{cs.map((c) => {
      let a = 0, n = 0; ds.forEach((d) => { a += alloc[c.id + '|' + d] || 0; n += ST.done[c.id + '|' + d] || 0; });
      return <React.Fragment key={c.id}><th>{a}</th><th>{n}</th></React.Fragment>;
    })}</tr>
  </tbody></table>);
}
export function TrackView() {
  const { D, mutate } = useD(); const { dates, BN } = D;
  const [trk, setTrk] = useState('day'); const [mode, setMode] = useState('Regular'); const [date, setDate] = useState(dates.Regular[0]); const [b, setB] = useState('R1'); const ref = useRef();
  const list = dates[mode]; const cur = list.includes(date) ? date : list[0];
  const step = (n) => { const i = list.indexOf(cur) + n; if (i >= 0 && i < list.length) setDate(list[i]); };
  return (<>
    <div className="bar">
      <select value={trk} onChange={(e) => setTrk(e.target.value)}><option value="day">Enter by date</option><option value="grid">Tracking sheet by batch</option></select>
      {trk === 'day' ? <>
        <select value={mode} onChange={(e) => { setMode(e.target.value); setDate(dates[e.target.value][0]); }}><Opts list={['Regular', 'OJT']} /></select>
        <button className="b" onClick={() => step(-1)}>&lt; Prev</button>
        <select value={cur} onChange={(e) => setDate(e.target.value)}><Opts list={list.map((d) => [d, nice(d)])} /></select>
        <button className="b" onClick={() => step(1)}>Next &gt;</button>
        <button className="b" onClick={() => mutate('/api/markall', { date: cur, value: true })}>Mark all conducted as per timetable</button>
        <button className="b" onClick={() => mutate('/api/markall', { date: cur, value: false })}>Clear this date</button>
      </> : <>
        <select value={b} onChange={(e) => setB(e.target.value)}><Opts list={Object.keys(BN)} label={(x) => BN[x]} /></select>
        <button className="b" onClick={() => dlXLS(`Tracking-${b}.xls`, ref.current.outerHTML)}>Download Excel</button>
      </>}
    </div>
    <div className="wrap">{trk === 'day' ? <DayEntry date={cur} /> : <TrackGrid b={b} tref={ref} />}</div>
    {trk === 'day' && <p className="note">Enter the number of lectures actually taken. Blank = not recorded yet. If another faculty member took the lecture, choose them in "Taken by": it counts for them in the report.</p>}
  </>);
}
/* ---- reports ---- */
function FacReport({ month }) {
  const { D } = useD(); const rows = facRows(D, month);
  const t = rows.reduce((s, r) => ({ a: s.a + r.a, k: s.k + r.k, ta: s.ta + r.ta, tk: s.tk + r.tk }), { a: 0, k: 0, ta: 0, tk: 0 });
  return (<table><tbody>
    <tr><th className="title" colSpan={8}>Faculty lecture report - {MON[month - 1]} 2027</th></tr>
    <tr><th className="stick">Faculty</th><th>Allocated (month)</th><th>Conducted (month)</th><th>Balance</th><th>% done</th><th>Allocated (semester)</th><th>Conducted (semester)</th><th>% semester</th></tr>
    {rows.map((r) => <tr key={r.f}><td className="stick"><b>{r.f}</b></td><td>{r.a}</td><td>{r.k}</td><td>{r.a - r.k}</td><td>{pct(r.k, r.a)}</td><td>{r.ta}</td><td>{r.tk}</td><td>{pct(r.tk, r.ta)}</td></tr>)}
    <tr><th className="stick">Total</th><th>{t.a}</th><th>{t.k}</th><th>{t.a - t.k}</th><th>{pct(t.k, t.a)}</th><th>{t.ta}</th><th>{t.tk}</th><th>{pct(t.tk, t.ta)}</th></tr>
  </tbody></table>);
}
function CourseReport({ month }) {
  const { D } = useD(); const r = report(D, month), tk = courseTotals(D);
  return (<table><tbody>
    <tr><th className="title" colSpan={9}>Course-wise report - {MON[month - 1]} 2027</th></tr>
    <tr><th>Mode</th><th>Batch</th><th>Course</th><th>Faculty</th><th>Load</th><th>Allocated (month)</th><th>Conducted (month)</th><th>Conducted (total)</th><th>Remaining of load</th></tr>
    {D.C.map((c) => <tr key={c.id}><td>{c.mode}</td><td>{BS[c.b]}</td><td className="left">{c.name}</td><td>{c.f}</td><td>{c.units}</td><td>{r.CA[c.id]}</td><td>{r.CK[c.id]}</td><td>{tk[c.id] || 0}</td><td>{c.units - (tk[c.id] || 0)}</td></tr>)}
  </tbody></table>);
}
export function ReportView() {
  const [month, setMonth] = useState(1); const r1 = useRef(), r2 = useRef(), all = useRef();
  return (<>
    <div className="bar">
      <select value={month} onChange={(e) => setMonth(+e.target.value)}><Opts list={[[1, 'January'], [2, 'February'], [3, 'March'], [4, 'April'], [5, 'May']]} /></select>
      <button className="b" onClick={() => dlXLS(`Faculty-Report-${MON[month - 1]}.xls`, r1.current.innerHTML + '<br>' + r2.current.innerHTML)}>Download this month (Excel)</button>
      <button className="b" onClick={() => dlXLS('Monthly-Lecture-Report-All.xls', all.current.innerHTML)}>Download all months (Excel)</button>
      <button className="b" onClick={() => window.print()}>Print / PDF</button>
    </div>
    <div className="wrap" ref={r1}><FacReport month={month} /></div>
    <h3>Course-wise</h3><div className="wrap" ref={r2}><CourseReport month={month} /></div>
    <div ref={all} className="hide">{[1, 2, 3, 4, 5].map((m) => <div key={m}><FacReport month={m} /><br /></div>)}<CourseReport month={1} /></div>
  </>);
}
