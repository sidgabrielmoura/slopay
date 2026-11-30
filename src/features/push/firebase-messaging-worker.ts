import { initializeApp } from "firebase/app";
import { getMessaging } from "firebase/messaging/sw";
import { firebaseWebPush, pushFirebaseAppName } from "./firebase-web-config";

if (firebaseWebPush) getMessaging(initializeApp(firebaseWebPush.options, pushFirebaseAppName));
