/**
 * FCM Push Notifications Scaffolding (INACTIVE / STUB — Ready for Android Capacitor Activation)
 *
 * هذا الملف مُجهَّز كبنية مستقبلية لإشعارات الدفع (Push Notifications) عند تحويل التطبيق
 * إلى تطبيق أندرويد عبر Capacitor، وهو غير مُفعَّل حالياً ولا يطلب أذونات Push في الويب.
 *
 * خطوات التفعيل لاحقاً عند بناء نسخة Capacitor Android:
 * 1) تثبيت الحزمة الرسمية:
 *    npm install @capacitor-firebase/messaging
 *    npx cap sync android
 * 2) وضع ملف `google-services.json` داخل `android/app/`.
 * 3) إنشاء مجموعة `fcmTokens/{uid}` في Firestore مع قواعد أمان تسمح لكل مستخدم
 *    بحفظ/تحديث الـ token الخاص به فقط.
 * 4) نشر Cloud Function (على خطة Blaze) تستمع لإنشاء مستند في `notifications/{notifId}`
 *    وترسل إشعار FCM للأدمن أو للعامل المستهدف عبر Firebase Admin SDK.
 * 5) استبدال الدوال الوهمية أدناه باستدعاء `FirebaseMessaging.requestPermissions()`
 *    و `FirebaseMessaging.getToken()`.
 */

export interface FcmRegistrationResult {
  supported: boolean;
  permissionGranted: boolean;
  token: string | null;
  reason: string;
}

export interface FcmServiceAdapter {
  isPushSupported(): boolean;
  registerDeviceToken(uid: string): Promise<FcmRegistrationResult>;
  unregisterDeviceToken(uid: string): Promise<void>;
}

/**
 * Stub adapter kept intentionally inactive in Phase 6 PWA build.
 */
export const fcmServiceStub: FcmServiceAdapter = {
  isPushSupported(): boolean {
    return false;
  },

  async registerDeviceToken(_uid: string): Promise<FcmRegistrationResult> {
    return {
      supported: false,
      permissionGranted: false,
      token: null,
      reason: 'FCM_CAPACITOR_STUB_INACTIVE',
    };
  },

  async unregisterDeviceToken(_uid: string): Promise<void> {
    // No-op until @capacitor-firebase/messaging is wired for Android.
  },
};
