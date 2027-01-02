// Timetable downloads in the college's printed format (10 lectures, Break in red, footer for display date).
import { SLOTS, LUNCH, DOW, MON, BR, BS, pd, code, weekDates, download } from './lib.js';

const ROWS = ['8:00 - 8:50', '8:55 - 9:45', ...SLOTS]; const FIRST = 2; // the printed page starts two lectures before this system
/** The lecture a column has free in the middle of its day: 12:35 if possible, otherwise 11:40 or 1:30. */
const breakOf = (list) => [LUNCH, LUNCH - 1, LUNCH + 1].find((p) => !list.some((x) => x[2] <= p && p < x[2] + x[3]) && list.some((x) => x[2] < p) && list.some((x) => x[2] > p));
const ORDER = { Regular: ['R1', 'R2', 'R3', 'R5', 'R4'], OJT: BR.OJT };
const HEAD = { R1: 'IMCA - 8 (AI-ML) - A', R2: 'IMCA - 8 (AI-ML) - B', R3: 'IMCA - 8 (CS)', R4: 'IMSC - 8 (AI/ML)', R5: 'IMSC - 8 (R)', O1: 'IMCA + IMSC - 8 (AI/ML) OJT', O2: 'IMCA - 8 (CS) OJT', O3: 'IMSC - 8 (R) OJT' };
const DAY = { Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday' };
const dayName = (d) => DAY[DOW[pd(d).getDay()]];
const dmy = (d) => { const x = pd(d); return String(x.getDate()).padStart(2, '0') + '-' + MON[x.getMonth()] + '-' + x.getFullYear(); };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const FONT = "font-family:'Times New Roman';font-size:12pt;text-align:center;vertical-align:middle;";
const TEXT = "mso-number-format:'\\@';"; const LINE = 'border:.5pt solid #000;';
const td = (text, { span = 1, bold = false, style = '', h } = {}) => `<td${span > 1 ? ` colspan="${span}"` : ''}${h ? ` height="${h}"` : ''} style="${FONT}${typeof text === 'number' ? '' : TEXT}${LINE}${bold ? 'font-weight:bold;' : ''}${style}">${esc(text)}</td>`;
const tr = (cells, h = 32) => `<tr height="${h}" style="height:${h * 0.75}pt">${cells}</tr>`;

/** One printed page. cols: [{ head, list }] where list holds the classes of that column; cell(x) is the text of one class. */
function page({ date, day, group, cols, cell }) {
  const n = cols.length + 2, wide = (t) => tr(td(t, { span: n, bold: true }));
  const body = ROWS.map((time, i) => {
    const p = i - FIRST, at = cols.map(({ list }) => (p < 0 ? [] : list.filter((x) => x[2] <= p && p < x[2] + x[3]).map(cell)));
    const cells = cols.map(({ list }, k) => (p >= 0 && breakOf(list) === p
      ? td('Break', { bold: true, style: 'background:#FF3300;color:#FFFFFF;' }) : td(at[k].join(' / '), { style: 'white-space:normal;' }))); // two classes at once are both shown
    return tr(td(i + 1, { bold: true }) + td(time, { bold: true }) + cells.join(''), 32 + 22 * Math.max(0, ...at.map((a) => a.length - 1)));
  }).join('');
  return `<table border="0" cellspacing="0" cellpadding="0" style="border-collapse:collapse"><col width="120"><col width="130">${cols.map(() => '<col width="235">').join('')}`
    + wide('TIME TABLE JANUARY- To MAY -2027') + wide('DATE: ' + date) + wide('DAY :- ' + day) + wide('Integrated MCA + MSC (LJKU)') + wide(group)
    + tr(td('Lect No.', { bold: true }) + td('Time', { bold: true }) + cols.map((c) => td(c.head, { bold: true, style: 'white-space:normal;' })).join(''), 64)
    + body + tr(`<td colspan="${n}"></td>`) + tr(td('Display Date and Time:', { span: n, bold: true, style: 'text-align:left;text-decoration:underline;font-size:10pt;' })) + '</table>';
}
const save = (name, html) => download(name, new Blob([`<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><style>@page{mso-page-orientation:landscape;margin:.4in .3in .4in .3in}</style><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Timetable</x:Name><x:WorksheetOptions><x:FitToPage/><x:Print><x:FitHeight>0</x:FitHeight><x:ValidPrinterInfo/><x:PaperSizeIndex>9</x:PaperSizeIndex></x:Print></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head><body>${html}</body></html>`], { type: 'application/vnd.ms-excel' }));

const dayPage = ({ C, byDate, fOf }, date, mode) => page({ date: dmy(date), day: dayName(date), group: mode === 'OJT' ? 'SEM - 8 (OJT)' : 'SEM - 8 (Regular + AI/ML)',
  cols: ORDER[mode].map((b) => ({ head: HEAD[b], list: (byDate[date] || []).filter((x) => C[x[0]].b === b) })), cell: (x) => `${code(C[x[0]])} [${fOf(x)}] [${x[4]}]` });
const weekPage = (ds, group, pick, cell) => page({ date: `${dmy(ds[0])} To ${dmy(ds[ds.length - 1])}`, day: `${dayName(ds[0])} To ${dayName(ds[ds.length - 1])}`, group,
  cols: ds.map((d) => ({ head: `${dayName(d)} ${dmy(d)}`, list: pick(d) })), cell });

export const dayExcel = (D, date, mode) => save(`Timetable-${date}.xls`, dayPage(D, date, mode));
export const batchExcel = (D, b, week) => save(`Timetable-${b}-${week}.xls`, weekPage(weekDates(week, b[0] === 'R' ? 'Regular' : 'OJT'), HEAD[b],
  (d) => (D.byDate[d] || []).filter((x) => D.C[x[0]].b === b), (x) => `${code(D.C[x[0]])} [${D.fOf(x)}] [${x[4]}]`));
export const facultyExcel = (D, f, week) => save(`Personal-${f}-${week}.xls`, weekPage(weekDates(week, null), `Faculty - ${f}`,
  (d) => (D.byDate[d] || []).filter((x) => D.fOf(x) === f), (x) => `${code(D.C[x[0]])} [${BS[D.C[x[0]].b]}] [${x[4]}]`));
/** Every date that has classes, one page under the other. */
export const fullExcel = (D) => save('Timetable-full.xls', Object.keys(D.byDate).sort().flatMap((d) => ['Regular', 'OJT'].filter((m) => D.byDate[d].some((x) => D.C[x[0]].mode === m)).map((m) => dayPage(D, d, m))).join('<br><br>'));
