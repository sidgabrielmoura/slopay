const apiKey = process.env.NEXT_PUBLIC_FIREBASE_PUSH_API_KEY?.trim();
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PUSH_PROJECT_ID?.trim();
const appId = process.env.NEXT_PUBLIC_FIREBASE_PUSH_APP_ID?.trim();
const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_PUSH_VAPID_KEY?.trim();
const messagingSenderId = appId?.match(/^1:(\d+):web:[a-f\d]+$/)?.[1];

export const pushFirebaseAppName = "slopay-push";

export const firebaseWebPush = apiKey && projectId && appId && messagingSenderId && vapidKey &&
  /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId) && /^[A-Za-z0-9_-]{87}$/.test(vapidKey)
  ? { options: { apiKey, projectId, appId, messagingSenderId }, vapidKey }
  : null;
