# PWA ช่วยนับคะแนนสำรองหน้าหน่วยเลือกตั้ง

เว็บแอปนี้เป็น Local-only / Offline-first สำหรับใช้ช่วยนับคะแนนสำรองหน้าหน่วยเลือกตั้ง เพื่อ Recheck กับกระดาน ไม่ใช่ผลคะแนนอย่างเป็นทางการ

## ไฟล์สำคัญ

- `index.html` หน้าเว็บหลัก
- `styles.css` รูปแบบหน้าจอ
- `app.js` logic การนับคะแนน เก็บข้อมูลใน `localStorage`
- `manifest.json` ข้อมูลสำหรับติดตั้งเป็น PWA
- `sw.js` service worker สำหรับ offline cache
- `icons/` ไอคอนแอป

## วิธีทดลองบนคอม

เนื่องจาก Service Worker ต้องทำงานบน HTTPS หรือ localhost ห้ามเปิดด้วยการดับเบิลคลิกไฟล์ `index.html` โดยตรงถ้าต้องการทดสอบ Offline/PWA

วิธีง่ายสุด:

```bash
cd pwa-election-counter
python -m http.server 8080
```

จากนั้นเปิด:

```text
http://localhost:8080
```

## วิธีใช้งานบนมือถือ/แท็บเล็ต

1. นำไฟล์ขึ้น Static Hosting เช่น GitHub Pages, Netlify, Vercel หรือ Web Server ภายใน
2. เปิดลิงก์ด้วย Chrome/Edge/Safari
3. กด Add to Home Screen / ติดตั้งแอป
4. เปิดใช้งานครั้งแรกให้โหลดครบก่อน
5. หลังจากนั้นสามารถใช้งานแบบ Offline ได้ตามความสามารถของ Browser

## ข้อจำกัด

- ข้อมูลเก็บในเครื่องที่ใช้งานเท่านั้น
- ไม่เชื่อมฐานข้อมูลกลาง
- หากล้าง Browser data หรือเครื่องเสีย อาจสูญเสียข้อมูล
- ควร Export CSV หรือคัดลอกสรุปหลังนับเสร็จ
- ใช้เพื่อช่วยตรวจทานเท่านั้น ไม่ใช่ผลคะแนนอย่างเป็นทางการ
