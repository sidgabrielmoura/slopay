/// <reference lib="webworker" />

import { initializeApp } from "firebase/app";
import { getMessaging } from "firebase/messaging/sw";
import { firebaseWebPush, pushFirebaseAppName } from "./firebase-web-config";

const worker = globalThis as unknown as ServiceWorkerGlobalScope;

worker.addEventListener("notificationclick", event => {
  const path: unknown = event.notification.data?.slopayForegroundPath;
  if (path !== "/admin" && path !== "/") return;
  event.notification.close();
  const destination = new URL(path, worker.location.origin).href;
  event.waitUntil((async () => {
    const windows = await worker.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find(client => client.url === destination);
    if (existing) await existing.focus();
    else await worker.clients.openWindow(destination);
  })());
});

if (firebaseWebPush) getMessaging(initializeApp(firebaseWebPush.options, pushFirebaseAppName));
