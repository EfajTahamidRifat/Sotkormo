// Draws a 1080x1350 progress card on a canvas and opens the share sheet.
// Nothing is shared unless the user taps Share.
import { dayKey, lastNDays } from '../core/date.js';
import { currentStreak } from '../core/stats.js';
import { sharePng } from '../platform/native.js';

export async function renderProgressCard(ctx) {
  const week = lastNDays(7);
  const act = await ctx.repo.activityByDay(week[0], dayKey());
  const sum = (k) => week.reduce((a, d) => a + (act[d]?.[k] || 0), 0);
  const streak = currentStreak(await ctx.repo.activeDays());
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const font = (w, s) => `${w} ${s}px "Noto Sans Bengali", "Hind Siliguri", system-ui, sans-serif`;

  const grad = g.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#0F6B4F'); grad.addColorStop(1, '#08392A');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  // simple geometric pattern
  g.strokeStyle = 'rgba(201,162,39,0.18)'; g.lineWidth = 3;
  for (let i = -2; i < 8; i++) for (let j = -2; j < 10; j++) {
    const x = i * 180 + (j % 2) * 90, y = j * 160;
    g.beginPath(); g.arc(x, y, 70, 0, Math.PI * 2); g.stroke();
  }
  g.textAlign = 'center'; g.fillStyle = '#F5E7B8';
  g.font = font(700, 96); g.fillText('সৎকর্ম', W / 2, 200);
  g.font = font(500, 40); g.fillStyle = '#ffffff'; g.fillText('SHOTKORMO', W / 2, 260);
  g.font = font(400, 44); g.fillStyle = '#E8F3EE'; g.fillText(ctx.t('share.week'), W / 2, 400);

  const tiles = [[ctx.n(sum('dhikr')), ctx.t('share.dhikr')], [ctx.n(sum('deeds')), ctx.t('share.deeds')], [ctx.n(streak), ctx.t('share.streak')]];
  tiles.forEach(([v, l], i) => {
    const y = 480 + i * 230;
    g.fillStyle = 'rgba(255,255,255,0.1)';
    roundRect(g, 140, y, W - 280, 190, 36); g.fill();
    g.fillStyle = '#F5E7B8'; g.font = font(700, 100); g.fillText(v, W / 2, y + 115);
    g.fillStyle = '#ffffff'; g.font = font(400, 40); g.fillText(l, W / 2, y + 168);
  });
  g.fillStyle = '#F5E7B8'; g.font = font(500, 46); g.fillText('প্রতিদিন একটু ভালো কাজ।', W / 2, 1220);
  g.fillStyle = 'rgba(255,255,255,0.7)'; g.font = font(400, 30); g.fillText('thecodebros.xyz', W / 2, 1290);
  return c;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export async function shareProgressCard(ctx) {
  const canvas = await renderProgressCard(ctx);
  const base64 = canvas.toDataURL('image/png').split(',')[1];
  await sharePng(base64, `shotkormo-${dayKey()}.png`, ctx.t('share.title'), `${ctx.t('app.name')} — ${ctx.t('app.tagline')}`);
}
