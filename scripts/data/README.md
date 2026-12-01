# Cover data

Small inputs for `scripts/build_covers.py`, committed so the covers rebuild without re-running models or APIs.

| File | What | Source |
|---|---|---|
| `nypd_complaints_2025_sample.csv` | 900 complaint locations (lon, lat, hour started), random sample (seed 2025) | NYC Open Data, NYPD Complaint Data Historic (qgea-i56i), complaints reported in 2025 with published coordinates. No offense, suspect or victim fields. |
| `bgg_holdout_pred_sample.csv` | 400 games (actual vs predicted rating), random sample (seed 7) of the 2,241-game 2024–2026 hold-out | Reproduced from RamonEppens/Examen-final-AP-Eppens (`models/lgbm_final.joblib`, `data/processed/bgg_games_clean.csv`, notebook 04 pipeline, pinned versions from `requirements-lock.txt`). Hold-out RMSE reproduced: 0.6368. |
| `nyc_boroughs_simplified.json` | Outlines of the five boroughs (largest landmasses only), simplified to ~100 m | GeronimoFretes/311-dashboard, `public/data/nyc_boroughs.geojson` (NYC borough boundaries). |
| `nyc311_monthly.csv` | Monthly NYC 311 complaints, 2010-01 to 2024-12, summed over the five boroughs | GeronimoFretes/311-dashboard, `public/data/complaints_time_series.csv`. |

The Chamber of Deputies figures are written in `build_covers.py` with their source (GeronimoFretes/argentine-deputies-discursive-distance, `docs/FINAL_PROJECT_STATE.md` and `docs/final_evidence_ledger.csv`). The thesis (ranked client rows) and LA NACION (generic newspaper page, no branding; block grid) covers are illustrative, not data. The board-game stars fill to the median prediction of the hold-out (about 7.0 of 10).
