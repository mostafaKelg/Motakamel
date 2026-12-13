/**
 * تفضيلات الشريط الجانبي (الطي + حالة طي المجموعات) المحفوظة في localStorage.
 *
 * مبني على `useSyncExternalStore` بدلاً من `useState` + `useEffect` لأنه:
 * - يقرأ التفضيل بعد التحميل بدون عدم تطابق مع SSR (hydration).
 * - يتيح التزامن بين نوافذ المتصفح عبر حدث `storage`.
 */

const SIDEBAR_COLLAPSED_KEY = "al-motkamel-sidebar-collapsed";
const SIDEBAR_HIDDEN_GROUPS_KEY = "al-motkamel-sidebar-hidden-groups";

type Listener = () => void;

const EMPTY_GROUP_IDS: string[] = [];
const listeners = new Set<Listener>();

let collapsedCache: boolean | null = null;
let hiddenGroupsCache: string[] | null = null;
let storageListenerAttached = false;

function hasWindow() {
  return typeof window !== "undefined";
}

function readCollapsed(): boolean {
  if (collapsedCache !== null) return collapsedCache;
  if (!hasWindow()) return false;

  try {
    collapsedCache = localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true";
  } catch {
    collapsedCache = false;
  }
  return collapsedCache;
}

function readHiddenGroups(): string[] {
  if (hiddenGroupsCache !== null) return hiddenGroupsCache;
  if (!hasWindow()) return EMPTY_GROUP_IDS;

  try {
    const raw = localStorage.getItem(SIDEBAR_HIDDEN_GROUPS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    hiddenGroupsCache = Array.isArray(parsed)
      ? parsed.filter((group): group is string => typeof group === "string")
      : [];
  } catch {
    hiddenGroupsCache = [];
  }
  return hiddenGroupsCache;
}

function persist(key: string, value: string) {
  if (!hasWindow()) return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // التخزين غير متاح (وضع التصفح الخاص مثلاً)
  }
}

function emit() {
  for (const listener of listeners) listener();
}

function attachStorageListener() {
  if (!hasWindow() || storageListenerAttached) return;
  storageListenerAttached = true;

  window.addEventListener("storage", (event) => {
    if (
      event.key === null ||
      event.key === SIDEBAR_COLLAPSED_KEY ||
      event.key === SIDEBAR_HIDDEN_GROUPS_KEY
    ) {
      collapsedCache = null;
      hiddenGroupsCache = null;
      emit();
    }
  });
}

/** اشتراك (لـ useSyncExternalStore) — يلغي الاشتراك تلقائياً عند الفك */
export function subscribeSidebarPrefs(listener: Listener): () => void {
  listeners.add(listener);
  attachStorageListener();
  return () => {
    listeners.delete(listener);
  };
}

export function getSidebarCollapsed(): boolean {
  return readCollapsed();
}

export function getHiddenGroupIds(): string[] {
  return readHiddenGroups();
}

/** لقطة الخادم (SSR): دائماً موسّع ومجموعات مفتوحة */
export function getServerSidebarCollapsed(): boolean {
  return false;
}

/** لقطة الخادم (SSR): مرجع ثابت لتجنب إعادة الرسم */
export function getServerHiddenGroupIds(): string[] {
  return EMPTY_GROUP_IDS;
}

export function setSidebarCollapsed(collapsed: boolean) {
  collapsedCache = collapsed;
  persist(SIDEBAR_COLLAPSED_KEY, String(collapsed));
  emit();
}

export function toggleHiddenGroup(groupId: string) {
  const current = readHiddenGroups();
  hiddenGroupsCache = current.includes(groupId)
    ? current.filter((id) => id !== groupId)
    : [...current, groupId];
  persist(SIDEBAR_HIDDEN_GROUPS_KEY, JSON.stringify(hiddenGroupsCache));
  emit();
}
