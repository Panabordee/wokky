export type AvatarPreset = { id: string; src: string; th: string; en: string; group: "classic" | "v2" };
const CLASSIC_AVATARS: AvatarPreset[] = [
  { id: "cheeky", src: "/brand/pengu-avatar.png", th: "จอมกวน", en: "Cheeky", group: "classic" },
  { id: "laptop", src: "/brand/avatar-laptop.png", th: "สายโค้ด", en: "Coder", group: "classic" },
  { id: "cloud", src: "/brand/avatar-cloud.png", th: "หมวกเมฆ", en: "Cloud hat", group: "classic" },
  { id: "sleepy", src: "/brand/avatar-sleepy.png", th: "ง่วงแล้ว", en: "Sleepy", group: "classic" },
];
export const V2_AVATARS: AvatarPreset[] = [
  {"id": "v2-ahae", "src": "/brand/pengu-v2/ahae.png", "th": "Ahae", "en": "Ahae", "group": "v2"},
  {"id": "v2-aj", "src": "/brand/pengu-v2/aj.png", "th": "Aj", "en": "Aj", "group": "v2"},
  {"id": "v2-ann", "src": "/brand/pengu-v2/ann.png", "th": "Ann", "en": "Ann", "group": "v2"},
  {"id": "v2-aun", "src": "/brand/pengu-v2/aun.png", "th": "Aun", "en": "Aun", "group": "v2"},
  {"id": "v2-bboy", "src": "/brand/pengu-v2/bboy.png", "th": "บีบอย", "en": "B-boy", "group": "v2"},
  {"id": "v2-cry", "src": "/brand/pengu-v2/cry.png", "th": "ร้องไห้", "en": "Teary", "group": "v2"},
  {"id": "v2-dab", "src": "/brand/pengu-v2/dab.png", "th": "แด็บ", "en": "Dab", "group": "v2"},
  {"id": "v2-eh", "src": "/brand/pengu-v2/eh.png", "th": "Eh", "en": "Eh", "group": "v2"},
  {"id": "v2-exam-blue-pencil-nomouth", "src": "/brand/pengu-v2/exam/blue_pencil_nomouth.png", "th": "Blue Pencil Nomouth", "en": "Blue Pencil Nomouth", "group": "v2"},
  {"id": "v2-exam-blue-pencil-withmouth", "src": "/brand/pengu-v2/exam/blue_pencil_withmouth.png", "th": "Blue Pencil Withmouth", "en": "Blue Pencil Withmouth", "group": "v2"},
  {"id": "v2-exam-yellow-pencil-nomouth", "src": "/brand/pengu-v2/exam/yellow_pencil_nomouth.png", "th": "Yellow Pencil Nomouth", "en": "Yellow Pencil Nomouth", "group": "v2"},
  {"id": "v2-exam-yellow-pencil-withmouth", "src": "/brand/pengu-v2/exam/yellow_pencil_withmouth.png", "th": "Yellow Pencil Withmouth", "en": "Yellow Pencil Withmouth", "group": "v2"},
  {"id": "v2-jub", "src": "/brand/pengu-v2/jub.png", "th": "Jub", "en": "Jub", "group": "v2"},
  {"id": "v2-kor", "src": "/brand/pengu-v2/kor.png", "th": "Kor", "en": "Kor", "group": "v2"},
  {"id": "v2-kreng", "src": "/brand/pengu-v2/kreng.png", "th": "เขิน", "en": "Shy", "group": "v2"},
  {"id": "v2-loading", "src": "/brand/pengu-v2/loading.png", "th": "กำลังหมุน", "en": "Spinner", "group": "v2"},
  {"id": "v2-nukkseup", "src": "/brand/pengu-v2/nukkseup.png", "th": "นักสืบ", "en": "Detective", "group": "v2"},
  {"id": "v2-okusan", "src": "/brand/pengu-v2/okusan.png", "th": "Okusan", "en": "Okusan", "group": "v2"},
  {"id": "v2-portfolio", "src": "/brand/pengu-v2/portfolio.png", "th": "แฟ้มงาน", "en": "Portfolio", "group": "v2"},
  {"id": "v2-router", "src": "/brand/pengu-v2/router.png", "th": "เราเตอร์", "en": "Router", "group": "v2"},
  {"id": "v2-sunglass", "src": "/brand/pengu-v2/sunglass.png", "th": "แว่นกันแดด", "en": "Sunglasses", "group": "v2"},
  {"id": "v2-tawaan", "src": "/brand/pengu-v2/tawaan.png", "th": "Tawaan", "en": "Tawaan", "group": "v2"},
];
export const AVATAR_PRESETS: AvatarPreset[] = [...CLASSIC_AVATARS, ...V2_AVATARS];
