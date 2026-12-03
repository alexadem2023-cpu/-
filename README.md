# نظام إدارة المقهى (Multi-Tenant Cafe Manager)

تطبيق ويب وتطبيق جوال لإدارة المقاهي (نقطة البيع، المخزون، الوصفات، الحضور عبر Wi-Fi، الرواتب، السلف، المصروفات، التقارير، وإغلاق الورديات) بنظام متعدد المقاهي مع عزل كامل للبيانات لكل مقهى، والعملة بالدينار التونسي (3 خانات عشرية).

---

## بناء Cloud Functions قبل النشر

يجب تثبيت الحزم وبناء شيفرة TypeScript داخل مجلد `functions` قبل تنفيذ نشر الدوال السحابية:

```bash
cd functions && npm install && npm run build
```

> ينفّذ `npm run build` الأمر `tsc` لإخراج الملفات الجاهزة داخل `functions/lib/`.

بعد إتمام البناء، يمكن نشر الدوال (أو القواعد والفهارس عند الحاجة):

```bash
firebase deploy --only functions
```

---

## إنشاء مقهى جديد

### 1) من شاشة المالك (الطريقة الموصى بها)

1. تأكد من وجود حساب المالك في **Firebase Authentication**، وإضافة معرّفه `uid` في Firestore داخل المجموعة `owners/{uid}` (يُنشأ يدوياً من Firebase Console فقط؛ الكتابة على `owners` ممنوعة من التطبيق).
2. افتح شاشة تسجيل الدخول واختر تبويب **«الدخول كمالك»** (`Owner Login`) ثم سجّل الدخول.
3. من شاشة **إدارة المقاهي** اضغط **«إنشاء مقهى جديد»** وأدخل:
   - **اسم المقهى** (`cafeName`).
   - **رمز المقهى** (`cafeCode`): حروف إنجليزية صغيرة وأرقام وشرطة `-` فقط، بطول `2` إلى `40` حرفاً، فريد، وغير محجوز (الرمزان `cafe-main` و`legacy` محجوزان).
   - **بيانات أدمن المقهى**: الاسم الكامل (حرفان على الأقل)، اسم المستخدم (`3–40` حرفاً)، كلمة المرور الأولية، ورقم الهاتف (اختياري).
4. ينشئ التطبيق تلقائياً:
   - حساب Firebase Auth للأدمن بالبريد الداخلي `username@{cafeCode}.cafe.local`.
   - مستندات Firestore المطلوبة: `cafes/{cafeId}`، و`cafeCodes/{cafeCode}`، و`admins/{adminUid}`، و`users/{adminUid}`، و`cafeSettings/{cafeId}` (مع `mockModeEnabled: false`)، وسجل `auditLog`.
5. **بعد الإنشاء**: سلّم بيانات الدخول (رمز المقهى، اسم المستخدم، وكلمة المرور الأولية) للأدمن، واطلب منه **تغيير كلمة المرور فوراً** من تبويب **الإعدادات** (قسم تغيير كلمة المرور، بحد أدنى 8 أحرف).

---

### 2) يدوياً عبر Firebase Console

عند إنشاء مقهى جديد يدوياً من لوحة تحكم Firebase، يلزم تجهيز العناصر التالية بدقة:

1. **Firebase Authentication**:
   - أنشئ حساب مستخدم (Email/Password) للأدمن بالبريد الداخلي:
     `{username}@{cafeCode}.cafe.local`
     *(مع اختيار `cafeCode` فريد بحروف إنجليزية صغيرة وأرقام وشرطة `-` فقط، وتجنّب `cafe-main` و`legacy`)*.
   - احتفظ بمعرّف المستخدم `adminUid`.

2. **Firestore Database** — أنشئ المستندات الخمسة التالية بنفس `cafeId` (مثل `cafe_{cafeCode}`) و`adminUid`:
   - **`cafes/{cafeId}`**:
     - `cafeId`, `cafeCode`, `name`, `currency: "TND"`, `paymentMethod: "cash_only"`, `status: "active"`, `isLegacyEmail: false`, `ownerUid: adminUid`, `createdAt`, `updatedAt`
   - **`cafeCodes/{cafeCode}`**:
     - `cafeCode`, `cafeId`, `status: "active"`, `isLegacyEmail: false`, `updatedAt`
   - **`admins/{adminUid}`**:
     - `uid: adminUid`, `cafeId`, `createdAt`
   - **`users/{adminUid}`**:
     - `uid: adminUid`, `cafeId`, `fullName` (حرفان على الأقل), `username`, `role: "admin"`, `phone`, `monthlySalary: 0`, `shiftId: ""`, `restDays: []`, `status: "active"`, `createdBy`, `createdAt`, `updatedAt`
   - **`cafeSettings/{cafeId}`**:
     - `cafeId`, `allowedNetworks: []`, `lateToleranceMinutes: 10`, `earlyLeaveToleranceMinutes: 10`, `mockModeEnabled: false`, `autoAttendanceDeductionEnabled: false`, `latePenaltyPerMinute: 0.05`, `absencePenaltyPerDay: 25`, `shiftClosingDiffThreshold: 5`, `updatedBy`, `updatedAt`

3. **الإعداد بعد التجهيز**:
   - سلّم بيانات الدخول للأدمن واطلب منه **تغيير كلمة المرور فوراً** من **الإعدادات ← تغيير كلمة المرور**.
   - يضيف الأدمن بعدها الورديات وشبكات Wi-Fi المعتمدة للمقهى من شاشة **الإعدادات**.

---

## المقهى الأول (`cafe_main`) وإضافته يدوياً من Console

تستمر حسابات المقهى الأول بالدخول عبر البريد الداخلي القديم `@cafe.local` دون تعديل بياناتها، ودون إنشاء أو تعديل تلقائي من الكود. عند إضافة مستندات المقهى الأول يدوياً من Firebase Console لتفعيل دعم تعدد المقاهي بالكامل:

1. **`cafes/cafe_main`**:
   - `cafeId`: `"cafe_main"`
   - `cafeCode`: `"cafe-main"`
   - `name`: اسم المقهى (نص من 1 إلى 100 حرف)
   - `currency`: `"TND"`
   - `paymentMethod`: `"cash_only"`
   - `status`: `"active"` (أو `"suspended"` عند الإيقاف)
   - `isLegacyEmail`: `true`
   - `ownerUid`: معرّف `uid` لأدمن المقهى الأول
   - `createdAt`: Timestamp
   - `updatedAt`: Timestamp

2. **`cafeCodes/cafe-main`**:
   - `cafeCode`: `"cafe-main"`
   - `cafeId`: `"cafe_main"`
   - `status`: `"active"` (أو `"suspended"` عند الإيقاف)
   - `isLegacyEmail`: `true`
   - `updatedAt`: Timestamp

---

## إعادة التهيئة من الصفر

إذا أردت مسح النظام وإعادة التأسيس من البداية (لإظهار شاشة التهيئة الأولى وإنشاء المقهى والمدير الأول من جديد)، يجب تنفيذ الخطوتين التاليتين معاً من **Firebase Console**:

1. **حذف المجموعات من Firestore Database**:
   احذف المجموعات الأساسية التالية بالكامل من وحدة تحكم Firestore:
   - `system` *(تحوي مستند `system/bootstrap`)*
   - `admins`
   - `users`
   - `cafes`
   - `cafeCodes`
   - `cafeSettings`
   *(وإذا أردت إزالة البيانات التشغيلية السابقة أيضاً، احذف باقي المجموعات مثل `owners` و`shifts` و`inventory` و`stockMovements` و`categories` و`products` و`counters` و`orders` و`cancelRequests` و`attendance` و`attendanceLocks` و`cashAdvances` و`advanceRequests` و`payrollSlips` و`expenseCategories` و`expenses` و`recurringExpenses` و`dailySummaries` و`shiftClosings` و`notifications` و`auditLog`).*

2. **حذف المستخدمين من Authentication**:
   افتح **Authentication ← Users** واحذف جميع حسابات المستخدمين المرتبطة.

> **تحذير مهم:** حذف المستخدمين من **Authentication** وحده **لا يكفي**؛ لأن بقاء مستند `system/bootstrap` أو مستندات `admins` و`users` و`cafes` و`cafeCodes` و`cafeSettings` في Firestore يمنع ظهور شاشة التهيئة الأولى، ويُبقي رموز المقاهي وحساباتها مسجَّلة في قاعدة البيانات مما يسبب تعارضاً أو يمنع إعادة التأسيس بشكل سليم.

---

## تعدد حسابات الأدمن وتسجيل الدخول بحساب جوجل (Google Sign-In)

يدعم التطبيق عدة حسابات أدمن للمقهى مع إدارة الدعوات والصلاحيات عبر **المدير الرئيسي** (`ownerUid` في مستند المقهى):

### 1) تفعيل مزوّد Google في Firebase Console
1. افتح مشروع Firebase ثم انتقل إلى **Authentication ← Sign-in method**.
2. اختر **Google** ثم فعّل الخيار (**Enable**)، وحدّد بريد الدعم الفني للمشروع، ثم احفظ (**Save**).

### 2) إضافة النطاقات المعتمدة (Authorized domains)
1. انتقل إلى **Authentication ← Settings ← Authorized domains**.
2. تأكد من إدراج النطاقات التالية حتى يعمل تسجيل الدخول بجوجل والربط بدون أخطاء:
   - نطاق الاستضافة الفعلي للتطبيق (مثل `ais-dev-yx7liqb532sisan3klv5po-299830810354.europe-west2.run.app` أو نطاق الإنتاج المخصص).
   - `localhost` (للتشغيل والتجربة محلياً).

### 3) إضافة أدمن جديد بالدعوة (من شاشة الإعدادات)
1. يدخل **المدير الرئيسي فقط** (`ownerUid` للمقهى) إلى **الإعدادات ← إدارة حسابات المدراء والدعوات (جوجل)**.
2. يكتب البريد الإلكتروني للمدعو **كما يظهر في حساب جوجل بالضبط** (تُحفظ الدعوة في `adminInvites/{email}` بأحرف صغيرة لمدة **6 أيام**).
3. يفتح المدعو شاشة تسجيل الدخول ويضغط **«الدخول بحساب جوجل (للمدراء)»** بنفس البريد المدعو ليتم تفعيل حسابه تلقائياً وحذف الدعوة في عملية ذرية واحدة.
   - **ملاحظة:** حساب الأدمن المُفعَّل عبر الدعوة يدخل بحساب جوجل فقط **ولا يملك كلمة مرور**، ولذلك لا يظهر له نموذج تغيير كلمة المرور في الإعدادات.
4. يستطيع المدير الرئيسي من القسم نفسه استعراض قائمة المدراء الحاليين وإيقاف أو إعادة تفعيل أي أدمن آخر، أو إلغاء أي دعوة معلقة.

### 4) ربط حساب جوجل بأدمن حالي
1. يستطيع أي أدمن حالي (بما في ذلك المدير الرئيسي المُنشأ بالبريد الداخلي وكلمة المرور) الدخول لحسابه ثم فتح **الإعدادات ← ربط حساب جوجل**.
2. يضغط **«ربط حساب جوجل»** ويسجّل الدخول بحسابه ليتمكن لاحقاً من الدخول عبر زر جوجل مباشرة.
   - *(لا يمكن فك ارتباط جوجل إذا كان هو وسيلة الدخول الوحيدة للحساب).*

### 5) تغيير `ownerUid` يدوياً عند فقدان الوصول
إذا فقد المدير الرئيسي إمكانية الوصول لحسابه وتعيّن نقل صلاحية **المدير الرئيسي** إلى أدمن آخر:
1. افتح **Firebase Console ← Firestore Database**.
2. انتقل إلى المستند `cafes/cafe_main` (أو مستند المقهى المعني).
3. عدّل قيمة الحقل **`ownerUid`** إلى معرّف `uid` الخاص بالأدمن البديل (والتأكد من وجوده في `admins/{uid}` و`users/{uid}` بحالة `active` ودور `admin`).
4. في حال الحاجة لإعادة التأسيس من الصفر، احذف أيضاً المجموعة `adminInvites` مع المجموعات المذكورة في قسم إعادة التهيئة أعلاه.


