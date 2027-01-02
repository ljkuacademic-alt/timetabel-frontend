export const SLOTS = ['8:00 - 8:50', '8:55 - 9:45', '9:50 - 10:40', '10:45 - 11:35', '11:40 - 12:30', '12:35 - 1:25', '1:30 - 2:20', '2:25 - 3:15', '3:20 - 4:10', '4:15 - 5:05'];
/** How the server stores each time. 12:35, 8:00 and 8:55 were added later (7, 8, 9), so older classes and backups keep their meaning. On screen a time is its place in SLOTS. */
const STORED = [8, 9, 0, 1, 2, 7, 3, 4, 5, 6];
export const toStored = (p) => STORED[p];
export const fromStored = (s) => STORED.indexOf(s);
/** OJT starts at 8:00, regular classes at 9:50. Lecture numbers count from there, so 9:50 is lecture 3 in OJT and 1 otherwise. */
const FIRST = { Regular: 2, OJT: 0 };
export const lectNo = (p, mode) => p - FIRST[mode] + 1;
export const slotName = (p, mode) => lectNo(p, mode) + ': ' + SLOTS[p];
export const fits = (p, d, mode) => p >= FIRST[mode] && p + d <= SLOTS.length;
/** Every place where a class of d lectures can start. */
export const starts = (d, mode) => SLOTS.map((s, p) => p).filter((p) => fits(p, d, mode));
export const LUNCH = 5;
const during = (x, p) => x[2] <= p && p < x[2] + x[3];
/** Lecture rows to show. 4:15, and 8:00 and 8:55 outside OJT, only when one of these classes uses them. Without classes, 12:35 is shown as the lunch break. */
export const lectures = (ss, mode) => SLOTS.map((s, p) => p).filter((p) => (p >= FIRST[mode || 'Regular'] && p < SLOTS.length - 1) || ss.some((x) => during(x, p)));
export const isLunch = (p, ss) => p === LUNCH && !ss.some((x) => during(x, p));
export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
export const BR = { Regular: ['R1', 'R2', 'R3', 'R4', 'R5'], OJT: ['O1', 'O2', 'O3'] };
export const BS = { R1: 'IMCA-A', R2: 'IMCA-B', R3: 'IMCA-Cyber', R4: 'IMSC-AIML', R5: 'IMSC-Reg', O1: 'IMCA+IMSC AIML OJT', O2: 'Cyber OJT', O3: 'IMSC-Reg OJT' };
export const ROOMS = ['101', '202', '301', '105', '110', '114', '212', '314', '103', 'L-1', 'L-2', 'L-3'];
const AM = ['101', '202', '301'], PM = ['105', '110', '114', '212'], LAB_AM = ['314', '103'], LAB_PM = ['L-1', 'L-2', 'L-3'];
/** Rooms that are free in each lecture, in the order of SLOTS. */
export const CLSR = [AM, AM, AM, AM, [...AM, ...PM], PM, PM, PM, PM, PM];
export const LABR = [LAB_AM, LAB_AM, LAB_AM, LAB_AM, [...LAB_AM, ...LAB_PM], LAB_PM, LAB_PM, LAB_PM, LAB_PM, LAB_PM];

export const pd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const fd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
export const nice = (s) => { const d = pd(s); return DOW[d.getDay()] + ' ' + String(d.getDate()).padStart(2, '0') + '-' + MON[d.getMonth()] + '-' + d.getFullYear(); };
export const code = (c) => c.short.replace(' - LAB', '') + (c.ty === 'P' ? '-Pr' : '-Th');
export const isLab = (c) => c.ty === 'P' && c.units % 2 === 0 && !c.name.startsWith('Mobile Application');
export const dur = (c) => (c.ty === 'T' ? 1 : c.name.startsWith('Mobile Application') ? 3 : 2);
/** Length of a class that gets another subject: the usual length of the new one, but a practical length chosen by hand stays. Same rule as on the server. */
export const durAfter = (d, from, to) => (from.ty === 'P' && to.ty === 'P' && d !== dur(from) ? d : dur(to));
export const pct = (k, a) => (a ? Math.round((100 * k) / a) + '%' : '');
export const timeRange = (x) => SLOTS[x[2]].split(' - ')[0] + '-' + SLOTS[x[2] + x[3] - 1].split(' - ')[1];
export const mondays = (() => { const o = []; for (let d = new Date(2027, 0, 4); d <= new Date(2027, 4, 17); d.setDate(d.getDate() + 7)) o.push(fd(new Date(d))); return o; })();

export function weekDates(mon, mode) {
  const m = pd(mon), o = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(m); d.setDate(m.getDate() + i);
    const wk = d.getDay() === 0 || d.getDay() === 6;
    if ((mode === 'Regular' && !wk) || (mode === 'OJT' && wk) || !mode) o.push(fd(d));
  }
  return o;
}

/** Builds all derived lookups from the raw session list. */
export function derive(meta, S, ST) {
  const C = meta.courses, FAC = meta.fac;
  const fOf = (x) => x[5] || C[x[0]].f;
  const byDate = {};
  S.forEach((x) => { (byDate[x[1]] = byDate[x[1]] || []).push(x); });
  const dates = { Regular: [], OJT: [] };
  Object.keys(byDate).sort().forEach((d) => dates[C[byDate[d][0][0]].mode].push(d));
  const days = {}; // every day of the semester, with or without classes
  ['Regular', 'OJT'].forEach((m) => { days[m] = [...new Set([...mondays.flatMap((w) => weekDates(w, m)), ...dates[m]])].sort(); });
  const alloc = {};
  S.forEach((x) => { const k = x[0] + '|' + x[1]; alloc[k] = (alloc[k] || 0) + x[3]; });
  const facFor = (cid, d) => { const x = (byDate[d] || []).find((y) => y[0] == cid); return x ? fOf(x) : C[cid].f; };
  return { C, FAC, BN: meta.BN, fOf, byDate, dates, days, alloc, facFor, S, ST };
}

export function report(D, month) {
  const { C, FAC, S, ST, fOf, facFor } = D;
  const A = {}, K = {}, CA = {}, CK = {};
  FAC.forEach((f) => { A[f] = 0; K[f] = 0; });
  C.forEach((c) => { CA[c.id] = 0; CK[c.id] = 0; });
  S.forEach((x) => { if (pd(x[1]).getMonth() + 1 === month) { A[fOf(x)] += x[3]; CA[x[0]] += x[3]; } });
  Object.keys(ST.done).forEach((k) => {
    const [cid, d] = k.split('|');
    if (pd(d).getMonth() + 1 !== month) return;
    const f = ST.sub[k] || facFor(cid, d);
    K[f] = (K[f] || 0) + ST.done[k]; CK[cid] += ST.done[k];
  });
  return { A, K, CA, CK };
}
export function facRows(D, month) {
  const { FAC, S, ST, fOf, facFor } = D;
  const r = report(D, month), tot = {};
  FAC.forEach((f) => { tot[f] = { a: 0, k: 0 }; });
  S.forEach((x) => { tot[fOf(x)].a += x[3]; });
  Object.keys(ST.done).forEach((k) => { const [cid, d] = k.split('|'); const f = ST.sub[k] || facFor(cid, d); if (tot[f]) tot[f].k += ST.done[k]; });
  return FAC.map((f) => ({ f, a: r.A[f], k: r.K[f], ta: tot[f].a, tk: tot[f].k }));
}
export function courseTotals(D) {
  const tk = {};
  Object.keys(D.ST.done).forEach((k) => { const cid = k.split('|')[0]; tk[cid] = (tk[cid] || 0) + D.ST.done[k]; });
  return tk;
}

export function conflicts(D, only) {
  const { C, byDate, fOf } = D, out = [];
  (only ? [only] : Object.keys(byDate).sort()).forEach((d) => {
    const ss = byDate[d] || [], occ = {}, fc = {};
    ss.forEach((x) => {
      const c = C[x[0]], f = fOf(x), av = isLab(c) ? LABR : CLSR, tag = `${nice(d)}: ${BS[c.b]} ${c.short}`;
      if (!fits(x[2], x[3], c.mode)) out.push(tag + (x[2] + x[3] > SLOTS.length ? ' goes past 5:05' : ' starts before 9:50'));
      for (let p = x[2]; p < x[2] + x[3]; p++) {
        if (!(av[p] || []).includes(x[4])) out.push(`${tag}: room ${x[4]} is not free in lecture ${lectNo(p, c.mode)} (per room list)`);
        [['Batch ' + BS[c.b], 'B' + c.b], ['Faculty ' + f, 'F' + f], ['Room ' + x[4], 'R' + x[4]]].forEach(([n, k]) => {
          const kk = k + '|' + p;
          if (occ[kk] && !occ[kk].dup) { out.push(`${nice(d)} lecture ${lectNo(p, c.mode)}: ${n} is double-booked (${occ[kk].t} and ${c.short})`); occ[kk].dup = 1; }
          else if (!occ[kk]) occ[kk] = { t: c.short };
        });
      }
      fc[f] = (fc[f] || 0) + x[3];
    });
    Object.keys(fc).forEach((f) => { if (fc[f] > 4) out.push(`${nice(d)}: ${f} has ${fc[f]} lectures (limit 4)`); });
  });
  return out;
}
export function loadCheck(D) {
  const got = {};
  D.S.forEach((x) => { got[x[0]] = (got[x[0]] || 0) + x[3]; });
  return D.C.filter((c) => (got[c.id] || 0) !== c.units).map((c) => `${c.mode} ${BS[c.b]} - ${c.name} (${c.f}): scheduled ${got[c.id] || 0} of ${c.units}`);
}

export function download(name, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
export const dlXLS = (name, html) => download(name, new Blob(['<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body>' + html + '</body></html>'], { type: 'application/vnd.ms-excel' }));
