// Left half of the supplied shield, reflected about x=50.
export const halfCrest = [
  "M40 4 0 18V50Q0 91 50 117V110Q6 87 6 50V23L36 12Z",
  "M33 18 11 26V50L12 60 18 49V30L29 26Z",
  "M50 0 47 0 14 67 17 73 50 20Z",
  "M50 30 19 78 23 84 50 42Z",
  "M48 54 41 64V93L30 83 26 88Q35 97 48 104Z",
].join(" ");

export const crestIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="-25 -16 150 150">
  <rect x="-25" y="-16" width="150" height="150" fill="#102337"/>
  <g fill="#efc77e"><path d="${halfCrest}"/><path transform="translate(100 0) scale(-1 1)" d="${halfCrest}"/></g>
</svg>`;
