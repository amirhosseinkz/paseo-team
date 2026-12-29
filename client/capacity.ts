import { useEffect, useRef, useState } from "react";
import type { CapacityReport } from "../shared/board";

function expires(report: CapacityReport) {
  return Math.min(Date.parse(report.at) + 300000, report.reset ? Date.parse(report.reset) : Infinity);
}

// A report cannot outlive its scope, even when the host never sends another event.
export function useReports(scope: string, fetch: () => Promise<CapacityReport[]>) {
  const request = useRef(fetch);
  request.current = fetch;
  const [snapshot, set] = useState<{ scope: string; rows: CapacityReport[] }>();
  useEffect(() => {
    if (!scope) {
      set(undefined);
      return;
    }
    let live = true;
    let timer: ReturnType<typeof setTimeout>;
    function publish(rows: CapacityReport[]) {
      if (!live) return;
      const now = Date.now();
      const fresh = rows.filter(r => Date.parse(r.at) <= now && expires(r) > now);
      set({ scope, rows: fresh });
      if (fresh.length) timer = setTimeout(() => publish(fresh),
        Math.min(...fresh.map(expires)) - now);
    }
    request.current().then(publish, () => publish([]));
    return () => { live = false; clearTimeout(timer); };
  }, [scope]);
  return snapshot?.scope === scope ? snapshot.rows : [];
}

export function reportTime(r: CapacityReport) {
  const seconds = r.interval;
  const interval = !seconds ? "Unknown interval" :
    seconds % 86400 === 0 ? seconds / 86400 + "d window" :
    seconds % 3600 === 0 ? seconds / 3600 + "h window" :
    seconds % 60 === 0 ? seconds / 60 + "m window" : seconds + "s window";
  return "Paseo Usage · " + new Date(r.at).toLocaleString() + " · " + interval +
    (r.reset ? " · resets " + new Date(r.reset).toLocaleString() : " · reset unknown");
}
