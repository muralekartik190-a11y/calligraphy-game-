export class Collision {
  static evaluate(player, aperture, target) {
    const distance = Math.hypot(target.x - player.x, target.y - player.y);
    const farthestPoint = target.farthestCapturePointDistance(player.x, player.y);
    return {
      distance,
      sizeRatio: target.boundingRadius / aperture.radius,
      fits: farthestPoint <= aperture.radius,
      focusDelta: Math.abs(aperture.focus - target.focus)
    };
  }
}
