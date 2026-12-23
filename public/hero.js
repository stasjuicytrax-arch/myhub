// The trail follows the snow line of the Matterhorn in the 1200 × 380 crop.
const stages = [
  { x: 776, y: 322, label: [-46, -3], path: 'M705 383 C728 353 779 368 765 345 Q754 329 776 322' },
  { x: 862, y: 274, label: [46, 0], path: 'M776 322 C795 312 840 323 822 301 S848 288 862 274' },
  { x: 834, y: 210, label: [-45, -2], path: 'M862 274 C878 255 813 254 847 239 S817 226 834 210' },
  { x: 917, y: 152, label: [42, 0], path: 'M834 210 C856 194 910 204 892 183 S909 168 917 152' },
  { x: 895, y: 70, label: [43, 0], path: 'M917 152 C933 124 883 139 903 116 S901 89 895 70' },
];
const shortMonths = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];
const currency = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  trailingZeroDisplay: 'stripIfInteger',
});
const numbers = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const monthName = new Intl.DateTimeFormat('ru-RU', { month: 'long', timeZone: 'UTC' });
const shortDate = new Intl.DateTimeFormat('ru-RU', { month: 'long', day: 'numeric', timeZone: 'UTC' });

function escape(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

function clamp(percent) {
  return Math.max(0, Math.min(100, percent));
}

function fractionAt(percent, index, thresholds) {
  const prior = thresholds[index - 1] ?? 0;
  return clamp((percent - prior) * 100 / (thresholds[index] - prior));
}

function terrain(percent, oldPercent, mobile, hidden, thresholds, labels) {
  const geometry = mobile ? '510 0 690 380' : '0 0 1200 380';
  const lines = stages.map(({path}, i) => {
    const part = fractionAt(percent, i, thresholds);
    const previous = oldPercent === null ? part : fractionAt(oldPercent, i, thresholds);
    const reveal = previous < part ? ' data-hero-reveal="' + (100 - previous) + '"' : '';
    return '<path class="route-shadow" d="' + path + '"/><path class="route-pending" d="' + path + '"/>' +
      (part ? '<path class="route-paid" pathLength="100" stroke-dasharray="100" stroke-dashoffset="' +
        (100 - part) + '" d="' + path + '"' + reveal + '/>' : '');
  }).join('');
  const points = stages.map(({x, y, label}, i) => {
    const reached = percent >= thresholds[i];
    const current = !reached && percent >= (thresholds[i - 1] || 0);
    const symbol = reached
      ? '<circle r="12" class="route-complete"/><path d="m-5 0 4 4 7-8" class="route-check"/>'
      : '<circle r="7" class="route-point"/><circle r="2.5" class="route-center"/>';
    const caption = mobile ? '' :
      '<g transform="translate(' + label.join(' ') + ')"><rect x="-24" y="-12" width="48" height="24" rx="12" class="route-label-bg"/>' +
      '<text class="route-label">' + labels[i] + '</text></g>';
    const active = current ? ' class="route-current"' : '';
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + (mobile ? 1.4 : 1) + ')"' + active + '>' +
      symbol + caption + '</g>';
  }).join('');
  const flag = '<g transform="translate(895 70)"><path d="M0 0V-40" class="route-pole"/>' +
    '<path d="M0-40q8-5 18-1t16-2l-5 10 5 7q-8 6-16 2t-18 1z" class="route-flag"/></g>';
  const fade = mobile ?
    '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="var(--hero)"/>' +
    '<stop offset="1" stop-color="var(--hero)" stop-opacity="0"/></linearGradient></defs>' +
    '<rect x="510" y="0" width="690" height="100" fill="url(#sky)"/>' : '';
  return '<svg class="hero-art hero-art-' + (mobile ? 'mobile' : 'desktop') +
    '" viewBox="' + geometry + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
    '<image href="./design/assets/summit.jpg" x="433" y="0" width="1006" height="658" class="summit"/>' + fade +
    (hidden ? '' : '<g stroke-linecap="round">' + lines + flag + points + '</g>') + '</svg>';
}

export function hero(summary, month, hidden, nextGoal, oldPercent = null) {
  const { debt, paid, reserve, planned, closedOn } = summary;
  const { start, deadline, plan: installments } = summary;
  const percent = clamp(summary.percent);
  const amount = value => hidden ? '••••' : currency.format(value / 100);
  const date = value => shortDate.format(new Date(value + 'T12:00:00Z'));
  const closed = debt === 0 && closedOn;
  const heading = closed ? 'Долг погашен' : 'Осталось погасить';
  const dateLabel = closed ? date(closedOn) : 'до ' + date(deadline);
  const fraction = numbers.format(paid / 100) + ' из ' + currency.format((debt + paid) / 100);
  const monthLabel = monthName.format(new Date(month + '-01T12:00:00Z'));
  const neutralThresholds = [20, 40, 60, 80, 100];
  const usesMonths = installments.length === 5;
  const thresholds = usesMonths
    ? installments.map((_, i) => installments.slice(0, i + 1).reduce((sum, amount) => sum + amount, 0) * 100 / (debt + paid))
    : neutralThresholds;
  const startIndex = Number(start.slice(5, 7)) - 1;
  const labels = usesMonths
    ? thresholds.map((_, i) => shortMonths[(startIndex + i) % 12])
    : thresholds.map(value => value + '%');
  const progress = thresholds.map((_, i) => {
    const part = fractionAt(percent, i, thresholds);
    return '<span><i style="width:' + part + '%"></i></span>';
  }).join('');
  const scale = hidden
    ? '<div class="hero-scale hero-scale-hidden" aria-hidden="true">' + '<span></span>'.repeat(5) + '</div>'
    : '<div class="hero-row hero-progress-label"><span>' + fraction + '</span><strong>' +
      numbers.format(percent) + '%</strong></div>' +
      '<div class="hero-scale" role="progressbar" aria-label="Долг погашен" aria-valuenow="' +
      percent + '" aria-valuetext="' + fraction + '">' + progress + '</div>';
  let due = '';
  if (!hidden && !closed && planned > 0 && summary.due > planned) {
    due = 'До конца месяца внести ' + amount(summary.due);
  } else if (!hidden && !closed && month > deadline.slice(0, 7) && summary.due > 0) {
    due = 'Осталось по плану ' + amount(summary.due);
  }
  const plan = closed
    ? nextGoal ? '<strong>Следующая цель</strong><span>' + escape(nextGoal) + '</span>'
      : '<button type="button" class="text-button hero-next" data-action="settings">Выбрать следующую цель</button>'
    : (planned > 0
      ? '<strong>План на ' + monthLabel + ' <span>' + amount(planned) + '</span></strong>'
      : month < start ? '<strong>Старт ' + date(start + '-01') + '</strong>' : '<strong>Срок плана истёк</strong>') +
      '<span>Отложено ' + amount(reserve) + '</span>' +
      (due ? '<span class="hero-due">' + due + '</span>' : '');
  const precise = !hidden && (debt % 100 !== 0 || debt >= 100000000);
  return '<section class="hero' + (due ? ' has-due' : '') + '" aria-labelledby="hero-title">' +
    terrain(hidden ? 0 : percent, hidden ? null : oldPercent, false, hidden, thresholds, labels) +
    terrain(hidden ? 0 : percent, hidden ? null : oldPercent, true, hidden, thresholds, labels) +
    '<div class="hero-content"><div class="hero-row hero-top">' +
    '<h2 id="hero-title">' + heading + '</h2><span>' + dateLabel + '</span></div>' +
    '<p class="hero-amount' + (precise ? ' hero-amount-precise' : '') + '">' + amount(debt) + '</p>' +
    scale + '<div class="hero-plan">' + plan + '</div></div></section>';
}

export function animateHero(root = document) {
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const rect of root.querySelectorAll('[data-hero-reveal]')) {
    const art = rect.closest('svg');
    const bounds = art.getBoundingClientRect();
    if (!bounds.height || bounds.top >= innerHeight || bounds.bottom <= 0) continue;
    const animation = rect.animate(
      [{ strokeDashoffset: rect.dataset.heroReveal }, { strokeDashoffset: rect.getAttribute('stroke-dashoffset') }],
      { duration: 480, easing: 'cubic-bezier(.16,1,.3,1)' },
    );
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) animation.cancel();
    });
    const onVisibility = () => {
      if (document.hidden) animation.cancel();
    };
    const cleanup = () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
    observer.observe(art);
    document.addEventListener('visibilitychange', onVisibility);
    animation.finished.then(cleanup, cleanup);
    delete rect.dataset.heroReveal;
  }
}
