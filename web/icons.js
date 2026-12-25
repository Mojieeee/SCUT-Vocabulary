// 统一使用圆角线条图标，继承控件的前景色和字号。
const paths={
  practice:'<path d="M3 5q4-2 9 1 5-3 9-1v15q-4-2-9 1-5-3-9-1zM12 6v15"/>',
  wrong:'<rect x="5" y="3" width="15" height="18" rx="3"/><path d="M3 8h4m-4 8h4m4-6 5 5m0-5-5 5"/>',
  star:'<path d="M11.1 3.1a1 1 0 0 1 1.8 0l2.55 5.2 5.74.82a1 1 0 0 1 .56 1.72l-4.15 4.03.98 5.68a1 1 0 0 1-1.45 1.06L12 18.92l-5.13 2.69a1 1 0 0 1-1.45-1.06l.98-5.68-4.15-4.03a1 1 0 0 1 .56-1.72l5.74-.82z" transform="translate(0 -1)"/>',
  history:'<path d="M3 11a9 9 0 1 1 2.2 7M3 5v6h6m3-4v5l3 2"/>',
  settings:'<path d="m9 4 .5-1.7A1 1 0 0 1 10.4 2h3.2a1 1 0 0 1 .9.6L15 4l2.1 1.2 1.7-.3a1 1 0 0 1 1 .5l1.6 2.8a1 1 0 0 1-.1 1.2l-1.25 1.3v2.6l1.25 1.3a1 1 0 0 1 .1 1.2l-1.6 2.8a1 1 0 0 1-1 .5l-1.7-.3L15 20l-.5 1.4a1 1 0 0 1-.9.6h-3.2a1 1 0 0 1-.9-.6L9 20l-2.1-1.2-1.7.3a1 1 0 0 1-1-.5l-1.6-2.8a1 1 0 0 1 .1-1.2l1.25-1.3v-2.6L2.7 9.4a1 1 0 0 1-.1-1.2l1.6-2.8a1 1 0 0 1 1-.5l1.7.3Z"/><circle cx="12" cy="12" r="3.6"/>',
  moon:'<path d="M20.98 13.7A9.1 9.1 0 0 1 10.3 3.02 9.1 9.1 0 1 0 20.98 13.7Z"/>',
  sun:'<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M2 12h2m16 0h2M12 20v2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  list:'<path d="M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1"/>',
  tiles:'<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
  stack:'<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
  down:'<path d="m6 9 6 6 6-6"/>',left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',
  check:'<path d="m5 12 4.3 4.3L19 6.6"/>',x:'<path d="m6 6 12 12M18 6 6 18"/>',
  shuffle:'<path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3.5-1.3 5-3.5M14 9.5Q16 6 18 6h3m-3-3 3 3-3 3"/>',
  focus:'<path d="M3 9V5a2 2 0 0 1 2-2h4m6 0h4a2 2 0 0 1 2 2v4m0 6v4a2 2 0 0 1-2 2h-4m-6 0H5a2 2 0 0 1-2-2v-4"/>',
  exit:'<path d="M9 3v6H3m12-6v6h6M9 21v-6H3" transform="translate(0 0)"/><path d="M15 21v-6h6"/>',
  flag:'<path d="M5 21V4c5-5 9 4 15-1v11c-6 5-10-4-15 1"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="3.5"/>',play:'<path d="M6 4v16l13-8Z" fill="currentColor"/>',
  keyboard:'<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M6 9h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M6 12h.1m3.9 0h.1m3.9 0h.1m3.9 0h.1M9 15h6"/>',
  import:'<path d="M12 3v12m-5-5 5 5 5-5M4 14v4q0 3 3 3h10q3 0 3-3v-4"/>',
  export:'<path d="M12 15V3M7 8l5-5 5 5M5 10H4v8q0 3 3 3h10q3 0 3-3v-8h-1"/>',
  swap:'<path d="M3 8h17l-4-4M21 16H4l4 4"/>',
  edit:'<path d="m5 15 12-12 4 4L9 19l-6 2zM14 6l4 4"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  reset:'<path d="M3 11a9 9 0 1 1 2.2 7M3 5v6h6"/>',
  arrow:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
  trash:'<path d="M3 6h18M9 6V3h6v3m4 0-1 14H6L5 6m5 4v6m4-6v6"/>'
};
function icon(name,size=20,filled=false) {
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(filled?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
}
