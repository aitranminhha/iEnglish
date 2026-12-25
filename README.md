# iEnglish.edu.vn — Nền tảng Đào tạo & LMS Tiếng Anh

Thiết kế & Phát triển thuộc hệ sinh thái **NAHA Software Co.,Ltd**

- Hotline: **0877 952 666**
- Email: tuyensinh@ienglish.edu.vn
- Địa chỉ: 11 Nguyễn Thái Học, P. Tam Thắng, TP.HCM

## Công nghệ
- Frontend: React 19 + TypeScript + Vite 6 + Tailwind CSS v4
- Backend: Node.js 22 + Express 5 (`server.js`) — chấm điểm bài thi, phân quyền, quản trị
- Dữ liệu & Đăng nhập: Firebase Auth (Google Sign-In) + Cloud Firestore (DB `ienglish-db`)
- Hosting: Google Cloud Run (project `formal-shift-44flp`, region `asia-south1`)

## Cấu trúc
```
server.js                 API (Express) + phục vụ dist/
seedData.js               Dữ liệu mẫu (khoá học, bài viết, đề thi)
firestore.rules           Luật bảo mật Firestore
firebase-blueprint.json   Mô hình dữ liệu (9 collection)
src/
  App.tsx                 Điều hướng theo vai trò
  components/             PublicPortal, StudentDashboard, TeacherDashboard, AdminDashboard...
  lib/firebase.ts         Khởi tạo Firebase Web SDK
```

## Vai trò
- **ADMIN**: aitranminhha@gmail.com (tự động khi đăng nhập lần đầu)
- **TEACHER**: Admin cấp quyền trong trang quản trị
- **STUDENT**: mặc định cho tài khoản mới

## API chính
| Method | Endpoint | Mô tả |
|---|---|---|
| GET | `/api/health` | Kiểm tra sống |
| GET | `/api/public/catalog` | Khoá học, bài viết công khai |
| POST | `/api/consultations` | Đăng ký tư vấn |
| POST | `/api/auth/bootstrap` | Tạo hồ sơ người dùng & vai trò |
| GET | `/api/exams`, `/api/exams/:id` | Đề thi (đã ẩn đáp án) |
| POST | `/api/exams/:id/submit` | Nộp bài – server chấm điểm |
| POST | `/api/submissions` | Nộp bài tập / ghi âm Speaking |
| GET | `/api/submissions/:id/audio` | Tải bản ghi âm Speaking |
| PATCH | `/api/submissions/:id/grade` | Giáo viên phụ trách / Admin chấm điểm |
| POST | `/api/teacher/assignments`, `/api/teacher/classes` | Tạo bài tập / lớp học |
| GET/POST | `/api/pronunciation/sentences`, `/api/pronunciation/attempts` | Luyện phát âm AI |
| GET/POST | `/api/payment/config`, `/api/orders`, `/api/orders/mine` | Thanh toán học phí QR |
| GET/PUT/PATCH | `/api/admin/overview`, `/api/admin/payment-config`, `/api/admin/orders/:id` | Quản trị & xác nhận học phí |

## Chạy & Build
```bash
bun install            # hoặc npm install
npm run build          # tsc + vite build -> dist/
npm start              # node server.js (PORT mặc định 8080)
npm run lint:rules     # kiểm tra firestore.rules
```

## Triển khai Cloud Run
```bash
npm run build && npm prune --omit=dev
gcloud alpha run deploy ienglish-lms --project=formal-shift-44flp --source . \
  --no-build --base-image=nodejs22 --run-upload --region=asia-south1 \
  --allow-unauthenticated --max=1 --no-cpu-boost --quiet
```
Phát hành luật bảo mật:
```bash
gcloud alpha firebase security-rules release "cloud.firestore/ienglish-db" \
  --source=firestore.rules --project=formal-shift-44flp --quiet
```
