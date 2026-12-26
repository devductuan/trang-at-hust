// Sample data for `npm run db:seed`.
// Message ids are FIXED so re-running the seed overwrites the same items instead of duplicating them.

export const SETTINGS_KEY = "admin:settings";

export const seedSettings = {
  page_title: "Nhớ về Trang",
  logo_url: "",
  hero_image_url: "/hero.svg",
  footer_text: "© 2026 Nhớ về Trang · Được làm bằng cả tấm lòng",
};

// Staggered timestamps so newest-first ordering is visible.
const at = (daysAgo) => new Date(Date.UTC(2026, 11, 20 - daysAgo, 9, 0, 0)).toISOString();

const photo = (seed, caption, is_separated = false) => ({
  url: `https://picsum.photos/seed/${seed}/800/600`,
  ...(caption ? { caption } : {}),
  is_separated,
});

// Categories are built into the app (lib/categories.ts), so they need no items of their own.
export const seedMessages = [
  {
    id: "0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01",
    category: "memories",
    name: "Minh Anh",
    division: "K65 · Trường CNTT&TT",
    content: "Nhớ những đêm thức trắng cùng Trang ở **thư viện**. Có Trang ở đó, việc gì cũng nhẹ đi một nửa. 🌟",
    images: [],
    created_at: at(0),
  },
  {
    id: "1c7a4d2f-8e3b-4d9f-8b62-4a3e9f7c2b02",
    category: "memories",
    name: "Hoàng Long",
    division: "K64 · Trường Cơ khí",
    content: "Còn nhớ buổi thí nghiệm đầu tiên chẳng có gì chạy được không?\n\nVậy mà Trang vẫn cười và bảo cả nhóm làm lại từ đầu.",
    images: [
      photo("hust-lab", "Buổi thí nghiệm đầu tiên", true),
      photo("hust-lab-2", "Cả nhóm sau khi làm lại"),
      photo("hust-lab-3"),
    ],
    created_at: at(1),
  },
  {
    id: "2d8b5e3a-9f4c-4eaf-9c73-5b4fa08d3c03",
    category: "memories",
    name: "Thu Hà",
    division: "Hội Sinh viên",
    content: "Trang luôn là người xung phong đầu tiên. Chiến dịch *Mùa hè xanh* năm ấy sẽ chẳng thể thành công nếu thiếu Trang.",
    images: [],
    created_at: at(2),
  },
  {
    id: "3e9c6f4b-a05d-4fb0-8d84-6c5fb19e4d04",
    category: "children",
    name: "Thầy Nguyễn",
    division: "Khoa Toán – Tin",
    content: "Gửi hai con,\n\nMẹ các con luôn đặt ra những câu hỏi rất hay.\n\n> Sự tò mò là hành trình của cả một đời người.",
    images: [],
    created_at: at(4),
  },
  {
    id: "4fad7a5c-b16e-4ac1-9e95-7d6ac2af5e05",
    category: "children",
    name: "Quang Huy",
    division: "K65 · Trường Điện – Điện tử",
    content: "Bánh mì ở cổng trường sau mỗi kỳ thi là truyền thống của cô chú và mẹ. Khi nào hai con lớn, cô chú sẽ dẫn đi ăn nhé. 🥖",
    images: [photo("hust-gate", "Cổng trường, nơi có hàng bánh mì")],
    created_at: at(6),
  },
  {
    id: "5abe8b6d-c27f-4bd2-8fa6-8e7bd3b06f06",
    category: "children",
    name: "Lan Phương",
    division: "CLB Tiếng Anh",
    content: "Chúc Thiên Anh và Tú Anh luôn bình an, nhẹ nhàng và có thật nhiều khởi đầu tươi đẹp. ✨",
    images: [],
    created_at: at(9),
  },
  {
    id: "6bcf9c7e-d38a-4ce3-9ab7-9f8ce4c17a07",
    category: "photographs",
    name: "Minh Thư",
    division: "K66 · Trường Kinh tế",
    content: "Vài tấm ảnh chụp cùng Trang ở **Hồ Tiền** mùa thu năm ấy. 🍂",
    images: [photo("hust-lake", "Hồ Tiền mùa thu", true), photo("hust-lake-2", undefined, true)],
    created_at: at(-1),
  },
];

/** Converts a sample message into the DynamoDB item that stores it. */
export const messageItem = (m) => ({ pk: `message:${m.id}`, ...m });
