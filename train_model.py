
import argparse
import json
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.metrics import accuracy_score, silhouette_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier

SEED = 42
FEATURES = ["TotalSpent", "TotalQuantity", "TotalOrders", "AvgOrderValue"]
ARTIFACTS = Path(__file__).parent / "artifacts"

SEGMENT_TEXT = {
    "High-Value Customers": {
        "key": "high",
        "short": "High-Value",
        "description": "Buys often and spends a lot. This group brings most of the store's revenue.",
        "action_label": "Loyalty & retention",
        "actions": [
            "Loyalty programme and early access to new products",
            "Personal thank-you offers instead of discounts",
            "Watch them: a drop in orders is an early churn warning",
        ],
    },
    "Low-Value Customers": {
        "key": "low",
        "short": "Low-Value",
        "description": "Bought once or twice with small orders. Easy to lose after the first purchase.",
        "action_label": "Win-back offers",
        "actions": [
            "Welcome-back email with a time-limited voucher",
            "Recommend best-sellers related to the first order",
            "Free-shipping threshold to raise the order value",
        ],
    },
}


def log(msg):
    print(f"[train] {msg}", flush=True)


def main(data_path):
    log(f"reading {data_path} (this takes a minute)")
    raw = pd.read_excel(data_path)
    n_raw = len(raw)

    # ---- 3. cleaning (same decisions as the notebook) ----
    df = raw.drop_duplicates()
    df = df.dropna(subset=["CustomerID"])
    is_cancel = df["InvoiceNo"].astype(str).str.startswith("C")
    cancelled = df[is_cancel].copy()
    df = df[~is_cancel]
    df = df[(df["Quantity"] > 0) & (df["UnitPrice"] > 0)].copy()
    df["TotalPrice"] = df["Quantity"] * df["UnitPrice"]
    n_clean = len(df)
    log(f"rows: {n_raw:,} -> {n_clean:,}")

    # ---- 4. customer features ----
    cf = (
        df.groupby("CustomerID")
        .agg(TotalSpent=("TotalPrice", "sum"),
             TotalQuantity=("Quantity", "sum"),
             TotalOrders=("InvoiceNo", "nunique"))
        .reset_index()
    )
    cf["AvgOrderValue"] = cf["TotalSpent"] / cf["TotalOrders"]
    log(f"customers: {len(cf):,}")

    # ---- 5/6. log transform, split, scale (no leakage) ----
    X = np.log1p(cf[FEATURES])
    X_train, X_test = train_test_split(X, test_size=0.2, random_state=SEED)
    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_test_s = scaler.transform(X_test)

    # ---- 7. choose K ----
    k_table = []
    for k in range(2, 11):
        km = KMeans(n_clusters=k, random_state=SEED, n_init=10)
        lab = km.fit_predict(X_train_s)
        k_table.append({"k": k, "inertia": float(km.inertia_),
                        "silhouette": float(silhouette_score(X_train_s, lab))})
    optimal_k = max(k_table, key=lambda r: r["silhouette"])["k"]
    log(f"best K by silhouette: {optimal_k}")

    # ---- 8. final model ----
    kmeans = KMeans(n_clusters=optimal_k, random_state=SEED, n_init=10)
    train_clusters = kmeans.fit_predict(X_train_s)
    test_clusters = kmeans.predict(X_test_s)
    km_train_sil = float(silhouette_score(X_train_s, train_clusters))
    km_test_sil = float(silhouette_score(X_test_s, test_clusters))

    # ---- 9. baseline: median split of TotalSpent (threshold from train) ----
    median_spent = X_train["TotalSpent"].median()
    base_test = (X_test["TotalSpent"] > median_spent).astype(int)
    base_sil = float(silhouette_score(X_test_s, base_test))
    log(f"silhouette train={km_train_sil:.3f} test={km_test_sil:.3f} baseline={base_sil:.3f}")

    # ---- 10. segment names ----
    cf["Cluster"] = kmeans.predict(scaler.transform(X))
    means = cf.groupby("Cluster")[FEATURES].mean()
    order = means["TotalSpent"].sort_values().index.tolist()
    if optimal_k == 2:
        names = ["Low-Value Customers", "High-Value Customers"]
    else:
        names = [f"Segment {i + 1}" for i in range(optimal_k)]
    cluster_names = {int(c): names[i] for i, c in enumerate(order)}
    cf["Segment"] = cf["Cluster"].map(cluster_names)

    # ---- 11. business value ----
    seg_of = cf.set_index("CustomerID")["Segment"]
    df["Segment"] = df["CustomerID"].map(seg_of)
    cancelled["Segment"] = cancelled["CustomerID"].map(seg_of)
    revenue = df.groupby("Segment")["TotalPrice"].sum()
    returned = -(cancelled["Quantity"] * cancelled["UnitPrice"]).groupby(cancelled["Segment"]).sum()
    cust_n = cf["Segment"].value_counts()
    ret_cust = cancelled.groupby("Segment")["CustomerID"].nunique()

    # recommendations: top sellers by number of distinct customers
    desc = df.assign(Description=df["Description"].astype(str).str.strip().str.title())
    buyers = desc.groupby(["Segment", "Description"])["CustomerID"].nunique()
    top_sellers = {s: buyers[s].sort_values(ascending=False).head(5).index.tolist() for s in cust_n.index}
    # cross-sell for Low-Value: products much more common among High-Value customers
    cross_sell = []
    if "High-Value Customers" in cust_n.index and "Low-Value Customers" in cust_n.index:
        sh_high = buyers["High-Value Customers"] / cust_n["High-Value Customers"]
        sh_low = buyers["Low-Value Customers"] / cust_n["Low-Value Customers"]
        diff = (sh_high - sh_low.reindex(sh_high.index).fillna(0)).sort_values(ascending=False)
        cross_sell = diff.head(5).index.tolist()

    segments = {}
    for seg in cust_n.index:
        sub = cf[cf["Segment"] == seg]
        txt = SEGMENT_TEXT.get(seg, {
            "key": "other", "short": seg, "description": "A group of customers with similar buying behaviour.",
            "action_label": "Tailored campaign", "actions": ["Design a campaign for this group"]})
        segments[seg] = {
            **txt,
            "name": seg,
            "customers": int(cust_n[seg]),
            "customers_pct": float(cust_n[seg] / cust_n.sum() * 100),
            "avg_spent": float(sub["TotalSpent"].mean()),
            "avg_quantity": float(sub["TotalQuantity"].mean()),
            "avg_orders": float(sub["TotalOrders"].mean()),
            "avg_order_value": float(sub["AvgOrderValue"].mean()),
            "revenue": float(revenue[seg]),
            "revenue_pct": float(revenue[seg] / revenue.sum() * 100),
            "revenue_per_customer": float(revenue[seg] / cust_n[seg]),
            "returned_pct": float(returned.get(seg, 0) / revenue[seg] * 100),
            "customers_returned_pct": float(ret_cust.get(seg, 0) / cust_n[seg] * 100),
            "recommend_title": "Recommend (top sellers in this segment)",
            "recommend": top_sellers[seg][:3],
        }
    if "Low-Value Customers" in segments and cross_sell:
        segments["Low-Value Customers"]["recommend_title"] = "Recommend (what High-Value customers buy)"
        segments["Low-Value Customers"]["recommend"] = cross_sell[:3]

    # what-if: 10% of Low-Value customers become High-Value
    what_if = None
    if optimal_k == 2:
        lo, hi = segments["Low-Value Customers"], segments["High-Value Customers"]
        moved = round(lo["customers"] * 0.10)
        extra = moved * (hi["revenue_per_customer"] - lo["revenue_per_customer"])
        what_if = {"moved": int(moved), "extra_revenue": float(extra),
                   "increase_pct": float(extra / revenue.sum() * 100)}

    # ---- 12. decision tree (explainable assignment) ----
    tree = DecisionTreeClassifier(max_depth=3, random_state=SEED).fit(X_train_s, train_clusters)
    tree_acc = float(accuracy_score(test_clusters, tree.predict(X_test_s)))
    majority = pd.Series(train_clusters).mode()[0]
    tree_base_acc = float(accuracy_score(test_clusters, np.full(len(test_clusters), majority)))
    importances = dict(zip(FEATURES, [float(v) for v in tree.feature_importances_]))

    # threshold of the root split in pounds (only meaningful if it splits on TotalSpent)
    root_feat = FEATURES[tree.tree_.feature[0]]
    thr_pounds = None
    if root_feat == "TotalSpent":
        j = FEATURES.index("TotalSpent")
        thr_log = tree.tree_.threshold[0] * scaler.scale_[j] + scaler.mean_[j]
        thr_pounds = float(np.expm1(thr_log))
    log(f"tree acc={tree_acc:.3f} (baseline {tree_base_acc:.3f}); root split: {root_feat} ~ {thr_pounds}")

    # ---- scatter sample for the home page ----
    sample = cf.sample(n=min(420, len(cf)), random_state=SEED)
    scatter = [{"x": float(np.log1p(r.TotalOrders)), "y": float(np.log1p(r.TotalSpent)),
                "segment": r.Segment} for r in sample.itertuples()]

    metrics = {
        "rows_raw": int(n_raw), "rows_clean": int(n_clean),
        "customers": int(len(cf)), "train": int(len(X_train)), "test": int(len(X_test)),
        "optimal_k": int(optimal_k), "k_table": k_table,
        "silhouette_train": km_train_sil, "silhouette_test": km_test_sil,
        "baseline_silhouette_test": base_sil,
        "tree_accuracy": tree_acc, "tree_baseline_accuracy": tree_base_acc,
        "tree_importances": importances,
        "tree_root_feature": root_feat, "tree_threshold_pounds": thr_pounds,
        "cluster_names": {str(k): v for k, v in cluster_names.items()},
        "segment_order": [cluster_names[int(c)] for c in reversed(order)],  # high first
        "segments": segments, "what_if": what_if,
        "total_revenue": float(revenue.sum()),
        "scatter_sample": scatter, "scatter_total": int(len(cf)),
        "limits": {"max_spending": 300000},
    }

    ARTIFACTS.mkdir(exist_ok=True)
    joblib.dump({"scaler": scaler, "kmeans": kmeans, "tree": tree,
                 "features": FEATURES, "cluster_names": cluster_names},
                ARTIFACTS / "model.joblib")
    cf.drop(columns=["Cluster"]).to_csv(ARTIFACTS / "customer_segments.csv", index=False)
    (ARTIFACTS / "metrics.json").write_text(json.dumps(metrics, indent=2))
    log("saved artifacts/model.joblib, metrics.json, customer_segments.csv")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default=str(Path(__file__).parent / "data" / "Online_Retail.xlsx"))
    main(ap.parse_args().data)
