import { useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  IndianRupee,
  ScanLine,
  Users,
} from "lucide-react";
import { Button, DataTable } from "../ui/primitives";

const metrics = [
  [
    "Revenue",
    IndianRupee,
    "₹2,48,000",
    "12.4",
    "0,30 9,25 15,27 25,16 33,21 42,10 52,14 63,4",
  ],
  [
    "Active members",
    Users,
    "342",
    "8.2",
    "0,28 10,20 19,23 28,13 37,18 47,9 54,12 63,3",
  ],
  [
    "Check-ins",
    ScanLine,
    "126",
    "6.8",
    "0,30 10,21 18,25 29,11 37,18 45,16 54,5 63,8",
  ],
  [
    "Renewals due",
    CalendarClock,
    "28",
    "3.1",
    "0,5 8,11 17,7 27,20 39,15 48,22 54,19 63,28",
  ],
] as const;

export function Metrics() {
  return (
    <div className="metrics">
      {metrics.map(([name, Icon, value, percent, points], i) => (
        <section key={name} className={"panel metric tone" + i}>
          <div className="flex items-center gap-2">
            <span className="symbol">
              <Icon />
            </span>
            {name}
          </div>
          <div className="row">
            <strong>{value}</strong>
            <svg width="64" height="34" viewBox="0 0 64 34" aria-hidden>
              <defs>
                <linearGradient id={"line" + i} x2="0" y2="1">
                  <stop stopColor="currentColor" stopOpacity=".26" />
                  <stop offset="1" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>
              <polygon
                points={points + " 63,34 0,34"}
                fill={"url(#line" + i + ")"}
              />
              <polyline
                points={points}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          <small>
            <b className={i === 3 ? "down" : ""}>
              {i === 3 ? (
                <ArrowDownRight aria-label="Down" />
              ) : (
                <ArrowUpRight aria-label="Up" />
              )}
              {percent}%
            </b>{" "}
            vs last week
          </small>
        </section>
      ))}
    </div>
  );
}

const periods = {
  Weekly: {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    current: [18, 32, 25, 48, 36, 55, 34],
    previous: [10, 21, 16, 31, 22, 43, 30],
    max: 60,
  },
  Monthly: {
    labels: ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    current: [135, 212, 156, 220, 193, 248],
    previous: [88, 139, 113, 164, 128, 191],
    max: 300,
  },
};

function curve(values: number[], max: number) {
  const step = 600 / (values.length - 1);
  const y = (n: number) => 200 - (n * 200) / max;
  return values
    .map((n, i) =>
      i === 0
        ? "M0 " + y(n)
        : `C${(i - 0.5) * step} ${y(values[i - 1]!)} ${(i - 0.5) * step} ${y(n)} ${i * step} ${y(n)}`,
    )
    .join(" ");
}

export function Chart() {
  const [period, setPeriod] = useState<keyof typeof periods>("Weekly");
  const [table, setTable] = useState(false);
  const { labels, current, previous, max } = periods[period];
  return (
    <section className="panel chart">
      <div className="row">
        <h2>Revenue performance</h2>
        <select
          aria-label="Chart period"
          value={period}
          onChange={(e) => setPeriod(e.target.value as keyof typeof periods)}
        >
          <option>Weekly</option>
          <option>Monthly</option>
        </select>
      </div>
      <div className="row">
        <div className="legend">
          <span>Current</span>
          <span>Previous</span>
        </div>
        <Button className="link" onClick={() => setTable(!table)}>
          {table ? "Show chart" : "View data"}
        </Button>
      </div>
      {table ? (
        <DataTable
          label="Revenue in thousands of rupees"
          headers={["Period", "Current (₹k)", "Previous (₹k)"]}
          rows={labels.map((label, i) => [label, current[i], previous[i]])}
        />
      ) : (
        <div className="plot" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <div className="gridline" key={i}>
              <span>₹{(max * (4 - i)) / 4}k</span>
            </div>
          ))}
          <svg key={period} viewBox="0 0 600 200" preserveAspectRatio="none">
            <defs>
              <linearGradient id="area" x2="0" y2="1">
                <stop stopColor="currentColor" stopOpacity=".23" />
                <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
              </linearGradient>
            </defs>
            <path d={curve(current, max) + " L600 200 H0Z"} fill="url(#area)" />
            <path
              d={curve(previous, max)}
              stroke="var(--compare)"
              strokeDasharray="6 6"
              strokeWidth="2"
              fill="none"
            />
            <path
              d={curve(current, max)}
              stroke="currentColor"
              strokeWidth="3"
              fill="none"
            />
            {current.map((n, i) => (
              <circle
                key={i}
                cx={(600 * i) / (current.length - 1)}
                cy={200 - (n * 200) / max}
                r="4"
                fill="var(--card)"
                stroke="currentColor"
                strokeWidth="2.5"
              />
            ))}
          </svg>
          <div className="axis">
            {labels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
