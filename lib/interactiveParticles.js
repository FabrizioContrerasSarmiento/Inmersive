// Spring particles in CSS pixels. Shared by fog, ash and mirror dust.
export function stepParticle(particle, pointer, dt, radius, reduced = false) {
  const dx = (reduced ? particle.homeX : particle.x) - pointer.x, dy = (reduced ? particle.homeY : particle.y) - pointer.y;
  const distance = Math.hypot(dx, dy);
  const strength = pointer.active && distance < radius ? (1 - distance / radius) * 950 : 0;
  const directionX = distance > .1 ? dx / distance : 1;
  const directionY = distance > .1 ? dy / distance : 0;
  if (reduced) {
    particle.x = particle.homeX + directionX * strength * .1;
    particle.y = particle.homeY + directionY * strength * .1;
    return;
  }
  particle.vx += ((particle.homeX - particle.x) * 5 + directionX * strength) * dt;
  particle.vy += ((particle.homeY - particle.y) * 5 + directionY * strength) * dt;
  const damping = Math.exp(-4 * dt);
  particle.vx *= damping; particle.vy *= damping;
  particle.x += particle.vx * dt; particle.y += particle.vy * dt;
}
