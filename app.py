
import json
import math
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from flask import Flask, jsonify, request, send_from_directory

BASE = Path(__file__).parent
ART = BASE / "artifacts"

app = Flask(__name__, static_folder=str(BASE / "static"), static_url_path="")


# ---------- load model artifacts once at start-up ----------
def load_artifacts():
    model_file, metrics_file = ART / "model.joblib", ART / "metrics.json"
    if not model_file.exists() or not metrics_file.exists():
        raise RuntimeError("Model files not found. Run:  python train_model.py")
    bundle = joblib.load(model_file)
    metrics = json.loads(metrics_file.read_text())
    return bundle, metrics


BUNDLE, METRICS = load_artifacts()
SCALER, KMEANS, TREE = BUNDLE["scaler"], BUNDLE["kmeans"], BUNDLE["tree"]
FEATURES = BUNDLE["features"]
CLUSTER_NAMES = {int(k): v for k, v in BUNDLE["cluster_names"].items()}
SEGMENTS = METRICS["segments"]
MAX_SPENDING = METRICS["limits"]["max_spending"]

# What the Segmenta interface shows on its dashboard (model line, K, test silhouette).
MODEL_INFO = {
    "name": "K-Means",
    "version": METRICS.get("version", "1.0"),
    "k": METRICS["optimal_k"],
    "silTest": round(METRICS["silhouette_test"], 3),
    "trainCustomers": METRICS["train"],
}
# One CSV import is aggregated in the browser, so a batch is one customer per row.
MAX_BATCH_CUSTOMERS = 50000


# ---------- validation (mirrors the rules shown in the UI) ----------
def _to_number(value):
    """Return float or None. Accepts numbers and numeric strings like '2,500.00'."""
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, (int, float)):
        num = float(value)
    elif isinstance(value, str):
        text = value.replace(",", "").replace(" ", "").strip()
        if not text:
            return None
        try:
            num = float(text)
        except ValueError:
            return None
    else:
        return None
    return num if math.isfinite(num) else None


def validate(payload):
    """Return (clean_values, errors). errors maps field -> message."""
    errors, clean = {}, {}
    labels = {"totalSpent": "Spending", "totalQuantity": "Quantity", "totalOrders": "Number of orders"}
    for field in labels:
        raw = payload.get(field) if isinstance(payload, dict) else None
        if raw is None or (isinstance(raw, str) and not raw.strip()):
            errors[field] = f"{labels[field]} is required."
            continue
        num = _to_number(raw)
        if num is None:
            errors[field] = f"{labels[field]} must be a number."
            continue
        clean[field] = num

    if "totalSpent" in clean:
        v = clean["totalSpent"]
        if v <= 0:
            errors["totalSpent"] = "Spending must be more than £0."
        elif v > MAX_SPENDING:
            errors["totalSpent"] = f"Spending can be at most £{MAX_SPENDING:,}."
    for field, label in (("totalQuantity", "Quantity"), ("totalOrders", "Number of orders")):
        if field in clean and field not in errors:
            v = clean[field]
            if v != int(v):
                errors[field] = f"{label} must be a whole number (no decimals)."
            elif v < 1:
                errors[field] = f"{label} must be at least 1."
            else:
                clean[field] = int(v)
    if ("totalQuantity" not in errors and "totalOrders" not in errors
            and "totalQuantity" in clean and "totalOrders" in clean
            and clean["totalOrders"] > clean["totalQuantity"]):
        errors["totalOrders"] = "Orders cannot be more than the number of items."
    return clean, errors


# ---------- prediction ----------
def explain(segment_name, seg, values, tree_agrees):
    thr = METRICS.get("tree_threshold_pounds")
    spent, orders, qty = values["totalSpent"], values["totalOrders"], values["totalQuantity"]
    items = "item" if qty == 1 else "items"
    order_word = "order" if orders == 1 else "orders"
    if not tree_agrees or thr is None:
        return ("This customer sits close to the border between the segments, so the model compared "
                "their profile with the average of each group and picked the closest one.")
    t = f"£{round(thr, -1):,.0f}"
    if seg["key"] == "high":
        return (f"Spending above about {t} together with {qty:,} {items} across {orders} {order_word} "
                "places this customer with the frequent, high-spending buyers.")
    if seg["key"] == "low":
        return (f"Spending below about {t} with {orders} {order_word} matches the customers who "
                "bought only once or twice.")
    return "This customer's profile is closest to the average of this segment."


def validate_batch(payload):
    """Rows are [totalSpent, totalQuantity, totalOrders] triples from the interface."""
    if not isinstance(payload, list) or not payload:
        return None, {"batch": "Send a list of [spending, quantity, orders] rows."}
    if len(payload) > MAX_BATCH_CUSTOMERS:
        return None, {"batch": f"At most {MAX_BATCH_CUSTOMERS:,} customers per request."}
    clean = []
    for i, row in enumerate(payload):
        if not isinstance(row, (list, tuple)) or len(row) != 3:
            return None, {str(i): "Each customer must be [spending, quantity, orders]."}
        spent, qty, orders = (_to_number(v) for v in row)
        if spent is None or qty is None or orders is None:
            return None, {str(i): "Spending, quantity and orders must be numbers."}
        if spent <= 0:
            return None, {str(i): "Spending must be more than 0."}
        if qty < 1 or qty != int(qty):
            return None, {str(i): "Quantity must be a whole number of at least 1."}
        if orders < 1 or orders != int(orders):
            return None, {str(i): "Orders must be a whole number of at least 1."}
        clean.append((spent, int(qty), int(orders)))
    return clean, {}


def predict_batch(rows):
    """Segment many customers with the trained K-Means. Returns 'high'/'low' keys."""
    frame = pd.DataFrame(rows, columns=["TotalSpent", "TotalQuantity", "TotalOrders"])
    frame["AvgOrderValue"] = frame["TotalSpent"] / frame["TotalOrders"]
    scaled = SCALER.transform(np.log1p(frame[FEATURES]))
    clusters = KMEANS.predict(scaled)
    return [SEGMENTS[CLUSTER_NAMES[int(c)]]["key"] for c in clusters]


def predict_one(values):
    spent, qty, orders = values["totalSpent"], values["totalQuantity"], values["totalOrders"]
    aov = spent / orders
    row = pd.DataFrame([{"TotalSpent": spent, "TotalQuantity": qty,
                         "TotalOrders": orders, "AvgOrderValue": aov}])[FEATURES]
    scaled = SCALER.transform(np.log1p(row))
    cluster = int(KMEANS.predict(scaled)[0])
    name = CLUSTER_NAMES[cluster]
    tree_agrees = int(TREE.predict(scaled)[0]) == cluster
    seg = SEGMENTS[name]
    return {
        "segment": name,
        "segmentKey": seg["key"],
        "shortName": seg["short"],
        "customersPct": round(seg["customers_pct"]),
        "customersCount": seg["customers"],
        "description": seg["description"],
        "why": explain(name, seg, values, tree_agrees),
        "customer": {"totalSpent": spent, "totalQuantity": qty, "totalOrders": orders,
                     "avgOrderValue": round(aov, 2)},
        "segmentAverage": {"totalSpent": round(seg["avg_spent"], 2),
                           "totalQuantity": round(seg["avg_quantity"]),
                           "totalOrders": round(seg["avg_orders"], 2),
                           "avgOrderValue": round(seg["avg_order_value"], 2)},
        "tiles": {"revenuePct": round(seg["revenue_pct"]),
                  "revenuePerCustomer": round(seg["revenue_per_customer"]),
                  "returnedPct": round(seg["returned_pct"], 1)},
        "recommendTitle": seg["recommend_title"],
        "recommend": seg["recommend"],
        "actions": seg["actions"],
    }


# ---------- API ----------
@app.get("/api/health")
def health():
    return jsonify(status="ok", model=MODEL_INFO["name"], version=MODEL_INFO["version"],
                   k=METRICS["optimal_k"], customers=METRICS["customers"])


@app.get("/api/overview")
def overview():
    return jsonify(
        customers=METRICS["customers"],
        segments=METRICS["optimal_k"],
        silhouetteTest=round(METRICS["silhouette_test"], 2),
        rowsRaw=METRICS["rows_raw"],
        rowsClean=METRICS["rows_clean"],
        scatterTotal=METRICS["scatter_total"],
        scatter=METRICS["scatter_sample"],
        segmentNames={k: {"short": v["short"], "key": v["key"]} for k, v in SEGMENTS.items()},
    )


@app.get("/api/results")
def results():
    m = METRICS
    order = m["segment_order"]
    return jsonify(
        rowsRaw=m["rows_raw"], rowsClean=m["rows_clean"],
        customers=m["customers"], train=m["train"], test=m["test"],
        optimalK=m["optimal_k"],
        kTable=[{"k": r["k"], "silhouette": round(r["silhouette"], 3)} for r in m["k_table"]],
        silhouetteTest=round(m["silhouette_test"], 3),
        baselineSilhouette=round(m["baseline_silhouette_test"], 3),
        treeAccuracy=round(m["tree_accuracy"] * 100, 1),
        treeBaselineAccuracy=round(m["tree_baseline_accuracy"] * 100, 1),
        whatIf=m["what_if"],
        segments=[{
            "name": n, "key": SEGMENTS[n]["key"], "short": SEGMENTS[n]["short"],
            "customers": SEGMENTS[n]["customers"],
            "customersPct": round(SEGMENTS[n]["customers_pct"]),
            "revenuePct": round(SEGMENTS[n]["revenue_pct"]),
            "avgSpent": round(SEGMENTS[n]["avg_spent"], 2),
            "avgOrders": round(SEGMENTS[n]["avg_orders"], 2),
            "avgOrderValue": round(SEGMENTS[n]["avg_order_value"], 2),
            "returnedPct": round(SEGMENTS[n]["returned_pct"], 1),
            "action": SEGMENTS[n]["action_label"],
        } for n in order],
    )


@app.post("/api/segment")
def segment():
    payload = request.get_json(silent=True)
    if isinstance(payload, list):
        rows, errors = validate_batch(payload)
        if errors:
            return jsonify(error="validation_error", fields=errors), 422
        labels = predict_batch(rows)
        return jsonify(model=MODEL_INFO, customers=len(labels), segments=labels,
                       counts={"high": labels.count("high"), "low": labels.count("low")})
    if not isinstance(payload, dict):
        return jsonify(error="invalid_request", message="Send a JSON body."), 400
    values, errors = validate(payload)
    if errors:
        return jsonify(error="validation_error", fields=errors), 422
    return jsonify(predict_one(values))


# ---------- frontend ----------
@app.get("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


@app.errorhandler(404)
def not_found(_):
    if request.path.startswith("/api/"):
        return jsonify(error="not_found"), 404
    return send_from_directory(app.static_folder, "index.html")


if __name__ == "__main__":
    import os
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=False)
