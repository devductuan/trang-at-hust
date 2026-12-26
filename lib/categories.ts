// Message categories: three built in, plus any the admin creates (stored as `category:<id>` items).
// Pure module, safe for client and server.
import type { CategoryTextOverrides } from "@/lib/category-texts";

export type CategoryKind = "board" | "gallery";
export const CATEGORY_KINDS: readonly CategoryKind[] = ["board", "gallery"];

export interface Category {
  /** Page address and the reference stored on messages. Never changes. */
  id: string;
  /** Shown in the navigation bar and the admin dropdowns. */
  name: string;
  kind: CategoryKind;
  /** Markdown at the top of its page. Blank shows none. */
  introduction: string;
  /** Picture beside the introduction. Blank uses the homepage's cover image, which is a site setting. */
  image_url: string;
  /** Customised page wording only; see lib/category-texts.ts for the defaults. */
  texts: CategoryTextOverrides;
  built_in: boolean;
  created_at?: string;
}

/** Shown on the homepage instead of its own page. */
export const HOME_CATEGORY = "memories";
/** Messages without a (still existing) category belong here. */
export const DEFAULT_CATEGORY = "children";
/** Also gathers `is_separated` images from every other category. */
export const PHOTOS_CATEGORY = "photographs";

const BUILT_IN: readonly Pick<Category, "id" | "name" | "kind">[] = [
  { id: HOME_CATEGORY, name: "Nhớ về Trang", kind: "board" },
  { id: DEFAULT_CATEGORY, name: "Gửi Thiên Anh, Tú Anh", kind: "board" },
  { id: PHOTOS_CATEGORY, name: "Ảnh của Trang", kind: "gallery" },
];

/** Whether the page opens with a title, introduction and picture. Ảnh của Trang goes straight to its photos. */
export const hasIntro = (id: string) => id !== PHOTOS_CATEGORY;

const DEFAULT_INTRODUCTIONS: Partial<Record<string, string>> & Record<CategoryKind, string> = {
  [HOME_CATEGORY]: "Chào mừng bạn! Hãy để lại một kỷ niệm về Trang ở bên dưới nhé.",
  [DEFAULT_CATEGORY]: "Hãy viết đôi lời gửi Thiên Anh, Tú Anh ở bên dưới nhé.",
  board: "Hãy để lại đôi lời ở bên dưới nhé.",
  gallery: "Hãy cùng xem và chia sẻ những tấm ảnh ở bên dưới nhé.",
};

/** The stored introduction, even if blank; otherwise the default for this category or its kind. */
const introductionOf = (stored: unknown, id: string, kind: CategoryKind) =>
  typeof stored === "string" ? stored : (DEFAULT_INTRODUCTIONS[isBuiltIn(id) ? id : kind] ?? "");

const imageOf = (item?: Record<string, unknown>) => (typeof item?.image_url === "string" ? item.image_url : "");

const BUILT_IN_IDS: ReadonlySet<string> = new Set(BUILT_IN.map((c) => c.id));

/** Ids a new category can't take: addresses the site uses (or used), and the built-in ids. */
export const RESERVED_IDS: ReadonlySet<string> = new Set(["admin", "api", "media", "messages", ...BUILT_IN_IDS]);

export const CATEGORY_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const isBuiltIn = (id: string) => BUILT_IN_IDS.has(id);

function textsOf(value: unknown): CategoryTextOverrides {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as CategoryTextOverrides) : {};
}

/**
 * All categories: the built-in ones (with any stored name and texts applied), then the
 * created ones, oldest first. Works with no stored items at all.
 * `siteIntroduction` is the text that used to be shared in the settings; the children page
 * shows it until it gets its own.
 */
export function buildCategories(items: readonly Record<string, unknown>[], siteIntroduction?: unknown): Category[] {
  const stored = new Map(items.map((i) => [String(i.id ?? ""), i]));
  const builtIn = BUILT_IN.map((base): Category => {
    const item = stored.get(base.id);
    const name = typeof item?.name === "string" ? item.name.trim() : "";
    const introduction = item?.introduction ?? (base.id === DEFAULT_CATEGORY ? siteIntroduction : undefined);
    return {
      ...base,
      name: name || base.name,
      introduction: introductionOf(introduction, base.id, base.kind),
      image_url: imageOf(item),
      texts: textsOf(item?.texts),
      built_in: true,
    };
  });
  const created = [...stored]
    .filter(([id]) => CATEGORY_ID_RE.test(id) && !isBuiltIn(id))
    .map(([id, item]): Category => {
      const kind = item.kind === "gallery" ? "gallery" : "board";
      return {
        id,
        name: String(item.name ?? "").trim() || id,
        kind,
        introduction: introductionOf(item.introduction, id, kind),
        image_url: imageOf(item),
        texts: textsOf(item.texts),
        built_in: false,
        created_at: String(item.created_at ?? ""),
      };
    })
    .sort((a, b) => a.created_at!.localeCompare(b.created_at!) || a.id.localeCompare(b.id));
  return [...builtIn, ...created];
}

/** The category a message really belongs to: its own, or the default if that no longer exists. */
export function resolveCategory(id: string, categories: readonly Category[]): string {
  return categories.some((c) => c.id === id) ? id : DEFAULT_CATEGORY;
}

/** "Bạn bè" -> "ban-be". */
export function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "danh-muc";
}

/** First free id for `name`: the slug itself, else slug-2, slug-3, … */
export function freeId(name: string, taken: ReadonlySet<string>): string {
  const base = slugify(name);
  let id = base;
  for (let n = 2; RESERVED_IDS.has(id) || taken.has(id); n++) id = `${base}-${n}`;
  return id;
}

/** Page address of a category. */
export const categoryPath = (id: string) => (id === HOME_CATEGORY ? "/" : `/${id}`);
