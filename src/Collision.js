export class Collision {
  static evaluate(player, aperture, target) {
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const distance = Math.hypot(dx, dy);
    const fits = distance + target.radius <= aperture.radius;
    const focusDelta = Math.abs(aperture.focus - target.focus);
    const focused = focusDelta <= 0.16;
    return {
      distance,
      fits,
      focused,
      aligned: fits && focused,
      focusDelta
    };
  }
}
