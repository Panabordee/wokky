# Worky UX/UI interaction audit

ทดสอบกับ session ผู้ใช้จริงบน `pengu.snowballwy.com` และ local mobile viewport 390×844 วันที่ 6 ต.ค. 2026

## สิ่งที่กดและตรวจแล้ว

- เมนูหลัก: Home, Projects, Tasks, Calendar, Schedule, Meetings, Files, Admin, Search
- ปุ่มเปลี่ยนภาษา และปุ่มเมฆสลับ day/night
- Notifications: เปิด/ปิด, คลิกนอกแผง, Escape, focus กลับปุ่มเดิม
- Profile: เปิด/ปิด, Escape, focus trap, แก้ไขข้อมูล/ออกจากระบบ (ไม่กดยืนยันการลบหรือ logout จริง)
- Mobile bottom navigation และเมนู More
- Tasks: ค้นหา, filter project, เปิด/ปิดกลุ่มสถานะ, เปิด task detail
- Task detail: เปลี่ยนสถานะ, เปิด due date/comments/issues (ไม่ลบข้อมูลจริง)
- Projects: เปิดรายละเอียด, status selector, เปิด task ในโปรเจกต์
- Calendar: เปลี่ยนเดือน, เลือกวันที่, ตรวจ label ของวันที่มีงาน/ประชุม
- Files: เปิด upload disclosure, ค้นหา, เลือก Central/department board, download link (ไม่อัปโหลด/ลบไฟล์จริง)

## แก้แล้วในรอบนี้

1. ตัวเลือกฝ่ายในหน้า Files เคยเป็นแถวเดียวและถูกตัดขอบบน mobile เมื่อชื่อฝ่ายยาวหรือมีหลายฝ่าย ปรับเป็นแผงที่ wrap ได้, active state ชัดเจน, มี `aria-current` และ hover state
2. ปุ่มเปิด upload ใน Files เคยถูกอ่านเป็น generic ทำให้ผู้ใช้ keyboard/screen reader หาไม่เจอ เพิ่ม accessible label และ hover state ให้ทั้งหัว disclosure
3. ปุ่ม Notifications ใช้แผงแบบ fixed บน mobile เพื่อไม่ให้ตกขอบ พร้อม Escape และ `aria-expanded/aria-controls`
4. Profile sheet เพิ่มปุ่มปิด, Escape, focus trap และคืน focus ไปยังปุ่ม Profile เมื่อปิด
5. เอาเอฟเฟกต์โยก/หมุน icon/การ์ดลอยของหน้าข้างในออก เหลือแสงดาวและการเปลี่ยนสีที่ไม่รบกวนการอ่าน
6. ปรับ calendar cells ให้ไม่ขยายเกินจำเป็นบน mobile และเพิ่ม accessible label เช่นจำนวนงาน/ประชุม
7. แก้ปุ่ม “วันนี้” ใน Schedule ให้ใช้ timezone Asia/Bangkok แทน UTC ป้องกันเลือกวันผิดช่วงหลังเที่ยงคืน
8. แปลสถานะ task ใน Project detail เป็นภาษาไทยแทนการแสดง enum ดิบ และกันชื่อยาวดัน layout
9. ปรับหน้า Tasks ให้มี legend สีสถานะ (เหลือง = ยังไม่เริ่ม, ฟ้า = กำลังทำ, เขียว = เสร็จแล้ว) พร้อม tint ที่หัวกลุ่มและแถบสีด้านซ้ายของแต่ละงาน เพื่ออ่านสถานะได้โดยไม่ต้องเดาจากตำแหน่ง

## ตรวจทานงานโมเดล 5.6 และแก้เพิ่มเติม 6 ต.ค. 2026

- ยืนยันบน production ว่ากลุ่มว่างใช้สถานะ `EMPTY` ทำให้สีพื้นกลุ่มหาย แก้ให้ส่งสถานะกลุ่มโดยตรงทั้งมีและไม่มีงาน
- ยืนยันว่าแถบสีซ้ายถูก `.hover-lift` ทับจาก 4px เหลือประมาณ 1px แก้ specificity ให้แถบสีคงอยู่
- หมวด “งานทั้งหมด” นับเฉพาะงานที่ไม่มีโปรเจกต์ เปลี่ยนชื่อเป็น “งานส่วนกลาง / General tasks” ให้ตรงกับข้อมูล
- วันครบกำหนดเดิมปัดระยะเวลาเป็นวัน ทำให้งานเลยกำหนด 6 ชั่วโมงยังขึ้น Today แก้แยกการเลยเวลาจริงและจำนวนวันตาม Asia/Bangkok พร้อมทดสอบข้ามวัน
- เพิ่ม hover ที่ปุ่มภาษา/เมฆ หัวกลุ่ม แถวงาน และ filter พร้อม active accessibility ของ filter
- เพิ่มปุ่มค้นหาสำหรับ mobile และ accessible label ของช่องค้นหา/ล้างคำค้น รักษาคำค้นเมื่อเปลี่ยนโปรเจกต์
- การตรวจทานนี้ยืนยัน source และหน้า Tasks จริง ไม่ได้ยืนยันว่าทุกปุ่มทุกหน้าและ destructive actions ผ่านทั้งหมด
- Build และ test วันครบกำหนดผ่าน SSH กลับมาเชื่อมด้วย strict host verification ได้แล้วและ deploy สำเร็จ (`PENGU_RELEASE_ACTIVE`, service active) ตรวจ production พบสีสถานะครบทั้งกลุ่มว่าง แถบสีซ้าย 4px ปุ่มค้นหาใหม่ และ General tasks
- ตรวจ log พบ cloud-init ลบและสร้าง SSH host key ใหม่ตอน boot พร้อมเปลี่ยน hostname ตั้ง `/etc/cloud/cloud.cfg.d/99-snowflex-identity.cfg` ให้ `preserve_hostname: true`, `ssh_deletekeys: false`, `hostname: snowflex` แล้ว ตรวจ schema/sshd config ผ่านและ key hash คงเดิม ยังไม่ได้ reboot ทดสอบจริง

## ปรับความชัดของ UI ตามคำขอเพิ่มเติม

- แก้ cursor ของ button, summary, select และลิงก์ใน workspace ให้เป็น pointer ยกเว้นปุ่ม disabled
- เพิ่ม hover/active ที่ปุ่มและลิงก์ของหน้าข้างในให้ตอบสนองชัดโดยไม่โยก/เอียง
- เอา FloatingDuckHelp และวงกลม Hide ที่ลอยขวาล่างออกจาก AppShell
- เปลี่ยนหน้า Tasks เป็นสามกลุ่มสถานะชุดเดียว รวมงานที่ดูได้ตามสิทธิ์เดิม พร้อมแสดงชื่อโปรเจกต์ในแต่ละแถว เมื่อเลือกโปรเจกต์จะแสดงเฉพาะโปรเจกต์นั้น
- ปรับสีพื้น/การ์ดของ workspace ให้แยกชั้นชัดทั้ง light/dark และใช้หัวกลุ่มงานสีเหลือง/ฟ้า/เขียว ลดกรอบซ้อนและข้อความที่ซ้ำ
- ตรวจ production หลัง release: cursor ของปุ่มเป็น pointer, ไม่มีปุ่ม Open penguin guide, desktop สามคอลัมน์, mobile 390px หนึ่งคอลัมน์และไม่ overflow, ค้นหา QA แล้วเลือกโปรเจกต์ยังมี q=QA และ active filter ถูกต้อง

## ตรวจทุกหน้าและปรับ Worky ให้ตรงกับ NaCl

- เปลี่ยน Schedule จาก Camp day schedule เป็น Schedule/กำหนดการ
- เปลี่ยนหน้าปิดรับสมัครและ manifest จากข้อความค่าย/Pengu เป็น NaCl/Worky
- เพิ่มภาษาไทย/อังกฤษให้ Projects ทั้งหน้ารายการ หน้าสร้าง และรายละเอียด พร้อม label ที่ผูกกับ input
- ปรับหัวหน้า การ์ด ฟอร์ม ช่องกรอก focus state, hover ของ summary/radio/checkbox, ตาราง Admin และ empty state ให้ใช้รูปแบบเดียวกันทั่ว workspace
- กลุ่มสถานะ Tasks ปิดไว้ตอนโหลดหน้า
- ฟอร์ม Schedule, Projects, Requests, ประกาศ, ฝ่าย และไฟล์มี label เพิ่ม ช่องลิงก์/ไฟล์สลับแสดงตามชนิดที่เลือก
- ตรวจหน้าหลักจริง: Home, Projects, Tasks, Calendar, Schedule, Meetings, Files, Admin, Profile, Search, Requests และ Activity
- ตรวจฟอร์มจริง: Tasks/new, Projects/new, Schedule/new, Requests/new, Admin/announcements/new และตรวจรายละเอียด project/task ที่มีข้อมูลจริง
- ตรวจ mobile 390×844: routes ข้างต้นไม่เกิด horizontal page overflow ตาราง Admin เลื่อนภายใน container ได้
- Admin/departments/new คืน 404 ตามสิทธิ์ session ปัจจุบัน จึงตรวจ source/form/build แต่ยังไม่ได้ใช้งานหน้าจริงด้วยบัญชีที่สร้างฝ่ายได้
- หน้ารายละเอียด Request ที่ไม่มีข้อมูลตัวอย่าง และหน้าลงทะเบียนสำหรับสมาชิกใหม่ ตรวจ source/build แต่ยังไม่ยืนยัน flow กับผู้ใช้ใหม่จริง

## รายการที่ควรตรวจต่อ

- การอัปโหลดไฟล์ชนิดผิด/เกิน 10MB ควรตรวจ toast/error หลัง submit ด้วยไฟล์ทดสอบจริง
- การเปลี่ยนภาษาในทุก route ควรตรวจข้อความยาวภาษาไทยกับ layout desktop/mobile เพิ่ม
- ปุ่ม destructive (ลบ task, ลบ comment, ลบไฟล์, logout) ยังไม่ได้ยืนยันจริงใน production เพื่อไม่เปลี่ยนข้อมูลผู้ใช้
- ควรตรวจ browser zoom 200% และ keyboard-only flow ก่อน release รอบใหญ่

## ยืนยัน release ล่าสุด

- Build ทั้ง local และ VM ผ่าน และ service หลัง activate เป็น active
- ตรวจ production หลัง activate: กลุ่ม Tasks เริ่มต้นปิด และกดเปิดได้; Schedule ใช้ชื่อใหม่; ฟอร์ม Files สลับ Upload file/Paste link แล้วช่องที่เกี่ยวข้องแสดงถูกต้อง
- ตรวจ routes ที่เข้าถึงได้บน mobile 390x844 ไม่พบ horizontal page overflow; reset viewport หลังตรวจแล้ว


## Pengu-only cleanup 7 ต.ค. 2026

- เอาหน้า Schedule, ฟอร์มสร้าง/แก้, server actions, clock และเมนูออกตามคำขอ เพราะแล็บใช้ปฏิทินงาน/ประชุม
- Home แสดงเฉพาะประชุมที่จะถึง และไม่ดึง ScheduleEvent มาแสดงอีก
- คงตารางเก่าไว้สำหรับประวัติข้อมูล ไม่รัน migration ลบข้อมูล
- ยืนยันก่อนแก้ว่า /calendar?m=hello เปิดแล้ว server error; เพิ่ม validation ปี/เดือน/วันและ leap day พร้อม regression tests
- Home ใช้ deadline logic ชุดเดียวกับ Tasks แทนปัดวันจนงานเลยกำหนดขึ้น Today
- Checkped พักตามคำสั่งผู้ใช้ รอผู้ใช้ยืนยันว่า Pengu เสร็จสิ้นก่อน

## Lab issues, profile and admin policy

- เพิ่มผู้แจ้ง/ฝ่ายรับเรื่อง แผนแก้ไข วันเวลาคาดว่าจะเสร็จ และประวัติการรับ/ปฏิเสธ/แก้ไขปัญหา
- ผู้แจ้งอย่างเดียวแก้สถานะไม่ได้; ฝ่ายรับเรื่องหรือ admin อัปเดตได้ และตรวจ version ป้องกันการเขียนทับพร้อมกัน
- สมาชิกเลือกฝ่ายของตัวเองได้ แต่ payload เปลี่ยน role/year/head หรือ userId ไม่ส่งผล; เลือก avatar แพนกวิ้นได้สี่แบบ
- Admin เดิมของ TechOps ถูกถอดด้วย script เปลี่ยนนโยบายครั้งเดียว; หัวหน้าชั้นปีกับไอพ่นยังเป็น admin แต่สิทธิ์แต่งตั้ง admin ตรวจหัวหน้าชั้นปีจาก roster ในฐานข้อมูล
- Light Tasks ใช้การ์ดสีขาว พื้นหลังอ่อน และหัวสถานะเหลือง/ฟ้า/เขียว
- Local production build ผ่าน; regression tests ของ calendar, issue permissions/ETA/conflict/rollback, self-department policy และ lab identity ผ่าน
- Discord token เก็บเฉพาะ VM config; ส่งข้อความและเรียก /help จริงใน Bottest/#test สำเร็จ และเปลี่ยน interaction endpoint ไป pengu.snowballwy.com
- การตรวจหน้าจริงของฟังก์ชันใหม่หลัง deploy ยังต้องทำต่อ; ผล tests ของ policy ไม่แทนการใช้งานจริงทั้งหมด

## Avatar refresh and loading follow-up — 7 Oct 2026

- Release 25cd544: avatar URLs include the saved avatar value, so changing presets or uploaded filenames loads new image bytes in the profile, navigation, projects, admin and comments. Crop save also refreshes server components.
- Production test without a browser reload: Detective → Coder → Sleepy changed all four rendered avatar URLs and loaded image dimensions; restored the user's original Detective preset afterward.
- Projects uses Router/Sunglasses artwork. Production bounding rectangles are inside the artwork container, with no horizontal page overflow at the observed desktop viewport.
- Route loading is shown only after a 350 ms wait; no artificial delay is added to navigation. The shared penguin rotates continuously while loading, respecting reduced-motion preferences.
- Actual Login click showed Signing in and the loading.png spinner with animation name worky-penguin-spin. Local build, scoped lint, avatar-gallery and profile-policy tests passed; VM build and activation passed.
- This follow-up does not establish upload/crop end-to-end coverage or every responsive viewport.

