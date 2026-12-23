// Sample data for `npm run db:seed`.
// Message ids are FIXED so re-running the seed overwrites the same items instead of duplicating them.

export const SETTINGS_KEY = "admin:settings";

export const seedSettings = {
  page_title: "Trang tại HUST",
  logo_url: "",
  hero_image_url: "/hero.svg",
  introduction: [
    "Chào mừng bạn đến với một góc nhỏ bình yên của **Đại học Bách khoa Hà Nội**.",
    "",
    "Nơi đây lưu giữ những lời chúc, kỷ niệm và yêu thương từ bạn bè, thầy cô.",
    "Hãy ghé bảng *Lời nhắn* để đọc — hoặc ghim lại đôi lời của riêng bạn nhé.",
  ].join("\n"),
  footer_text: "© 2026 Trang tại HUST · Được làm bằng cả tấm lòng",
};

// Staggered timestamps so newest-first ordering is visible.
const at = (daysAgo) => new Date(Date.UTC(2026, 11, 20 - daysAgo, 9, 0, 0)).toISOString();

export const seedMessages = [
  {
    id: "0b6f3c1e-7d2a-4c8e-9a51-3f2d8e6b1a01",
    name: "Minh Anh",
    division: "K65 · Trường CNTT&TT",
    content: "Chúc mừng cậu vì tất cả những gì đã đạt được! Bao đêm thức trắng ở **thư viện** cuối cùng cũng xứng đáng. 🌟",
    created_at: at(0),
  },
  {
    id: "1c7a4d2f-8e3b-4d9f-8b62-4a3e9f7c2b02",
    name: "Hoàng Long",
    division: "K64 · Trường Cơ khí",
    content: "Còn nhớ buổi thí nghiệm đầu tiên chẳng có gì chạy được không?\n\nNhìn chúng mình bây giờ xem. Tự hào về cậu lắm!",
    media_url: "https://picsum.photos/seed/hust-lab/640/420",
    created_at: at(1),
  },
  {
    id: "2d8b5e3a-9f4c-4eaf-9c73-5b4fa08d3c03",
    name: "Thu Hà",
    division: "Hội Sinh viên",
    content: "Cảm ơn cậu vì luôn là người xung phong đầu tiên. Chiến dịch *Mùa hè xanh* sẽ chẳng thể thành công nếu thiếu cậu.",
    created_at: at(2),
  },
  {
    id: "3e9c6f4b-a05d-4fb0-8d84-6c5fb19e4d04",
    name: "Thầy Nguyễn",
    division: "Khoa Toán – Tin",
    content: "Hãy luôn đặt ra những câu hỏi hay. Đó chính là toàn bộ công việc.\n\n> Sự tò mò là hành trình của cả một đời người.",
    created_at: at(4),
  },
  {
    id: "4fad7a5c-b16e-4ac1-9e95-7d6ac2af5e05",
    name: "Quang Huy",
    division: "K65 · Trường Điện – Điện tử",
    content: "Bánh mì ở cổng trường sau mỗi kỳ thi — truyền thống mãi mãi nhé. 🥖",
    media_url: "https://picsum.photos/seed/hust-gate/640/480",
    created_at: at(6),
  },
  {
    id: "5abe8b6d-c27f-4bd2-8fa6-8e7bd3b06f06",
    name: "Lan Phương",
    division: "CLB Tiếng Anh",
    content: "Chúc cậu luôn bình an, nhẹ nhàng và có thật nhiều khởi đầu tươi đẹp. ✨",
    created_at: at(9),
  },
  // A pending submission, so the admin "Duyệt lời nhắn" page has something to review.
  {
    id: "6bcf9c7e-d38a-4ce3-9ab7-9f8ce4c17a07",
    name: "Minh Thư",
    division: "K66 · Trường Kinh tế",
    content: "Cảm ơn cậu đã luôn lắng nghe. Hẹn gặp lại ở **Hồ Tiền** mùa thu năm sau nhé! 🍂",
    status: "draft",
    created_at: at(-1),
  },
];

/** Converts a sample message into the DynamoDB item that stores it (published unless marked draft). */
export const messageItem = (m) => ({ pk: `message:${m.id}`, status: "published", ...m });
