// Feedback stacking: particles, floating combat text, rings and sparks.
export const particles = [];
export const floaters = [];

export function burst(x, y, color, n = 16, speed = 130, life = 0.55, size = 3) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.35 + Math.random() * 0.85);
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: life * (0.6 + Math.random() * 0.7), max: life, color, size: size * (0.6 + Math.random()) });
  }
}

export function ring(x, y, color) {
  particles.push({ ring: true, x, y, r: 8, life: 0.45, max: 0.45, color });
}

export function floatText(x, y, text, color = '#fff3d6', big = false) {
  floaters.push({ x, y, text, color, big, life: 1.15 });
}

export function updateFx(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    if (p.ring) p.r += 150 * dt;
    else { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life -= dt; f.y -= 42 * dt;
    if (f.life <= 0) floaters.splice(i, 1);
  }
}

export function drawFx(ctx) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.max);
    ctx.globalAlpha = a;
    if (p.ring) {
      ctx.strokeStyle = p.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const f of floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 1.6);
    ctx.font = `800 ${f.big ? 30 : 21}px Georgia, serif`;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,8,20,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
