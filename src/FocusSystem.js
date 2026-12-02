import { Collision } from "./Collision.js";

const clamp = (value) => Math.max(0, Math.min(1, value));
const CLASS_RANK = { missed: 0, blurry: 1, clean: 2, perfect: 3 };

export class FocusSystem {
  evaluate(player, aperture, targets, activeSpills = []) {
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

    let best = null;
    for (const target of targets) {
      const result = this.evaluateTarget(player, aperture, target, activeSpills);
      if (!best ||
        CLASS_RANK[result.classification] > CLASS_RANK[best.classification] ||
        (CLASS_RANK[result.classification] === CLASS_RANK[best.classification] && result.sharpness > best.sharpness)) {
        best = result;
      }
    }
    return best;
  }

  evaluateTarget(player, aperture, target, activeSpills) {
    const collision = Collision.evaluate(player, aperture, target);
    let inked = false;
    let playerInInk = false;
    for (const spill of activeSpills) {
      if (Math.hypot(target.x - spill.x, target.y - spill.y) < spill.radius + target.boundingRadius) inked = true;
      if (Math.hypot(player.x - spill.x, player.y - spill.y) < spill.radius + 18) playerInInk = true;
      if (inked && playerInInk) break;
    }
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
    if (inked || playerInInk) {
      classification = "missed";
      reason = "ink";
    } else if (!collision.fits) {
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
      reason,
      interferedByInk: inked || playerInInk
    };
  }

  describe(result) {
    if (result.reason === "empty") return "NO SILHOUETTES IN THE STUDIO";
    if (result.reason === "outside") return "BRING THE SILHOUETTE INTO THE IRIS";
    if (result.reason === "off-center") return "CENTER THE SILHOUETTE";
    if (result.reason === "focus") return "REFINE OPTICAL FOCUS";
    if (result.reason === "ink") return "INK COVERS THE CAPTURE ROUTE";
    if (result.classification === "perfect") return "PERFECT ALIGNMENT";
    return "CLEAN FOCUS · CAPTURE READY";
  }
}
