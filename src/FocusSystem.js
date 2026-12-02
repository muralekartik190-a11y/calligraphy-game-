import { Collision } from "./Collision.js";

const clamp = (value) => Math.max(0, Math.min(1, value));
const CLASS_RANK = { missed: 0, blurry: 1, clean: 2, perfect: 3 };

export class FocusSystem {
  evaluate(player, aperture, targets) {
    if (targets.length === 0) {
      return {
        target: null,
        classification: "missed",
        sharpness: 0,
        distance: 0,
        sizeRatio: 0,
        focusAccuracy: 0,
        valid: false,
        reason: "empty"
      };
    }

    return targets
      .map((target) => this.evaluateTarget(player, aperture, target))
      .sort((a, b) => CLASS_RANK[b.classification] - CLASS_RANK[a.classification] || b.sharpness - a.sharpness)[0];
  }

  evaluateTarget(player, aperture, target) {
    const collision = Collision.evaluate(player, aperture, target);
    const centerLimit = aperture.radius * 0.44;
    const centered = collision.distance <= centerLimit;
    const centerAccuracy = clamp(1 - collision.distance / centerLimit);
    const focusAccuracy = clamp(1 - collision.focusDelta / 0.2);
    const framingAccuracy = clamp(1 - Math.abs(collision.sizeRatio - 0.36) / 0.64);
    const sharpness = Math.round(
      (focusAccuracy * 0.6 + centerAccuracy * 0.25 + framingAccuracy * 0.15) * 100
    );

    let classification = "clean";
    let reason = "ready";
    if (!collision.fits) {
      classification = "missed";
      reason = "outside";
    } else if (!centered) {
      classification = "missed";
      reason = "off-center";
    } else if (focusAccuracy < 0.68 || sharpness < 70) {
      classification = "blurry";
      reason = "focus";
    } else if (
      sharpness >= 94 &&
      collision.focusDelta <= 0.025 &&
      collision.distance <= aperture.radius * 0.08
    ) {
      classification = "perfect";
    }

    return {
      target,
      ...collision,
      centerAccuracy,
      focusAccuracy,
      framingAccuracy,
      sharpness,
      classification,
      valid: classification === "clean" || classification === "perfect",
      reason
    };
  }

  describe(result) {
    if (result.reason === "empty") return "NO SILHOUETTES IN THE STUDIO";
    if (result.reason === "outside") return "BRING THE SILHOUETTE INTO THE IRIS";
    if (result.reason === "off-center") return "CENTER THE SILHOUETTE";
    if (result.reason === "focus") return "REFINE OPTICAL FOCUS";
    if (result.classification === "perfect") return "PERFECT ALIGNMENT";
    return "CLEAN FOCUS · CAPTURE READY";
  }
}
