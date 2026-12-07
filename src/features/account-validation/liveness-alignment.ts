export type FacePosition = { x: number; y: number; width: number; height: number };
type Dimensions = { width: number; height: number };

export const alignmentTime = 2000;
export const alignmentSampleGap = 650;
const alignmentCorrectionTime = 250;

export function projectFace(face: FacePosition, frame: Dimensions, preview: DOMRectReadOnly, guide: DOMRectReadOnly): FacePosition {
  const scale = Math.max(preview.width / frame.width, preview.height / frame.height);
  const centerX = preview.left + preview.width / 2 - (face.x - frame.width / 2) * scale;
  const centerY = preview.top + preview.height / 2 + (face.y - frame.height / 2) * scale;
  return {
    x: (centerX - guide.left) / guide.width,
    y: (centerY - guide.top) / guide.height,
    width: face.width * scale / guide.width,
    height: face.height * scale / guide.height,
  };
}

export function faceAlignment(face: FacePosition, frameWidthRatio: number, frontal: boolean, holding = false) {
  const margin = holding ? 0.04 : 0;
  if (face.width > 1.12 + margin || face.height > 1.02 + margin || frameWidthRatio > 0.67 + margin / 2) return "farther";
  if (face.width < 0.48 - margin || face.height < 0.38 - margin || frameWidthRatio < 0.24 - margin / 4) return "closer";
  if (Math.abs(face.x - 0.5) > 0.17 + margin || Math.abs(face.y - 0.5) > 0.17 + margin) return "center";
  return frontal ? "aligned" : "front";
}

export type FaceHold = {
  face: FacePosition;
  startedAt: number;
  checkedAt: number;
  elapsed: number;
  interruptedAt?: number;
};

export function advanceFaceHold(hold: FaceHold | undefined, face: FacePosition | undefined, now: number): FaceHold | undefined {
  if (!hold || now - hold.checkedAt > alignmentSampleGap) {
    return face && { face, startedAt: now, checkedAt: now, elapsed: 0 };
  }

  const first = hold.face;
  const moved = !face || Math.hypot(face.x - first.x, face.y - first.y) > 0.14 ||
    Math.abs(face.width - first.width) > first.width * 0.22 || Math.abs(face.height - first.height) > first.height * 0.22;
  if (hold.interruptedAt !== undefined && now - hold.interruptedAt >= alignmentCorrectionTime) return undefined;
  if (moved) return { ...hold, checkedAt: now, interruptedAt: hold.interruptedAt ?? now };

  return {
    ...hold, checkedAt: now, interruptedAt: undefined,
    elapsed: hold.elapsed + (hold.interruptedAt === undefined ? now - hold.checkedAt : 0),
  };
}
