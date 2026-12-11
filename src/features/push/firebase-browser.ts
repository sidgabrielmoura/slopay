import { firebaseWebPush, pushFirebaseAppName } from "./firebase-web-config";

const pushWorkerScope = "/firebase-cloud-messaging-push-scope";

export async function showForegroundPush(eventKey: string, title: string, body: string, path: "/admin" | "/") {
  const registration = await navigator.serviceWorker.getRegistration(pushWorkerScope);
  if (!registration?.active) throw new Error("A notificação ainda não pode ser exibida.");
  const show = async () => {
    if ((await registration.getNotifications({ tag: eventKey })).length) return;
    await registration.showNotification(title, {
      body, tag: eventKey, icon: "/brand/app-192.png", data: { slopayForegroundPath: path },
    });
  };
  if (navigator.locks) await navigator.locks.request(`slopay:push:${eventKey}`, show);
  else await show();
}

export function pushBrowserState() {
  const appleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone ||
    window.matchMedia("(display-mode: standalone)").matches;
  if (appleMobile && !standalone) return "install" as const;
  if (!window.isSecureContext || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return "unsupported" as const;
  }
  return Notification.permission === "denied" ? "blocked" as const
    : Notification.permission === "granted" ? "permitted" as const : "prompt" as const;
}

export function browserPushDevice(create = false) {
  if (!firebaseWebPush) return undefined;
  const key = "slopay:push-device:" + firebaseWebPush.options.projectId;
  const stored = localStorage.getItem(key);
  if (stored && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(stored)) return stored;
  if (!create) return undefined;
  const id = crypto.randomUUID();
  localStorage.setItem(key, id);
  return id;
}

export async function firebaseMessaging() {
  if (!firebaseWebPush) throw new Error("Notificações push indisponíveis.");
  const [apps, sdk] = await Promise.all([import("firebase/app"), import("firebase/messaging")]);
  if (!await sdk.isSupported()) throw new Error("Este navegador não oferece suporte às notificações.");
  const app = apps.getApps().find(item => item.name === pushFirebaseAppName) ??
    apps.initializeApp(firebaseWebPush.options, pushFirebaseAppName);
  return { sdk, messaging: sdk.getMessaging(app), vapidKey: firebaseWebPush.vapidKey };
}

export async function registerPushInstallation() {
  const { sdk, messaging, vapidKey } = await firebaseMessaging();
  let stop: (() => void) | undefined;
  let timer: number | undefined;
  const result = new Promise<string>((resolve, reject) => {
    stop = sdk.onRegistered(messaging, id => resolve(id));
    timer = window.setTimeout(() => reject(new Error("O registro deste dispositivo demorou demais.")), 20_000);
  });
  try {
    const [, installationId] = await Promise.all([sdk.register(messaging, { vapidKey }), result]);
    return installationId;
  } finally {
    window.clearTimeout(timer);
    stop?.();
  }
}
