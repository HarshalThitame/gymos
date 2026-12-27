import { halfCrest } from "@/lib/crest";

export function Crest() {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 117" width="28" height="33" fill="#cb963e">
      <path d={halfCrest} />
      <path transform="translate(100 0) scale(-1 1)" d={halfCrest} />
    </svg>
  );
}

export function Brand() {
  return <span className="gymcrest"><Crest />GYMCREST</span>;
}
