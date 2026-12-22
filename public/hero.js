const checkpoints = [
  [552, 323],
  [649, 272],
  [754, 254],
  [819, 193],
  [934, 155],
  [1003, 61],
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

const route = checkpoints.slice(1).reduce((path, [x, y], i) => {
  const [prevX, prevY] = checkpoints[i];
  const third = (x - prevX) / 3;
  return path + ' C ' + (prevX + third) + ' ' + prevY + ', ' + (x - third) + ' ' + y + ', ' + x + ' ' + y;
}, 'M ' + checkpoints[0].join(' '));

function clamp(percent) {
  return Math.max(0, Math.min(100, percent));
}

function lastVisibleX(percent, thresholds) {
  if (percent === 0) return 0;
  if (percent === 100) return checkpoints.at(-1)[0] + 8;
  const index = thresholds.findIndex(value => percent < value);
  const previous = thresholds[index - 1] ?? 0;
  const fraction = (percent - previous) / (thresholds[index] - previous);
  const left = checkpoints[index][0];
  const right = checkpoints[index + 1][0];
  return left + (right - left) * fraction;
}

function terrain(percent, oldPercent, mobile, hidden, thresholds, labels) {
  const key = mobile ? 'mobile' : 'desktop';
  const geometry = mobile ? '520 0 680 340' : '0 0 1200 340';
  const points = checkpoints.slice(1).map(([x, y], i) => {
    const reached = percent >= thresholds[i];
    const point = reached
      ? '<circle r="13" class="route-complete"/><path d="m-5 0 4 4 7-8" class="route-check"/>'
      : '<circle r="8" class="route-point"/><circle r="2.7" class="route-center"/>';
    const label = mobile ? '' :
      '<rect x="-22" y="17" width="44" height="24" rx="12" class="route-label-bg"/>' +
      '<text y="29" class="route-label">' + labels[i] + '</text>';
    const scale = mobile ? ' scale(1.35)' : '';
    return '<g transform="translate(' + x + ' ' + y + ')' + scale + '">' + point + label + '</g>';
  }).join('');
  const reveal = oldPercent != null && oldPercent < percent;
  const animation = reveal ? ' data-hero-reveal="' + lastVisibleX(oldPercent, thresholds) + '"' : '';
  const gradients = mobile ? '<linearGradient id="route-sky" x2="0" y2="1"><stop stop-color="#ECF5FF"/><stop offset="1" stop-color="#ECF5FF" stop-opacity="0"/></linearGradient>' : '';
  const sky = mobile ? '<rect x="520" y="0" width="680" height="100" fill="url(#route-sky)"/>' : '';
  const flagScale = mobile ? ' scale(1.3)' : '';
  const flag = '<g transform="translate(1003 61)' + flagScale + '">' +
    '<path d="M0-1V-35" class="route-pole"/><path d="M0-35l25 7-25 8z" class="route-flag"/></g>';
  const visual = hidden ? '' :
    '<g stroke-linecap="round">' +
      '<path d="' + route + '" class="route-pending-underlay"/>' +
      '<path d="' + route + '" class="route-pending"/>' +
      '<g clip-path="url(#route-paid-' + key + ')">' +
        '<path d="' + route + '" class="route-paid-underlay"/>' +
        '<path d="' + route + '" class="route-paid"/>' +
      '</g>' +
      flag +
      points +
    '</g>';
  return '<svg class="hero-art hero-art-' + key + '" viewBox="' + geometry + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
    '<defs>' + gradients + '<clipPath id="route-paid-' + key + '">' +
      '<rect y="0" height="340" width="' + lastVisibleX(percent, thresholds) + '"' + animation + '/>' +
    '</clipPath></defs>' +
    '<image href="/assets/ridge.png" x="0" y="0" width="1200" height="340" preserveAspectRatio="none"/>' +
    sky + visual + '</svg>';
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
  const progress = thresholds.map((end, i) => {
    const beginning = thresholds[i - 1] ?? 0;
    const part = clamp((percent - beginning) * 100 / (end - beginning));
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
      [{ width: rect.dataset.heroReveal + 'px' }, { width: rect.getAttribute('width') + 'px' }],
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
