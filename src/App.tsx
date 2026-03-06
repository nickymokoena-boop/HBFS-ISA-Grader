import { useState, useMemo } from 'react';

const PASS_MARK = 20;
const TOTAL = 25;

const ANSWER_KEY = [
  'Cold Space (Gravity/Coldroom)',
  '35%',
  '55%',
  '43%',
  '73%',
  '40%',
  '17%',
  '40%',
  '36.66%',
  '74.40%',
  'End August 2026',
  '13 April 2027',
  '18 July 2028',
  'Mainstream Beer to Premium Beer',
  'False',
  'True',
  'No',
  'False',
  '51',
  '214',
  '09/02',
  'Monthly',
  'Both',
  'Action all of the above',
  'RA Has Not Delivered POS',
];

const Q_LABELS = [
  'Q1: Category to merchandise first',
  'Q2: PICOS Beer % (cold room/gravity)',
  'Q3: PICOS Non-Beer % (cold room/gravity)',
  'Q4: PICOS Overall % (cold room/gravity)',
  'Q5: PICOS Brandy % (primary shelf)',
  'Q6: PICOS Cream Liqueur % (primary shelf)',
  'Q7: PICOS Whiskey % (primary shelf)',
  'Q8: PICOS Box Wine % (primary shelf)',
  'Q9: Forward Share % (Beer)',
  'Q10: Forward Share % (Brandy)',
  'Q11: Expiry – Heineken pack',
  'Q12: Expiry – Savanna 500ml',
  'Q13: Expiry – Klipdrift Brandy',
  'Q14: Correct Beer flow (gravity)',
  'Q15: Shelf/product cleaning',
  'Q16: Check & report short-dated stock',
  'Q17: Campaign photo-only allowed?',
  'Q18: Visible pricing – must or suggestion?',
  'Q19: Weekly rate of sale',
  'Q20: Monthly rate of sale',
  'Q21: PI label last updated',
  'Q22: PI label update frequency',
  'Q23: Coldroom share measurement',
  'Q24: Expired/short-dated escalation',
  'Q25: Campaign task – POS not delivered',
];

// ─── KNOWN COLUMN POSITIONS (0-indexed) ─────────────────────────
// Col 0: Timestamp  Col 1: Score (ignored)  Col 2: Name  Col 3: EE
// Col 4: Region     Col 5: Field Manager     Col 6: Date
// Col 7–31: Q1–Q25
const COL = {
  TIMESTAMP: 0,
  NAME: 2,
  EE: 3,
  REGION: 4,
  FM: 5,
  DATE: 6,
  Q_START: 7,
};

function normalise(str) {
  return String(str ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.,]/g, '');
}

// ─── ROBUST PARSER ───────────────────────────────────────────────
// Handles: embedded newlines in headers, \r\n line endings,
// "Score" column presence, phantom rows from cell-wrapping
function parseSubmissions(text) {
  if (!text.trim()) return [];

  // Normalise line endings
  const raw = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = raw.split('\n');

  const dataRows = [];

  for (const line of lines) {
    const cols = line.split('\t');

    // A valid data row MUST have at least 30 columns (32 expected)
    // AND col[0] must look like a timestamp (contains / or digits)
    if (cols.length < 28) continue;

    const maybeTimestamp = cols[COL.TIMESTAMP].trim();
    // Skip header row and phantom rows: header has "Timestamp", phantom rows
    // are partial (already filtered by col count), score rows have "Score"
    if (
      maybeTimestamp.toLowerCase() === 'timestamp' ||
      maybeTimestamp === '' ||
      maybeTimestamp.toLowerCase().startsWith('q') // phantom Q25 continuation
    )
      continue;

    // Must look like a date/timestamp
    if (!/\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/.test(maybeTimestamp)) continue;

    dataRows.push(cols);
  }

  return dataRows.map((cols) => {
    const name = (cols[COL.NAME] || '').trim();
    const ee = (cols[COL.EE] || '').trim();
    const region = (cols[COL.REGION] || '').trim();
    const fm = (cols[COL.FM] || '').trim();
    const date = (cols[COL.DATE] || '').trim();
    const ts = (cols[COL.TIMESTAMP] || '').trim();

    // Extract exactly 25 answers by position
    const answers = [];
    for (let i = 0; i < 25; i++) {
      answers.push((cols[COL.Q_START + i] || '').trim());
    }

    // Grade
    const grades = ANSWER_KEY.map(
      (correct, i) => normalise(answers[i]) === normalise(correct)
    );
    const score = grades.filter(Boolean).length;

    return {
      name: name || 'Unknown',
      ee,
      region,
      fm,
      date,
      ts,
      answers,
      grades,
      score,
      pass: score >= PASS_MARK,
    };
  });
}

// ─── EXPORT TO CSV ───────────────────────────────────────────────
function downloadCSV(rows) {
  const header = [
    'Name',
    'EE Number',
    'Region',
    'Field Manager',
    'Date',
    'Score',
    'Result',
    ...Q_LABELS.map((q, i) => `Q${i + 1} Correct (${ANSWER_KEY[i]})`),
  ];

  const csvRows = rows.map((r) => [
    r.name,
    r.ee,
    r.region,
    r.fm,
    r.date,
    `${r.score}/${TOTAL}`,
    r.pass ? 'PASS' : 'FAIL',
    ...r.grades.map((g) => (g ? 'CORRECT' : 'WRONG')),
  ]);

  const escape = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [header, ...csvRows]
    .map((row) => row.map(escape).join(','))
    .join('\r\n');

  // Use data URI (works in sandboxed environments where Blob URLs are blocked)
  const bom = '\uFEFF';
  const encoded = encodeURIComponent(bom + csv);
  const link = document.createElement('a');
  link.setAttribute('href', 'data:text/csv;charset=utf-8,' + encoded);
  link.setAttribute(
    'download',
    `HBFS_Assessment_Results_${new Date().toISOString().slice(0, 10)}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ─── COLOURS / THEME ─────────────────────────────────────────────
const G = '#00833e';
const DARK = '#0d1117',
  CARD = '#161b22',
  BORDER = '#21262d';
const TEXT = '#e6edf3',
  MUTED = '#7d8590';
const PASS_C = '#3fb950',
  FAIL_C = '#f85149',
  WARN_C = '#d29922';

const pill = (pass) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  padding: '4px 12px',
  borderRadius: 20,
  fontSize: 12,
  fontWeight: 700,
  background: pass ? 'rgba(63,185,80,0.12)' : 'rgba(248,81,73,0.12)',
  color: pass ? PASS_C : FAIL_C,
  border: `1px solid ${pass ? 'rgba(63,185,80,0.3)' : 'rgba(248,81,73,0.3)'}`,
});

const SAMPLE = `Timestamp\tScore\tName & Surname\tEE Number\tRegion\tField Manager\tQuestionnaire Date? \t1.) Which category?\t2.) PICOS Beer %?\t3.) PICOS Non-Beer %?\t4.) PICOS Overall %?\t5.) PICOS Brandy %?\t6.) PICOS Cream Liqueur %?\t7.) PICOS Whiskey %?\t8.) PICOS Box Wine %?\t9.) Forward Share Beer?\t10.) Forward Share Brandy?\t11.) Expiry Heineken?\t12.) Expiry Savanna?\t13.) Expiry Klipdrift?\t14.) Beer flow gravity?\t15.) Clean shelves?\t16.) Check short dated?\t17.) Campaign photo only?\t18.) Visible pricing?\t19.) Weekly ROS?\t20.) Monthly ROS?\t21.) PI label updated?\t22.) PI label frequency?\t23.) Coldroom measurement?\t24.) Expired escalation?\t25.) Campaign POS not delivered?
3/6/2026 10:33:40\t13 / 25\tAlyssa Oelofse\t1234\tEastern Cape\tCharlene Prisco\t3/6/2026\tCold Space (Gravity/Coldroom)\t35%\t55%\t45%\t73%\t38%\t15%\t40%\t36.66%\t72.50%\tEnd August 2027\t13 October 2026\t18 July 2028\tMainstream Beer to Premium Beer\tTRUE\tFALSE\tYes\tFALSE\t51\t214\t09/02\tYearly\tFull and Halve Shelves counts\tAction all of the above\tManager Refused
3/6/2026 10:34:55\t11 / 25\tAlyssa\t1235\tWestern Cape\tJody Jacobs\t3/6/2026\tCold Space (Gravity/Coldroom)\t35%\t50%\t43%\t73%\t38%\t17%\t30%\t33.33%\t74.40%\tEnd August 2026\t13 October 2027\t18 July 2026\tPremium Beer to Mainstream Beer\tTRUE\tFALSE\tYes\tFALSE\t51\t214\t09/04\tNever\tFootprints Counts\tInform the Field Manager\tRA Has Not Delivered POS
3/6/2026 10:36:03\t16 / 25\tAlyssa O\t1245\tCentral\tCarel Du Plessis\t3/6/2026\tPrimary Shelves\t35%\t50%\t43%\t73%\t40%\t17%\t30%\t37.50%\t72.50%\tEnd August 2026\t13 April 2027\t18 July 2028\tMost Expensive Beer to Least Expensive Beer\tFALSE\tTRUE\tNo\tFALSE\t214\t51\t09/02\tMonthly\tBoth\tAction all of the above\tStore Closed
3/6/2026 10:37:17\t25 / 25\tAly\t1357\tEastern Cape\tEugene Gunn\t3/6/2026\tCold Space (Gravity/Coldroom)\t35%\t55%\t43%\t73%\t40%\t17%\t40%\t36.66%\t74.40%\tEnd August 2026\t13 April 2027\t18 July 2028\tMainstream Beer to Premium Beer\tFALSE\tTRUE\tNo\tFALSE\t51\t214\t09/02\tMonthly\tBoth\tAction all of the above\tRA Has Not Delivered POS
3/6/2026 10:38:21\t15 / 25\tAlyO\t2468\tGauteng Central\tTest\t3/6/2026\tPrimary Shelves\t35%\t50%\t43%\t73%\t40%\t15%\t40%\t33.33%\t74.40%\tEnd August 2026\t13 October 2026\t18 July 2026\tMainstream Beer to Premium Beer\tFALSE\tFALSE\tNo\tTRUE\t51\t214\t09/02\tMonthly\tFull and Halve Shelves counts\tCapture on SMART\tRA Has Not Delivered POS`;

export default function App() {
  const [rawText, setRawText] = useState('');
  const [results, setResults] = useState(null);
  const [selectedIdx, setSelectedIdx] = useState(null);
  const [filterRegion, setFilterRegion] = useState('All');
  const [filterFM, setFilterFM] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('results');
  const [hoveredRow, setHoveredRow] = useState(null);
  const [parseInfo, setParseInfo] = useState(null);

  function handleGrade() {
    const rows = parseSubmissions(rawText);
    if (!rows.length) {
      alert(
        'No valid submissions found.\n\nMake sure you:\n1. Open the Google Sheet linked to the form\n2. Press Ctrl+A to select ALL cells\n3. Press Ctrl+C to copy\n4. Paste here with Ctrl+V'
      );
      return;
    }
    const rawLines = rawText.split('\n').length;
    setParseInfo({ rawLines, found: rows.length });
    setResults(rows);
    setSelectedIdx(null);
    setTab('results');
  }

  const filtered = useMemo(() => {
    if (!results) return [];
    return results.filter((r) => {
      if (filterRegion !== 'All' && r.region !== filterRegion) return false;
      if (filterFM !== 'All' && r.fm !== filterFM) return false;
      if (filterStatus === 'Pass' && !r.pass) return false;
      if (filterStatus === 'Fail' && r.pass) return false;
      if (
        search &&
        !r.name.toLowerCase().includes(search.toLowerCase()) &&
        !r.ee.toLowerCase().includes(search.toLowerCase())
      )
        return false;
      return true;
    });
  }, [results, filterRegion, filterFM, filterStatus, search]);

  const regions = results
    ? ['All', ...new Set(results.map((r) => r.region).filter(Boolean))]
    : ['All'];
  const fms = results
    ? ['All', ...new Set(results.map((r) => r.fm).filter(Boolean))]
    : ['All'];
  const passCount = results ? results.filter((r) => r.pass).length : 0;
  const failCount = results ? results.filter((r) => !r.pass).length : 0;
  const avgScore = results
    ? (results.reduce((a, b) => a + b.score, 0) / results.length).toFixed(1)
    : 0;
  const passRate = results ? Math.round((passCount / results.length) * 100) : 0;

  const questionFailCounts = useMemo(() => {
    if (!results) return [];
    return ANSWER_KEY.map((_, qi) => ({
      label: Q_LABELS[qi],
      correct: ANSWER_KEY[qi],
      failures: results.filter((r) => r.grades[qi] === false).length,
      pct: results.length
        ? Math.round(
            (results.filter((r) => r.grades[qi] === false).length /
              results.length) *
              100
          )
        : 0,
    })).sort((a, b) => b.failures - a.failures);
  }, [results]);

  const sel = selectedIdx !== null ? results?.[selectedIdx] : null;

  // ── STYLES ───────────────────────────────────────────────────
  const S = {
    app: {
      fontFamily: "'DM Sans','Segoe UI',sans-serif",
      background: DARK,
      minHeight: '100vh',
      color: TEXT,
    },
    header: {
      background: `linear-gradient(135deg,#003d1c,#00622e,${G})`,
      padding: '24px 36px',
      borderBottom: '1px solid #004d22',
      display: 'flex',
      alignItems: 'center',
      gap: 16,
    },
    logo: {
      width: 44,
      height: 44,
      borderRadius: '50%',
      background: '#fff',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 18,
      fontWeight: 900,
      color: G,
      flexShrink: 0,
    },
    main: { padding: '28px 36px', maxWidth: 1300, margin: '0 auto' },
    statsRow: {
      display: 'grid',
      gridTemplateColumns: 'repeat(4,1fr)',
      gap: 14,
      marginBottom: 24,
    },
    statCard: {
      background: CARD,
      borderRadius: 10,
      padding: '18px 22px',
      border: `1px solid ${BORDER}`,
    },
    tabs: {
      display: 'flex',
      gap: 0,
      marginBottom: 22,
      borderBottom: `1px solid ${BORDER}`,
    },
    tab: (a) => ({
      padding: '9px 18px',
      fontSize: 14,
      fontWeight: a ? 600 : 400,
      color: a ? TEXT : MUTED,
      borderBottom: a ? `2px solid ${G}` : '2px solid transparent',
      cursor: 'pointer',
      background: 'none',
      border: 'none',
      outline: 'none',
    }),
    table: { width: '100%', borderCollapse: 'collapse', fontSize: 13 },
    th: {
      background: '#1c2128',
      padding: '9px 13px',
      textAlign: 'left',
      fontWeight: 600,
      fontSize: 11,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      color: MUTED,
      borderBottom: `1px solid ${BORDER}`,
    },
    td: {
      padding: '10px 13px',
      borderBottom: `1px solid ${BORDER}`,
      verticalAlign: 'middle',
    },
    wrap: {
      borderRadius: 10,
      overflow: 'hidden',
      border: `1px solid ${BORDER}`,
    },
    btn: {
      background: G,
      color: '#fff',
      border: 'none',
      borderRadius: 8,
      padding: '10px 22px',
      fontSize: 14,
      fontWeight: 600,
      cursor: 'pointer',
    },
    btnGhost: {
      background: 'transparent',
      border: `1px solid ${BORDER}`,
      color: TEXT,
      borderRadius: 8,
      padding: '8px 16px',
      fontSize: 13,
      fontWeight: 500,
      cursor: 'pointer',
    },
    select: {
      background: CARD,
      border: `1px solid ${BORDER}`,
      color: TEXT,
      borderRadius: 8,
      padding: '8px 12px',
      fontSize: 13,
      outline: 'none',
    },
    input: {
      background: CARD,
      border: `1px solid ${BORDER}`,
      color: TEXT,
      borderRadius: 8,
      padding: '8px 12px',
      fontSize: 13,
      outline: 'none',
      width: 190,
    },
    textarea: {
      width: '100%',
      minHeight: 130,
      background: '#0d1117',
      border: `1px solid ${BORDER}`,
      borderRadius: 8,
      color: TEXT,
      padding: '12px 14px',
      fontSize: 13,
      fontFamily: 'monospace',
      resize: 'vertical',
      outline: 'none',
      boxSizing: 'border-box',
    },
    detCard: {
      background: CARD,
      border: `1px solid ${BORDER}`,
      borderRadius: 10,
      padding: '22px',
      marginTop: 18,
    },
    qGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fill,minmax(230px,1fr))',
      gap: 8,
    },
    qItem: (c) => ({
      padding: '10px 12px',
      borderRadius: 8,
      background: c ? 'rgba(63,185,80,0.07)' : 'rgba(248,81,73,0.07)',
      border: `1px solid ${c ? 'rgba(63,185,80,0.2)' : 'rgba(248,81,73,0.2)'}`,
      fontSize: 12,
    }),
    notice: {
      background: 'rgba(210,153,34,0.1)',
      border: `1px solid rgba(210,153,34,0.3)`,
      borderRadius: 8,
      padding: '10px 14px',
      fontSize: 13,
      color: WARN_C,
      marginBottom: 18,
    },
  };

  return (
    <div style={S.app}>
      {/* HEADER */}
      <div style={S.header}>
        <div style={S.logo}>HB</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>
            HBFS Instore Associate — Competency Assessment Grader
          </div>
          <div
            style={{
              fontSize: 12,
              color: 'rgba(255,255,255,0.6)',
              marginTop: 2,
            }}
          >
            CPM · March 2026 · Pass mark: {PASS_MARK}/{TOTAL} (
            {Math.round((PASS_MARK / TOTAL) * 100)}%)
          </div>
        </div>
        {results && (
          <div
            style={{
              background: 'rgba(63,185,80,0.18)',
              border: '1px solid rgba(63,185,80,0.4)',
              borderRadius: 8,
              padding: '6px 14px',
              fontSize: 13,
              fontWeight: 600,
              color: PASS_C,
            }}
          >
            {passCount} Passed · {failCount} Failed
          </div>
        )}
      </div>

      <div style={S.main}>
        {/* IMPORT PANEL */}
        {!results && (
          <div>
            <div
              style={{
                marginBottom: 10,
                fontSize: 14,
                color: MUTED,
                lineHeight: 1.7,
              }}
            >
              <strong style={{ color: TEXT }}>How to import:</strong>
              <br />
              1. Open the Google Sheet linked to your form (Form → Responses →
              Sheets icon)
              <br />
              2. Click any cell, press{' '}
              <kbd
                style={{
                  background: CARD,
                  border: `1px solid ${BORDER}`,
                  padding: '1px 6px',
                  borderRadius: 4,
                }}
              >
                Ctrl+A
              </kbd>{' '}
              then{' '}
              <kbd
                style={{
                  background: CARD,
                  border: `1px solid ${BORDER}`,
                  padding: '1px 6px',
                  borderRadius: 4,
                }}
              >
                Ctrl+C
              </kbd>
              <br />
              3. Click in the box below and press{' '}
              <kbd
                style={{
                  background: CARD,
                  border: `1px solid ${BORDER}`,
                  padding: '1px 6px',
                  borderRadius: 4,
                }}
              >
                Ctrl+V
              </kbd>
            </div>
            <textarea
              style={S.textarea}
              placeholder="Paste Google Sheets data here…"
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
            />
            <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
              <button style={S.btn} onClick={handleGrade}>
                ▶ Grade Submissions
              </button>
              <button
                style={{ ...S.btnGhost }}
                onClick={() => setRawText(SAMPLE)}
              >
                Load Sample Data
              </button>
            </div>
          </div>
        )}

        {results && (
          <>
            {/* Parse info notice */}
            {parseInfo && parseInfo.rawLines > parseInfo.found + 5 && (
              <div style={S.notice}>
                ℹ️ Detected {parseInfo.rawLines} raw lines — filtered down to{' '}
                <strong>{parseInfo.found} valid submissions</strong>. Phantom
                header lines from Google Sheets formatting were automatically
                removed.
              </div>
            )}

            {/* STATS */}
            <div style={S.statsRow}>
              {[
                ['Total Submissions', results.length, TEXT],
                [
                  `Passed (≥${PASS_MARK}/25)`,
                  `${passCount} (${passRate}%)`,
                  PASS_C,
                ],
                ['Failed', failCount, FAIL_C],
                ['Average Score', `${avgScore}/${TOTAL}`, WARN_C],
              ].map(([label, val, col]) => (
                <div key={label} style={S.statCard}>
                  <div
                    style={{
                      fontSize: 11,
                      color: MUTED,
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      marginBottom: 6,
                    }}
                  >
                    {label}
                  </div>
                  <div style={{ fontSize: 28, fontWeight: 800, color: col }}>
                    {val}
                  </div>
                </div>
              ))}
            </div>

            {/* TABS */}
            <div style={S.tabs}>
              {[
                ['results', '📋 Results'],
                ['analysis', '📊 Question Analysis'],
                ['key', '✅ Answer Key'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  style={S.tab(tab === id)}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
              <div
                style={{
                  marginLeft: 'auto',
                  display: 'flex',
                  gap: 8,
                  alignItems: 'center',
                  paddingBottom: 8,
                }}
              >
                <button
                  style={S.btnGhost}
                  onClick={() => downloadCSV(filtered)}
                >
                  ⬇ Export CSV ({filtered.length})
                </button>
                <button
                  style={S.btnGhost}
                  onClick={() => {
                    setResults(null);
                    setRawText('');
                    setParseInfo(null);
                  }}
                >
                  ↩ New Import
                </button>
              </div>
            </div>

            {/* ── RESULTS TAB ── */}
            {tab === 'results' && (
              <>
                <div
                  style={{
                    display: 'flex',
                    gap: 10,
                    marginBottom: 16,
                    alignItems: 'center',
                    flexWrap: 'wrap',
                  }}
                >
                  <input
                    style={S.input}
                    placeholder="Search name or EE#…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <select
                    style={S.select}
                    value={filterRegion}
                    onChange={(e) => setFilterRegion(e.target.value)}
                  >
                    {regions.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                  <select
                    style={S.select}
                    value={filterFM}
                    onChange={(e) => setFilterFM(e.target.value)}
                  >
                    {fms.map((f) => (
                      <option key={f}>{f}</option>
                    ))}
                  </select>
                  <select
                    style={S.select}
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                  >
                    <option>All</option>
                    <option>Pass</option>
                    <option>Fail</option>
                  </select>
                  <span
                    style={{ marginLeft: 'auto', fontSize: 13, color: MUTED }}
                  >
                    {filtered.length} records
                  </span>
                </div>

                <div style={S.wrap}>
                  <table style={S.table}>
                    <thead>
                      <tr>
                        {[
                          'Name & Surname',
                          'EE Number',
                          'Region',
                          'Field Manager',
                          'Score',
                          'Status',
                          '',
                        ].map((h) => (
                          <th key={h} style={S.th}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.length === 0 && (
                        <tr>
                          <td
                            colSpan={7}
                            style={{
                              ...S.td,
                              textAlign: 'center',
                              color: MUTED,
                              padding: 40,
                            }}
                          >
                            No matching records
                          </td>
                        </tr>
                      )}
                      {filtered.map((r, i) => {
                        const origIdx = results.indexOf(r);
                        const pct = Math.round((r.score / TOTAL) * 100);
                        return (
                          <tr
                            key={i}
                            style={{
                              background:
                                hoveredRow === i
                                  ? 'rgba(255,255,255,0.025)'
                                  : 'transparent',
                              cursor: 'pointer',
                            }}
                            onMouseEnter={() => setHoveredRow(i)}
                            onMouseLeave={() => setHoveredRow(null)}
                            onClick={() =>
                              setSelectedIdx(
                                selectedIdx === origIdx ? null : origIdx
                              )
                            }
                          >
                            <td style={{ ...S.td, fontWeight: 600 }}>
                              {r.name}
                            </td>
                            <td style={{ ...S.td, color: MUTED }}>{r.ee}</td>
                            <td style={S.td}>{r.region}</td>
                            <td style={S.td}>{r.fm}</td>
                            <td style={S.td}>
                              <span style={{ fontWeight: 700 }}>
                                {r.score}/{TOTAL}
                              </span>
                              <span
                                style={{
                                  display: 'inline-block',
                                  height: 5,
                                  borderRadius: 3,
                                  background: BORDER,
                                  width: 70,
                                  marginLeft: 8,
                                  verticalAlign: 'middle',
                                  position: 'relative',
                                  overflow: 'hidden',
                                }}
                              >
                                <span
                                  style={{
                                    position: 'absolute',
                                    left: 0,
                                    top: 0,
                                    bottom: 0,
                                    width: `${pct}%`,
                                    background:
                                      pct >= 80
                                        ? PASS_C
                                        : pct >= 60
                                        ? WARN_C
                                        : FAIL_C,
                                    borderRadius: 3,
                                  }}
                                />
                              </span>
                            </td>
                            <td style={S.td}>
                              <span style={pill(r.pass)}>
                                {r.pass ? '✓ PASS' : '✗ FAIL'}
                              </span>
                            </td>
                            <td style={{ ...S.td, color: MUTED, fontSize: 12 }}>
                              {selectedIdx === origIdx ? '▲ Hide' : '▼ Detail'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Detail panel */}
                {sel && (
                  <div style={S.detCard}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        marginBottom: 18,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 17, fontWeight: 700 }}>
                          {sel.name}
                        </div>
                        <div
                          style={{ fontSize: 12, color: MUTED, marginTop: 3 }}
                        >
                          EE: {sel.ee} · Region: {sel.region} · FM: {sel.fm} ·
                          Date: {sel.date}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span
                          style={{
                            fontSize: 26,
                            fontWeight: 800,
                            color: sel.pass ? PASS_C : FAIL_C,
                          }}
                        >
                          {sel.score}/{TOTAL}
                        </span>
                        <div style={{ fontSize: 11, color: MUTED }}>
                          {Math.round((sel.score / TOTAL) * 100)}%
                        </div>
                      </div>
                    </div>
                    <div style={S.qGrid}>
                      {sel.grades.map((correct, qi) => (
                        <div key={qi} style={S.qItem(correct)}>
                          <div
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              color: MUTED,
                              marginBottom: 2,
                            }}
                          >
                            {Q_LABELS[qi].split(':')[0]}
                          </div>
                          <div style={{ color: TEXT }}>
                            {sel.answers[qi] || (
                              <em style={{ color: MUTED }}>No answer</em>
                            )}
                          </div>
                          {!correct && (
                            <div
                              style={{
                                fontSize: 11,
                                color: WARN_C,
                                marginTop: 2,
                              }}
                            >
                              ✓ {ANSWER_KEY[qi]}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {/* ── ANALYSIS TAB ── */}
            {tab === 'analysis' && (
              <div style={S.wrap}>
                <table style={S.table}>
                  <thead>
                    <tr>
                      {[
                        'Question',
                        'Correct Answer',
                        '# Failed',
                        'Failure Rate',
                        'Flag',
                      ].map((h) => (
                        <th key={h} style={S.th}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {questionFailCounts.map((q, i) => (
                      <tr
                        key={i}
                        style={{
                          background:
                            q.pct > 50
                              ? 'rgba(248,81,73,0.04)'
                              : q.pct > 25
                              ? 'rgba(210,153,34,0.04)'
                              : 'transparent',
                        }}
                      >
                        <td style={{ ...S.td, maxWidth: 260, fontSize: 12 }}>
                          {q.label}
                        </td>
                        <td style={{ ...S.td, color: PASS_C, fontWeight: 600 }}>
                          {q.correct}
                        </td>
                        <td style={S.td}>{q.failures}</td>
                        <td style={S.td}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 8,
                            }}
                          >
                            <div
                              style={{
                                height: 7,
                                borderRadius: 4,
                                background: BORDER,
                                width: 90,
                                position: 'relative',
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  position: 'absolute',
                                  left: 0,
                                  top: 0,
                                  bottom: 0,
                                  width: `${q.pct}%`,
                                  background:
                                    q.pct > 50
                                      ? FAIL_C
                                      : q.pct > 25
                                      ? WARN_C
                                      : PASS_C,
                                  borderRadius: 4,
                                }}
                              />
                            </div>
                            <span
                              style={{
                                color:
                                  q.pct > 50
                                    ? FAIL_C
                                    : q.pct > 25
                                    ? WARN_C
                                    : PASS_C,
                                fontWeight: 600,
                              }}
                            >
                              {q.pct}%
                            </span>
                          </div>
                        </td>
                        <td style={{ ...S.td, fontSize: 11, color: MUTED }}>
                          {q.pct > 50
                            ? '⚠ High'
                            : q.pct > 25
                            ? '⚡ Review'
                            : '✓ Good'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* ── ANSWER KEY TAB ── */}
            {tab === 'key' && (
              <div style={S.qGrid}>
                {ANSWER_KEY.map((ans, i) => (
                  <div
                    key={i}
                    style={{ ...S.qItem(true), padding: '12px 14px' }}
                  >
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        color: MUTED,
                        marginBottom: 3,
                      }}
                    >
                      {Q_LABELS[i].split(':')[0]}
                    </div>
                    <div
                      style={{ fontSize: 11, color: MUTED, marginBottom: 4 }}
                    >
                      {Q_LABELS[i].split(': ')[1]}
                    </div>
                    <div style={{ color: PASS_C, fontWeight: 700 }}>{ans}</div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
