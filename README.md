# Segmenta on Retail Segments: Online Retail customer segmentation (K-Means)

A working web app built from the `AI2_Customer_Segmentation` notebook, the Flask project and the
Segmenta interface. Real model, real data (UCI Online Retail), real backend: nothing is mocked.

```
Browser (Segmenta React build in static/)  ──fetch──▶  Flask API (app.py)  ──▶  artifacts/model.joblib
   Home · Import · Dashboard · Pricing                  (scaler + K-Means + Decision Tree)
```

The interface reads the CSV and reduces it to purchase totals per customer in a web worker, then asks
the Flask app to label every customer with the trained K-Means model. The browser never computes a
segment itself: if the backend cannot be reached, the app says so instead of showing an estimate.

## Run it

```bash
pip install -r requirements.txt
python app.py            # open http://localhost:5000
```
(or `./run.sh`, which installs, trains if needed, and starts the app).
The trained model is already in `artifacts/` and the interface is already built into `static/`,
so it starts immediately.

### Rebuild the interface (only after changing `frontend/src`)
```bash
cd frontend
npm install
npm run build            # tsc --noEmit && vite build -> ../static
```
`npm run dev` serves the interface on :5173 and proxies `/api` to Flask on :5000.

### Re-train from the raw data (optional)
```bash
# put Online_Retail.xlsx in data/
python train_model.py    # ~1 minute; rewrites artifacts/
```

### Tests
```bash
python -m unittest discover -s tests -v
```

### Deploy
`Procfile` is included: `gunicorn app:app` works on Render / Railway / Heroku.

## What the model does (same as the notebook)
1. **Clean**: drop duplicates, missing CustomerID, cancelled invoices (`C…`), `Quantity ≤ 0`, `UnitPrice ≤ 0`
   → 541,909 rows → **392,692**.
2. **Customer features**: TotalSpent, TotalQuantity, TotalOrders, AvgOrderValue → **4,338 customers**.
3. **Log1p + StandardScaler**, fitted on the 80% train split only (no leakage).
4. **K-Means**, K chosen by Silhouette (Elbow data also saved) → **K = 2**, silhouette **0.420** on unseen test customers
   (baseline median split: 0.394).
5. **Segments**: High-Value (42% of customers, 89% of revenue) and Low-Value (58% / 11%).
6. **Decision Tree** (depth 3) explains the assignment, accuracy 98.8% vs 57.0% baseline.

## The interface (Segmenta)
Home · Import (drop a CSV, check the suggested columns, fix the mapping) · Dashboard (totals, purchase
value tiers from the model, segment mix, spend vs. days-since-purchase scatter, per-customer detail,
search, filters, sorting, paging, CSV export, print) · Pricing. English/Arabic with RTL layout, light
and dark themes, mobile layout.

The dashboard's model line (`Model · K-Means v1.0 · K = 2 · Test silhouette 0.420`) is read from the
backend response, so it always matches `artifacts/metrics.json`.

## API
| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | service/model status (includes model version) |
| GET | `/api/overview` | Home page numbers + 420-point scatter sample |
| GET | `/api/results` | Results page: K table, baseline, business value, segment table |
| POST | `/api/segment` | segment one customer (object) or many (list) |

`POST /api/segment` with one customer:
```json
{ "totalSpent": 2500, "totalQuantity": 1400, "totalOrders": 6 }
```
→ `200` with segment, reason, comparison with the segment average, revenue tiles,
recommended products and marketing actions. Average order value is computed on the server (`totalSpent / totalOrders`).

Invalid input → `422 { "error": "validation_error", "fields": { "totalOrders": "…" } }`.
Rules (identical in the browser and on the server): all fields required · numbers only ·
spending > £0 and ≤ £300,000 · quantity and orders whole numbers ≥ 1 · orders ≤ quantity.

`POST /api/segment` with a batch (this is what the dashboard sends: one row per customer,
`[totalSpent, totalQuantity, totalOrders]`, at most 50,000 rows):
```json
[[2500, 1400, 6], [310, 150, 1]]
```
→ `200`
```json
{
  "model": { "name": "K-Means", "version": "1.0", "k": 2, "silTest": 0.42, "trainCustomers": 3470 },
  "customers": 2,
  "segments": ["high", "low"],
  "counts": { "high": 1, "low": 1 }
}
```
A bad row → `422 { "error": "validation_error", "fields": { "1": "…" } }` (the key is the row index).

## Project layout
```
app.py                Flask backend + validation + prediction (single customer and batch)
train_model.py        full pipeline, writes artifacts/
artifacts/            model.joblib, metrics.json, customer_segments.csv
static/               the built Segmenta interface (index.html, assets/, mark.svg, demo.csv)
frontend/             Segmenta source: React + TypeScript + Vite (src/, index.html, public/)
tests/                API tests
legacy-ui/            the previous plain HTML/CSS/JS interface, kept for reference (not served)
```

## Notes
* `model.joblib` was saved with scikit-learn 1.9; if you use a different major version and get a load warning,
  just run `python train_model.py` to regenerate it. The warning does not change the predictions
  (checked against the existing tests: 2500 / 1400 / 6 → High-Value).
* `static/demo.csv` is a real slice of the UCI Online Retail data: 500 customers sampled with a fixed seed,
  all of their raw rows (44,241 lines, 2.3 MB), including the duplicates and cancelled invoices the
  cleaning step drops. It is what the "Try live demo" button and the "Sample CSV" link load.
* `static/mark.svg` is the interface's logo; the original asset was not part of the source bundle.
* The free-plan gate (1 file per month, 1,000 customers) is client-side, as designed; the backend has no
  such limit. To analyze the full 4,338-customer file from the browser, raise `freeCustomers` in
  `frontend/src/session.ts` and rebuild.
* The "Why?" sentence uses the Decision Tree's first split (≈ £850 total spending). If the tree and K-Means disagree
  for a borderline customer, the app says so instead of inventing a reason. K-Means always decides the segment.
* Recency (purchase date) is not used, as in the notebook.
