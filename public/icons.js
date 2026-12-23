const paths = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>',
  moon: '<path d="M20.7 14.6A9 9 0 0 1 9.4 3.3 9 9 0 1 0 20.7 14.6Z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/>',
  money: '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M21.5 10h-6a2 2 0 0 0 0 4h6"/>',
  sport: '<path d="m6 18 12-12M3 16l5 5M4 13l7 7M13 4l7 7M16 3l5 5"/>',
  journal: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18m3-13h6"/>',
  work: '<path d="M3 7V5h6l3 3h9v12H3zm0 4h18"/>',
  win: '<path d="M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 3v6m-5 0h10"/>',
  eye: '<path d="M2 12c2.6-4 6-6 10-6s7.4 2 10 6c-2.6 4-6 6-10 6s-7.4-2-10-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  'eye-off': '<path d="m3 3 18 18M10.5 6.1l1.5-.1c4 0 7.4 2 10 6a18 18 0 0 1-3.1 3.5M6.3 7.8A18 18 0 0 0 2 12c2.6 4 6 6 10 6 1.5 0 3-.3 4.3-.9M9.6 11a2.6 2.6 0 0 0 3.4 3.4"/>',
  settings: '<path d="M3 7h10m5 0h3M3 17h3m5 0h10"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h1m3 0h1m3 0h1"/>',
  note: '<path d="M5 3h14v14l-4 4H5zm10 18v-4h4M8 8h8m-8 4h8"/>',
  trash: '<path d="M4 6h16M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7"/>',
  tasks: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7.5 12 3 3 6-6"/>',
};

export function icon(name) {
  const shape = Object.hasOwn(paths, name) ? paths[name] : '';
  return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + shape + '</svg>';
}
