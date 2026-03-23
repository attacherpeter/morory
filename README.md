# 🛡️ Morory مروري — Backend Setup

## الملفات

```
morory-backend/
├── server.js          ← نقطة البداية
├── db.js              ← اتصال PostgreSQL
├── app.js             ← ← ← ضع هذا بجانب HTML
├── .env.example       ← إعدادات قاعدة البيانات
├── middleware/
│   └── auth.js        ← التحقق من JWT
└── routes/
    ├── auth.js        ← تسجيل / دخول
    ├── users.js       ← بروفايل المستخدم
    ├── vehicles.js    ← السيارات
    ├── accidents.js   ← الحوادث
    ├── claims.js      ← التأمين
    └── notifications.js ← الإشعارات
```

---

## خطوات التشغيل

### 1. تجهيز قاعدة البيانات
```bash
psql -U postgres
CREATE DATABASE morory;
\c morory
\i morory_database.sql
```

### 2. تثبيت المكتبات
```bash
cd morory-backend
npm install
```

### 3. إعداد المتغيرات
```bash
cp .env.example .env
# عدّل .env وضع كلمة سر الـ PostgreSQL
```

### 4. تشغيل الـ Server
```bash
npm run dev       # للتطوير (مع nodemon)
npm start         # للإنتاج
```

Server يشتغل على: `http://localhost:3000`

---

## ربط HTML بالـ Backend

ضع ملف `app.js` في **نفس المجلد** مع `mororybes_fixed.html`

```
مجلدك/
├── mororybes_fixed.html
└── app.js                ← من داخل morory-backend/
```

---

## API Endpoints

| Method | Path | الوصف |
|--------|------|-------|
| POST | /auth/register | إنشاء حساب جديد |
| POST | /auth/login | تسجيل دخول |
| GET | /users/me | بيانات المستخدم |
| PUT | /users/me | تحديث البروفايل |
| GET | /vehicles | سياراتي |
| POST | /vehicles | إضافة سيارة |
| GET | /accidents | حوادثي |
| POST | /accidents | تسجيل حادث جديد |
| POST | /accidents/:id/photos | رفع صور الحادث |
| GET | /claims | مطالباتي |
| POST | /claims | تقديم مطالبة |
| GET | /notifications | الإشعارات |
| PATCH | /notifications/read-all | قراءة الكل |
