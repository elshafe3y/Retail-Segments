export const maxFileBytes = 4_500_000;
export type PurchaseTotals = [spent: number, quantity: number, orders: number];
export type Prediction = {
  segments: ("high" | "low")[];
  model: {
    name: string;
    version: string;
    k: number;
    silTest: number;
    trainCustomers: number;
  };
};

export async function predict(
  rows: PurchaseTotals[],
): Promise<Prediction | undefined> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch("/api/segment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rows),
      signal: controller.signal,
      redirect: "error",
      credentials: "omit",
    });
    if (!response.ok) return;
    const { model, segments } = await response.json();
    if (
      model?.k === 2 &&
      typeof model.name === "string" &&
      typeof model.version === "string" &&
      Number.isFinite(model.silTest) &&
      Math.abs(model.silTest) <= 1 &&
      Number.isSafeInteger(model.trainCustomers) &&
      Array.isArray(segments) &&
      segments.length === rows.length &&
      segments.every((s) => s === "low" || s === "high")
    )
      return { model, segments };
  } catch {
    // Offline, timed out or an invalid response. The dashboard flags local fits.
    return;
  } finally {
    clearTimeout(timer);
  }
}
