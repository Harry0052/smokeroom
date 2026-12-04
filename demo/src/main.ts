import './style.css';
import { Chart } from 'chart.js/auto';
import { cssVar, fetchJson, fmtInt, fmtNum, fmtPct, h, mountShell, seriesColors } from './ui';

type Metrics = {
  n_rows: number;
  n_eligible: number;
  usable_fraction: number;
  mae: number;
  mae_ci: [number, number];
  bias: number;
  baseline_level: number;
  baseline_mae: number;
  mae_gain: number;
  mae_gain_ci: [number, number];
  effect_size: number;
};
type Run = {
  aer: number;
  cal_fraction: number;
  cal_hours: number;
  fit_status: string;
  parameters: { penetration: number; air_exchange_per_h: number; deposition_per_h: number };
  conclusion: 'weak' | 'supported';
  weak_reasons: string[];
  predicted: (number | null)[];
  eligible: boolean[];
  metrics: Metrics | null;
};
type Room = { room: string; indoor: (number | null)[]; runs: Run[] };
type Episode = { id: string; label: string; start: string; hours: number; outdoor: number[]; rooms: Room[] };
type Payload = {
  source: string;
  duplicates_dropped: number;
  air_exchange_per_h: number[];
  cal_fractions: number[];
  episodes: Episode[];
};

const app = mountShell({
  title: 'SmokeRoom',
  pitch:
    'Fit a one-zone filtration model on part of a real indoor/outdoor PM2.5 record, then compare it with the held-out hours. Retrospective evaluation only.',
  repo: 'Harry0052/smokeroom',
  datasets: [
    {
      name: 'Tellus indoor/outdoor commercial campus PM2.5',
      license: 'MIT',
      url: 'https://console.cloud.google.com/storage/browser/tellus-public-datasets/indoor-outdoor-commercial-campus',
    },
  ],
  notice:
    'Research software, not advice. Modelled concentrations are simulated, are not a room-safety rating, and do not say whether to stay or leave.',
});

const state = { episode: 0, room: '', aer: 1, cal: 0.5 };
let data: Payload;
const charts: Chart[] = [];

const fmtTime = (episode: Episode, index: number): string => {
  const date = new Date(Date.parse(episode.start) + index * 3_600_000);
  return date.toISOString().slice(0, 13).replace('T', ' ') + ':00';
};

const select = (label: string, id: string, onchange: () => void): HTMLSelectElement =>
  h('select', { id, onchange }) as HTMLSelectElement;

function radio(name: string, label: string, values: number[], current: number, fmt: (v: number) => string, set: (v: number) => void): HTMLElement {
  return h(
    'div',
    { class: 'field' },
    label,
    h(
      'div',
      { class: 'seg', role: 'radiogroup', 'aria-label': label },
      ...values.map((value) =>
        h(
          'label',
          {},
          h('input', {
            type: 'radio',
            name,
            value: String(value),
            checked: value === current,
            onchange: () => set(value),
          }),
          fmt(value),
        ),
      ),
    ),
  );
}

function currentRun(): { episode: Episode; room: Room; run: Run } | null {
  const episode = data.episodes[state.episode];
  const room = episode?.rooms.find((r) => r.room === state.room) ?? episode?.rooms[0];
  const run = room?.runs.find((r) => r.aer === state.aer && r.cal_fraction === state.cal);
  return episode && room && run ? { episode, room, run } : null;
}

const stat = (label: string, value: string, note: string, id?: string): HTMLElement =>
  h('div', { class: 'stat', id }, h('div', { class: 'label' }, label), h('div', { class: 'value' }, value), h('div', { class: 'note' }, note));

function heldOutPlugin(calHours: number) {
  return {
    id: 'heldOut',
    beforeDatasetsDraw(chart: Chart): void {
      const { ctx, chartArea, scales } = chart;
      const x = scales['x']?.getPixelForValue(calHours);
      if (x === undefined) return;
      ctx.save();
      ctx.fillStyle = cssVar('--surface-2');
      ctx.fillRect(x, chartArea.top, chartArea.right - x, chartArea.bottom - chartArea.top);
      ctx.fillStyle = cssVar('--text-2');
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillText('held-out', x + 6, chartArea.top + 14);
      ctx.fillText('calibration', Math.max(chartArea.left + 6, x - 70), chartArea.top + 14);
      ctx.restore();
    },
  };
}

function lineChart(
  parent: HTMLElement,
  episode: Episode,
  calHours: number,
  sets: { label: string; values: (number | null)[]; color: string; dash?: number[] }[],
  aria: string,
): void {
  const canvas = h('canvas', { role: 'img', 'aria-label': aria });
  parent.append(h('div', { class: 'chart' }, canvas));
  parent.append(
    h(
      'ul',
      { class: 'legend' },
      ...sets.map((set) =>
        h('li', {}, h('span', { class: 'swatch', style: `background:${set.color}` }), set.label),
      ),
    ),
  );
  charts.push(
    new Chart(canvas, {
      type: 'line',
      plugins: [heldOutPlugin(calHours)],
      data: {
        labels: Array.from({ length: episode.hours }, (_, i) => fmtTime(episode, i)),
        datasets: sets.map((set) => ({
          label: set.label,
          data: set.values,
          borderColor: set.color,
          backgroundColor: set.color,
          borderWidth: 2,
          borderDash: set.dash ?? [],
          pointRadius: 0,
          pointHoverRadius: 4,
          spanGaps: false,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { display: false } },
        scales: {
          x: {
            grid: { color: cssVar('--grid') },
            border: { color: cssVar('--axis') },
            ticks: { color: cssVar('--text-2'), maxTicksLimit: 7, maxRotation: 0 },
          },
          y: {
            beginAtZero: true,
            grid: { color: cssVar('--grid') },
            border: { color: cssVar('--axis') },
            title: { display: true, text: 'PM2.5 (µg/m³)', color: cssVar('--text-2') },
            ticks: { color: cssVar('--text-2') },
          },
        },
      },
    }),
  );
}

function csvLink(episode: Episode, room: Room, run: Run): HTMLElement {
  const lines = ['timestamp_utc,segment,indoor_pm25_ug_m3,outdoor_pm25_ug_m3,modelled_indoor_ug_m3,residual_ug_m3,eligible_for_metrics'];
  for (let i = 0; i < episode.hours; i += 1) {
    const obs = room.indoor[i] ?? null;
    const pred = run.predicted[i] ?? null;
    const resid = obs !== null && pred !== null ? (obs - pred).toFixed(2) : '';
    lines.push(
      [
        `${fmtTime(episode, i).replace(' ', 'T')}:00Z`,
        i < run.cal_hours ? 'calibration' : 'held-out',
        obs ?? '',
        episode.outdoor[i] ?? '',
        pred ?? '',
        resid,
        run.eligible[i] ? 'yes' : 'no',
      ].join(','),
    );
  }
  const href = URL.createObjectURL(new Blob([`${lines.join('\n')}\n`], { type: 'text/csv' }));
  return h('a', { href, download: `smokeroom-${episode.id}-room-${room.room}-aer${run.aer}-cal${run.cal_fraction}.csv`, id: 'csv' }, 'Download this comparison as CSV');
}

const results = h('div', { id: 'results' });

function render(): void {
  charts.splice(0).forEach((chart) => chart.destroy());
  const picked = currentRun();
  if (!picked) {
    results.replaceChildren(h('p', { class: 'callout' }, 'No result for this selection.'));
    return;
  }
  const { episode, room, run } = picked;
  const m = run.metrics;
  const p = run.parameters;
  const weak = run.conclusion === 'weak';
  const children: HTMLElement[] = [];

  children.push(
    h(
      'div',
      { class: 'stats' },
      stat('Held-out MAE', m ? `${fmtNum(m.mae)} µg/m³` : '—', m ? `95% block-bootstrap CI ${fmtNum(m.mae_ci[0])} to ${fmtNum(m.mae_ci[1])}` : 'no eligible rows', 'stat-mae'),
      stat('Held-out bias', m ? `${fmtNum(m.bias)} µg/m³` : '—', 'observed minus modelled', 'stat-bias'),
      stat('Usable fraction', m ? fmtPct(m.usable_fraction) : '—', m ? `${fmtInt(m.n_eligible)} of ${fmtInt(m.n_rows)} held-out hours` : '', 'stat-usable'),
      stat('Fitted on calibration', `P ${fmtNum(p.penetration)} · k_dep ${fmtNum(p.deposition_per_h)}/h`, `assumed air exchange ${fmtNum(p.air_exchange_per_h, 1)}/h · fit ${run.fit_status}`, 'stat-fit'),
    ),
  );
  children.push(
    h(
      'p',
      { id: 'conclusion' },
      h('span', { class: `pill ${weak ? 'warn' : 'good'}` }, weak ? '! weak comparison' : '✓ supported'),
      ' ',
      weak ? run.weak_reasons.join(' ') : 'Usable fraction, fit and residual checks all passed. This says only that the model comparison is not flagged weak.',
    ),
  );
  if (m) {
    const better = m.mae_gain_ci[0] > 0;
    children.push(
      h(
        'p',
        { id: 'baseline' },
        `Versus a constant at the calibration mean (${fmtNum(m.baseline_level)} µg/m³, MAE ${fmtNum(m.baseline_mae)}): the model's MAE is ${fmtNum(Math.abs(m.mae_gain))} µg/m³ ${m.mae_gain >= 0 ? 'lower' : 'higher'} (95% CI ${fmtNum(m.mae_gain_ci[0])} to ${fmtNum(m.mae_gain_ci[1])}, paired effect size d = ${fmtNum(m.effect_size)}). `,
        h('span', { class: `pill ${better ? 'good' : 'warn'}` }, better ? '✓ interval excludes 0' : '! interval includes 0 or favours baseline'),
      ),
    );
  }

  const [colorIn, colorOut, colorModel] = [seriesColors()[0] ?? '#257de0', seriesColors()[1] ?? '#f47230', seriesColors()[2] ?? '#00b894'];
  const outdoorCard = h('div', {});
  lineChart(outdoorCard, episode, run.cal_hours, [{ label: 'Outdoor reference (mean of sensors B, S, V)', values: episode.outdoor, color: colorOut }], `Outdoor PM2.5 over ${episode.label}`);
  const indoorCard = h('div', {});
  lineChart(
    indoorCard,
    episode,
    run.cal_hours,
    [
      { label: `Observed, room ${room.room}`, values: room.indoor, color: colorIn },
      { label: 'Modelled (simulated)', values: run.predicted, color: colorModel, dash: [6, 3] },
    ],
    `Observed and modelled indoor PM2.5 for room ${room.room}`,
  );
  children.push(h('h3', {}, 'Outdoor reference'), outdoorCard, h('h3', {}, `Room ${room.room}: observed vs modelled`), indoorCard);
  children.push(h('p', {}, csvLink(episode, room, run)));

  const rows = episode.rooms.map((r) => ({ r, run: r.runs.find((x) => x.aer === state.aer && x.cal_fraction === state.cal) })).filter((x): x is { r: Room; run: Run } => !!x.run);
  children.push(
    h('h3', {}, `All rooms in this window (assumed air exchange ${fmtNum(state.aer, 1)}/h, ${fmtInt(state.cal * 100)}% calibration)`),
    h(
      'div',
      { class: 'table-scroll' },
      h(
        'table',
        { class: 'data', id: 'rooms-table' },
        h('thead', {}, h('tr', {}, ...['Room', 'Fit', 'Held-out MAE', 'Bias', 'Usable', 'MAE gain vs constant', 'Comparison'].map((t, i) => h('th', { class: i >= 2 && i <= 5 ? 'num' : '' }, t)))),
        h(
          'tbody',
          {},
          ...rows.map(({ r, run: x }) =>
            h(
              'tr',
              { 'data-room': r.room },
              h('td', {}, h('button', { type: 'button', 'aria-label': `Show room ${r.room}`, onclick: () => { state.room = r.room; syncControls(); render(); } }, r.room)),
              h('td', {}, x.fit_status),
              h('td', { class: 'num' }, x.metrics ? fmtNum(x.metrics.mae) : '—'),
              h('td', { class: 'num' }, x.metrics ? fmtNum(x.metrics.bias) : '—'),
              h('td', { class: 'num' }, x.metrics ? fmtPct(x.metrics.usable_fraction, 0) : '—'),
              h('td', { class: 'num' }, x.metrics ? `${fmtNum(x.metrics.mae_gain)} (${fmtNum(x.metrics.mae_gain_ci[0])} to ${fmtNum(x.metrics.mae_gain_ci[1])})` : '—'),
              h('td', {}, h('span', { class: `pill ${x.conclusion === 'weak' ? 'warn' : 'good'}` }, x.conclusion === 'weak' ? '! weak' : '✓ supported')),
            ),
          ),
        ),
      ),
    ),
  );
  results.replaceChildren(...children);
}

const episodeSelect = select('Episode', 'episode', () => {
  state.episode = Number(episodeSelect.value);
  fillRooms();
  render();
});
const roomSelect = select('Room', 'room', () => {
  state.room = roomSelect.value;
  render();
});

function fillRooms(): void {
  const episode = data.episodes[state.episode];
  roomSelect.replaceChildren(...(episode?.rooms ?? []).map((r) => h('option', { value: r.room }, `Room ${r.room}`)));
  if (!episode?.rooms.some((r) => r.room === state.room)) state.room = episode?.rooms[0]?.room ?? '';
  roomSelect.value = state.room;
}
function syncControls(): void {
  roomSelect.value = state.room;
}

window.addEventListener('themechange', render);

fetchJson<Payload>('./data/episodes.json')
  .then((payload) => {
    data = payload;
    episodeSelect.replaceChildren(...data.episodes.map((e, i) => h('option', { value: String(i) }, e.label)));
    fillRooms();
    app.append(
      h(
        'section',
        { class: 'card' },
        h('h2', {}, 'Scenario'),
        h('p', { class: 'sub' }, 'Pick a real episode and room, the assumed air-exchange rate, and how much of the record is used to fit. The rest is held out.'),
        h(
          'div',
          { class: 'controls' },
          h('label', {}, 'Episode', episodeSelect),
          h('label', {}, 'Room', roomSelect),
          radio('aer', 'Assumed air exchange', data.air_exchange_per_h, state.aer, (v) => `${fmtNum(v, 1)}/h`, (v) => { state.aer = v; render(); }),
          radio('cal', 'Calibration share', data.cal_fractions, state.cal, (v) => `${fmtInt(v * 100)}%`, (v) => { state.cal = v; render(); }),
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', {}, 'Held-out comparison'),
        h('p', { class: 'sub' }, 'Parameters are fitted on the calibration hours only (penetration and deposition; air exchange is assumed, not fitted). Metrics use held-out hours with both readings present.'),
        results,
        h(
          'p',
          { class: 'callout simulated' },
          'Modelled lines are simulated by the one-zone mass balance; they are checked against the real held-out readings above, and the aggregate error is in ',
          h('a', { href: 'https://github.com/Harry0052/smokeroom/blob/main/docs/validation.md' }, 'docs/validation.md'),
          '. Conditional on the model assumptions; indoor sources are not modelled. Room letters are the dataset’s anonymised device IDs. The cause of the elevated outdoor PM2.5 is not established here.',
        ),
      ),
    );
    render();
  })
  .catch((error: unknown) => {
    app.append(h('p', { class: 'callout', role: 'alert' }, `Could not load the data: ${String(error)}`));
  });
