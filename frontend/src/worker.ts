import Papa from "papaparse";
import { predict, maxFileBytes } from "./model";
import {
  aggregate,
  detect,
  type DateOrder,
  type Mapping,
  type Report,
  type Result,
} from "./engine";
export type Job = { file?: File; mapping?: Mapping; order?: DateOrder };
export type Reply =
  | { type: "progress"; progress: number }
  | { type: "preview"; headers: string[]; example: string[]; mapping: Mapping }
  | { type: "done"; result: Result }
  | {
      type: "error";
      error:
        | "empty"
        | "format"
        | "read"
        | "noSales"
        | "size"
        | "model";
      report?: Report;
    };

const send = (reply: Reply) => self.postMessage(reply);
self.onmessage = async ({
  data: { file, mapping, order },
}: MessageEvent<Job>) => {
  try {
    let source = file;
    if (!source) {
      const response = await fetch("/demo.csv");
      if (!response.ok) throw Error();
      source = new File([await response.blob()], "demo.csv");
    }
    if (!source.size) return send({ type: "error", error: "empty" });
    if (source.size > maxFileBytes)
      return send({ type: "error", error: "size" });
    // Decode UTF-8 across byte boundaries before passing text chunks to Papa.
    // Papa's standard FileStreamer slices blobs without preserving split characters.
    const stream = source
      .stream()
      .pipeThrough(new TextDecoderStream("utf-8", { fatal: true }))
      .getReader();
    let pending = "",
      delimiter = "",
      newline: "\r" | "\n" | "\r\n" | undefined,
      headers: string[] | undefined;
    let agg: ReturnType<typeof aggregate> | undefined;
    let processed = 0;
    while (true) {
      const { done, value } = await stream.read();
      if (value) pending += value;
      if (!done && pending.length < 256 * 1024) continue;
      if (!newline) {
        const sample = Papa.parse<string[]>(pending, {
          preview: 1,
          skipEmptyLines: "greedy",
        });
        newline = sample.meta.linebreak as "\r" | "\n" | "\r\n";
        delimiter = sample.meta.delimiter;
      }
      const rows: string[][] = [],
        offsets = [0],
        bad = new Set<number>();
      Papa.parse<string[]>(pending, {
        delimiter,
        newline,
        step({ data, errors, meta }) {
          if (errors.length) bad.add(rows.length);
          rows.push(data);
          offsets.push(meta.cursor);
        },
      });
      // Reparse the last unfinished record (including quoted, multiline fields).
      const complete = done ? rows.length : Math.max(0, rows.length - 1);
      for (let i = 0; i < complete; i++) {
        const row = rows[i];
        if (!headers) {
          if (!row.some((s) => s.trim())) continue;
          if (
            row.length < 2 ||
            row.length > 512 ||
            bad.has(i) ||
            row.some((s) => s.includes("\0"))
          )
            return send({ type: "error", error: "format" });
          headers = row.map((s) => s.trim());
          if (!mapping && file) {
            await stream.cancel();
            return send({
              type: "preview",
              headers,
              example:
                rows.slice(i + 1).find((line) => line.some((v) => v.trim())) ??
                [],
              mapping: detect(headers),
            });
          }
          agg = aggregate(mapping ?? detect(headers), headers.length, order);
        } else if (!(
          done &&
          i === complete - 1 &&
          row.length === 1 &&
          !row[0] &&
          pending.endsWith(newline)
        )) {
          agg!.add(row, bad.has(i));
        }
      }
      if (done) break;
      const cursor = offsets[complete];
      processed += cursor;
      pending = pending.slice(cursor);
      send({
        type: "progress",
        progress: Math.min(94, Math.floor((processed / source.size) * 94)),
      });
    }
    if (!agg) return send({ type: "error", error: "empty" });
    send({ type: "progress", progress: 95 });
    if (!agg.count)
      return send({ type: "error", error: "noSales", report: agg.report });
    // The trained model lives in the Flask app; without it there is no result.
    const prediction = await predict(agg.features());
    if (!prediction) return send({ type: "error", error: "model" });
    send({ type: "done", result: agg.finish(prediction)! });
  } catch {
    send({ type: "error", error: "read" });
  }
};
