# Architecture

```mermaid
flowchart LR
  F[scripts/fetch_data.py<br/>SHA-256 verified] --> R[data/raw monthly CSV]
  R --> D[realdata.py<br/>outdoor mean, rooms, trial files]
  D --> V[validate.py<br/>schema 1 + flags]
  V --> A[analysis.py<br/>fit on calibration, score held-out]
  M[model.py<br/>closed-form one-zone step] --> A
  A --> S[stats.py<br/>block bootstrap, paired effect size]
  S --> B[scripts/build_demo_data.py]
  B --> J[demo/public/data/episodes.json]
  J --> W[demo/ Vite + Chart.js site]
  A --> C[cli.py / report.py<br/>result.json, report.html]
```

- `model.py`: `C' = (P a C_out - (a + k_dep + k_filt) C)`, advanced per interval by the exact
  solution `C_next = C_ss + (C - C_ss) exp(-L dt)`. Because the step is exact for constant inputs, there
  is no step-size stability limit; the only discretisation is the piecewise-constant outdoor input
  (value at the start of each hourly interval, which also prevents look-ahead). Units are checked on
  every public call. Analytic decay and steady-state tests are in `tests/test_acceptance.py`.
- `analysis.py`: bounded least squares on calibration rows only; a 7x7 grid flags unidentifiable fits.
- `stats.py`: moving-block (24 h) bootstrap, because hourly residuals are autocorrelated.
- The demo does not run Python in the browser: the real engine runs at build time and the page explores the
  resulting grid (episode x room x assumed air exchange x calibration share, 204 runs).
