import { alignmentSampleGap, alignmentTime, advanceFaceHold, faceAlignment, projectFace, type FaceHold, type FacePosition } from "./liveness-alignment";
import { frameLimit } from "./opening-liveness";

const sampleInterval = 100;
const frontalFrameCount = 4;
const photoInterval = 330;
const modelUrl = "/models/liveness/blazeface/model.json";

const messages = {
  find: "Posicione seu rosto dentro da guia.",
  multiple: "Mantenha apenas um rosto na câmera.",
  closer: "Aproxime o rosto da câmera.",
  farther: "Afaste um pouco o rosto da câmera.",
  center: "Centralize o rosto na guia.",
  front: "Olhe de frente para a câmera.",
  still: "Mantenha o rosto dentro da guia por dois segundos.",
};

export type LivenessFramingStatus = { message: string; progress?: number };

async function loadFaceDetector() {
  const [tf, blazeface] = await Promise.all([
    import("@tensorflow/tfjs-core"),
    import("@tensorflow-models/blazeface"),
    import("@tensorflow/tfjs-backend-cpu"),
    import("@tensorflow/tfjs-backend-webgl"),
  ]);
  await tf.ready();
  const model = await blazeface.load({ modelUrl, maxFaces: 2 });
  try {
    const warmup = tf.zeros<import("@tensorflow/tfjs-core").Rank.R3>([128, 128, 3]);
    try {
      await model.estimateFaces(warmup);
    } catch (error) {
      if (tf.getBackend() === "cpu" || !await tf.setBackend("cpu")) throw error;
      await model.estimateFaces(warmup);
    } finally {
      warmup.dispose();
    }
    return model;
  } catch (error) {
    model.dispose();
    throw error;
  }
}

export function livenessFrameBuffer(source: HTMLVideoElement) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 480 / Math.max(source.videoWidth, source.videoHeight));
  canvas.width = Math.round(source.videoWidth * scale);
  canvas.height = Math.round(source.videoHeight * scale);
  const drawing = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
  if (!drawing || !canvas.width || !canvas.height) throw new Error("Não foi possível preparar a captura neste navegador.");
  return {
    canvas,
    draw: () => drawing.drawImage(source, 0, 0, canvas.width, canvas.height),
    jpeg() {
      let image = canvas.toDataURL("image/jpeg", 0.72).split(",")[1] ?? "";
      if (image.length > frameLimit) image = canvas.toDataURL("image/jpeg", 0.48).split(",")[1] ?? "";
      if (!image || image.length > frameLimit) throw new Error("Não foi possível preparar a imagem. Tente em outro aparelho.");
      return image;
    },
    clear() { canvas.width = 0; canvas.height = 0; },
  };
}

function facesForward(landmarks: number[][] | undefined) {
  const [rightEye, leftEye, nose] = landmarks ?? [];
  if (!rightEye || !leftEye || !nose) return false;
  const dx = leftEye[0] - rightEye[0];
  const dy = leftEye[1] - rightEye[1];
  const distanceSquared = dx * dx + dy * dy;
  const offset = ((nose[0] - (rightEye[0] + leftEye[0]) / 2) * dx + (nose[1] - (rightEye[1] + leftEye[1]) / 2) * dy) / distanceSquared;
  return distanceSquared > 0 && Math.abs(offset) <= 0.22;
}

export async function collectFrontalFrames(source: HTMLVideoElement, guide: HTMLElement, deadline: number,
  signal: AbortSignal, update: (status: LivenessFramingStatus) => void) {
  if (Date.now() >= deadline) throw new Error("A sessão expirou. Gere uma nova captura.");
  let engine: Awaited<ReturnType<typeof loadFaceDetector>>;
  try {
    engine = await loadFaceDetector();
  } catch {
    throw new Error("Não foi possível carregar o detector facial. Tente abrir a câmera novamente.");
  }
  let buffer: ReturnType<typeof livenessFrameBuffer> | undefined;
  let hold: FaceHold | undefined;
  const frames: string[] = [];
  let lastPhoto = -Infinity;
  let lastVideoTime = -1;
  let watchdog: number | undefined;
  let view = "";

  function reset(message: string) {
    hold = undefined;
    lastPhoto = -Infinity;
    frames.length = 0;
    if (!signal.aborted) update({ message });
  }

  function trackFace(face: FacePosition | undefined, message: string, sampleTime: number, photo: () => string) {
    const previousStart = hold?.startedAt;
    hold = advanceFaceHold(hold, face, sampleTime);
    if (!hold) {
      reset(message);
      return;
    }
    if (hold.startedAt !== previousStart) {
      frames.length = 0;
      lastPhoto = -Infinity;
    }
    if (hold.interruptedAt === undefined) {
      if (hold.elapsed >= alignmentTime && frames.length >= frontalFrameCount - 1) {
        update({ message: messages.still, progress: 100 });
        return [...frames, photo()];
      }
      if (frames.length < frontalFrameCount - 1 && sampleTime - lastPhoto >= photoInterval) {
        frames.push(photo());
        lastPhoto = sampleTime;
      }
    }
    update({ message: messages.still, progress: Math.min(99, hold.elapsed / alignmentTime * 100) });
  }

  try {
    signal.throwIfAborted();
    buffer = livenessFrameBuffer(source);
    while (!signal.aborted) {
      if (Date.now() >= deadline) throw new Error("A sessão expirou. Gere uma nova captura.");
      if (source.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && source.currentTime !== lastVideoTime) {
        const sampleTime = performance.now();
        lastVideoTime = source.currentTime;
        window.clearTimeout(watchdog);
        watchdog = window.setTimeout(() => reset(messages.find), alignmentSampleGap);
        buffer.draw();
        const faces = await engine.estimateFaces(buffer.canvas, false, false).catch(() => {
          throw new Error("Não foi possível verificar o enquadramento. Tente abrir a câmera novamente.");
        });
        signal.throwIfAborted();
        if (performance.now() - sampleTime > alignmentSampleGap) {
          reset(messages.find);
        } else if (faces.length > 1) {
          reset(messages.multiple);
        } else if (!faces.length) {
          trackFace(undefined, messages.find, sampleTime, buffer.jpeg);
        } else {
          const [face] = faces;
          const [left, top] = face.topLeft as [number, number];
          const [right, bottom] = face.bottomRight as [number, number];
          const bounds = guide.getBoundingClientRect();
          const currentView = `${bounds.width}:${bounds.height}:${source.videoWidth}:${source.videoHeight}`;
          if (view !== currentView) reset(messages.find);
          if (view && view !== currentView) {
            buffer.clear();
            buffer = livenessFrameBuffer(source);
            view = currentView;
            continue;
          }
          view = currentView;
          const box = { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
          const position = projectFace(box, buffer.canvas, source.getBoundingClientRect(), bounds);
          const state = faceAlignment(position, box.width / buffer.canvas.width,
            facesForward(face.landmarks as number[][] | undefined), Boolean(hold));
          const result = state === "aligned"
            ? trackFace(position, messages.still, sampleTime, buffer.jpeg)
            : trackFace(undefined, messages[state], sampleTime, buffer.jpeg);
          if (result) return result;
        }
      }
      await new Promise<void>(resolve => window.setTimeout(resolve, sampleInterval));
    }
    signal.throwIfAborted();
    return [];
  } finally {
    window.clearTimeout(watchdog);
    frames.length = 0;
    buffer?.clear();
    engine.dispose();
  }
}
