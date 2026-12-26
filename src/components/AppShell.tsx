"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Scissors, Home, CalendarPlus, CalendarDays, User, LayoutDashboard, ClipboardList,
  Sparkles, Users, Settings, UserRound, Sun, Moon, Bell, LogOut, Clock, Menu, X, ShieldCheck, CheckCheck,
} from "lucide-react";
import { useAuth, useThemeMode } from "./providers";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { apiFetch } from "./ui";

type Notif = { id: string; title: string; message: string; isRead: boolean; createdAt: string; type: string };

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { dark, toggle } = useThemeMode();
  const [notifs, setNotifs] = React.useState<Notif[]>([]);
  const [showNotif, setShowNotif] = React.useState(false);
  const [settings, setSettings] = React.useState<any>(null);
  const [mobileMenu, setMobileMenu] = React.useState(false);

  const isAdminArea = pathname?.startsWith("/admin");
  const isAdmin = user?.role === "admin";
  const hideBottomNav = pathname === "/login" || pathname === "/register";

  React.useEffect(() => {
    fetch("/api/settings").then((r) => r.json()).then((d) => setSettings(d.settings)).catch(() => {});
  }, []);

  const loadNotifs = React.useCallback(async () => {
    if (!user) return;
    try {
      const d = await apiFetch("/api/notifications?limit=15");
      setNotifs(d.notifications || []);
    } catch {}
  }, [user]);

  React.useEffect(() => {
    loadNotifs();
    if (!user) return;
    const t = setInterval(loadNotifs, 30000);
    return () => clearInterval(t);
  }, [loadNotifs, user]);

  const unread = notifs.filter((n) => !n.isRead).length;

  const markAllRead = async () => {
    try {
      await apiFetch("/api/notifications", { method: "PATCH", body: JSON.stringify({ all: true }) });
      setNotifs((ns) => ns.map((n) => ({ ...n, isRead: true })));
    } catch {}
  };

  const doLogout = async () => {
    await logout();
    toast.success("ออกจากระบบเรียบร้อย");
    router.push("/");
    router.refresh();
  };

  const customerLinks = [
    { href: "/", label: "หน้าแรก", icon: Home },
    { href: "/book", label: "จองคิว", icon: CalendarPlus },
    { href: "/my-bookings", label: "คิวของฉัน", icon: CalendarDays },
    { href: "/account", label: "บัญชีของฉัน", icon: User },
  ];
  const adminLinks = [
    { href: "/admin", label: "ภาพรวมร้าน", icon: LayoutDashboard },
    { href: "/admin/bookings", label: "จัดการคิว / ปฏิทิน", icon: ClipboardList },
    { href: "/admin/services", label: "บริการ & ราคา", icon: Sparkles },
    { href: "/admin/barbers", label: "ช่างทำผม", icon: UserRound },
    { href: "/admin/customers", label: "ข้อมูลลูกค้า", icon: Users },
    { href: "/admin/settings", label: "ตั้งค่าร้าน & วันหยุด", icon: Settings },
  ];

  const NavItem = ({ href, label, icon: Icon, active }: any) => (
    <Link
      href={href}
      onClick={() => setMobileMenu(false)}
      className={cn(
        "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
        active
          ? "bg-amber-700 text-white shadow-sm dark:bg-amber-600"
          : "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-white"
      )}
    >
      <Icon className="h-5 w-5 shrink-0" />
      {label}
    </Link>
  );

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname?.startsWith(href));

  return (
    <div className="min-h-dvh">
      {/* ---------- Sidebar (Desktop) ---------- */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[272px] flex-col border-r border-stone-200 bg-white lg:flex dark:border-stone-800 dark:bg-stone-950">
        <Link href="/" className="flex items-center gap-3 px-5 pb-2 pt-6">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-700 text-white shadow-md dark:bg-amber-600">
            <Scissors className="h-6 w-6" />
          </span>
          <span>
            <span className="block text-lg font-extrabold leading-tight text-stone-900 dark:text-white">
              {settings?.shopName?.split(" ")[0] || "Mane Studio"}
            </span>
            <span className="block text-xs text-stone-500">ระบบจองคิวร้านทำผม</span>
          </span>
        </Link>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
          <div>
            <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-400">สำหรับลูกค้า</p>
            <div className="space-y-1">
              {customerLinks.map((l) => (
                <NavItem key={l.href} {...l} active={isActive(l.href)} />
              ))}
            </div>
          </div>
          {isAdmin && (
            <div>
              <p className="px-3 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-400 flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5" /> จัดการร้าน (แอดมิน)
              </p>
              <div className="space-y-1">
                {adminLinks.map((l) => (
                  <NavItem key={l.href} {...l} active={isActive(l.href)} />
                ))}
              </div>
            </div>
          )}
        </nav>

        {settings && (
          <div className="px-4 pb-2">
            <div className="rounded-2xl bg-amber-50 px-4 py-3 dark:bg-stone-900">
              <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-300">
                <Clock className="h-4 w-4" /> เวลาเปิดร้าน
              </p>
              <p className="mt-0.5 text-sm font-semibold text-stone-800 dark:text-stone-100">
                {settings.openTime} – {settings.closeTime} น.
              </p>
              <p className="text-xs text-stone-500">
                {settings.closedWeekdays?.length
                  ? `หยุดประจำสัปดาห์: ${(settings.closedWeekdays as number[]).map((d) => ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."][d]).join(" ")}`
                  : "เปิดทุกวัน"}
              </p>
            </div>
          </div>
        )}

        <div className="border-t border-stone-100 p-3 dark:border-stone-800">
          {user ? (
            <div className="flex items-center gap-2 px-2">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-900 text-sm font-bold text-white dark:bg-stone-100 dark:text-stone-900">
                {user.name.slice(0, 2)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-stone-900 dark:text-white">{user.name}</p>
                <p className="truncate text-xs text-stone-500">{isAdmin ? "เจ้าของร้าน / แอดมิน" : user.email}</p>
              </div>
              <button onClick={doLogout} title="ออกจากระบบ" className="rounded-lg p-2 text-stone-500 hover:bg-rose-50 hover:text-rose-600 cursor-pointer dark:hover:bg-stone-800">
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <Link href="/login" className="flex-1 rounded-xl border border-stone-300 py-2.5 text-center text-sm font-semibold hover:bg-stone-50 dark:border-stone-700 dark:hover:bg-stone-800">
                เข้าสู่ระบบ
              </Link>
              <Link href="/register" className="flex-1 rounded-xl bg-amber-700 py-2.5 text-center text-sm font-semibold text-white hover:bg-amber-800 dark:bg-amber-600">
                สมัครสมาชิก
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* ---------- Topbar (Mobile / Tablet) ---------- */}
      <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-[#faf6f0]/90 backdrop-blur lg:hidden dark:border-stone-800 dark:bg-stone-950/90">
        <div className="flex h-16 items-center gap-2 px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-700 text-white dark:bg-amber-600">
              <Scissors className="h-5 w-5" />
            </span>
            <span className="leading-tight">
              <span className="block text-base font-extrabold text-stone-900 dark:text-white">{settings?.shopName?.split(" ")[0] || "Mane Studio"}</span>
              <span className="block text-[11px] text-stone-500">จองคิวออนไลน์</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-1">
            {user && (
              <div className="relative">
                <button
                  onClick={() => { setShowNotif((s) => !s); loadNotifs(); }}
                  className="relative flex h-10 w-10 items-center justify-center rounded-full text-stone-600 hover:bg-stone-200/70 cursor-pointer dark:text-stone-300 dark:hover:bg-stone-800"
                  aria-label="แจ้งเตือน"
                >
                  <Bell className="h-5 w-5" />
                  {unread > 0 && (
                    <span className="absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                      {unread}
                    </span>
                  )}
                </button>
                {showNotif && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setShowNotif(false)} />
                    <div className="absolute right-0 z-50 mt-2 w-[320px] max-w-[90vw] overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-stone-700 dark:bg-stone-900">
                      <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100 dark:border-stone-800">
                        <p className="text-sm font-bold">การแจ้งเตือน</p>
                        <button onClick={markAllRead} className="flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline cursor-pointer">
                          <CheckCheck className="h-4 w-4" /> อ่านทั้งหมด
                        </button>
                      </div>
                      <div className="max-h-[50dvh] overflow-y-auto">
                        {notifs.length === 0 && <p className="px-4 py-8 text-center text-sm text-stone-400">ไม่มีแจ้งเตือนใหม่</p>}
                        {notifs.map((n) => (
                          <div key={n.id} className={cn("px-4 py-3 border-b border-stone-50 dark:border-stone-800", !n.isRead && "bg-amber-50/70 dark:bg-amber-900/10")}>
                            <p className="text-sm font-semibold text-stone-800 dark:text-stone-100">{n.title}</p>
                            <p className="mt-0.5 text-xs text-stone-500">{n.message}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
            <button onClick={toggle} className="flex h-10 w-10 items-center justify-center rounded-full text-stone-600 hover:bg-stone-200/70 cursor-pointer dark:text-amber-300 dark:hover:bg-stone-800" aria-label="สลับโหมดมืด/สว่าง">
              {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <button onClick={() => setMobileMenu((s) => !s)} className="flex h-10 w-10 items-center justify-center rounded-full text-stone-600 hover:bg-stone-200/70 cursor-pointer dark:text-stone-300 dark:hover:bg-stone-800" aria-label="เมนู">
              {mobileMenu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
        {mobileMenu && (
          <div className="border-t border-stone-100 px-3 py-3 dark:border-stone-800">
            <div className="space-y-1">
              {customerLinks.map((l) => <NavItem key={l.href} {...l} active={isActive(l.href)} />)}
              {isAdmin && adminLinks.map((l) => <NavItem key={l.href} {...l} active={isActive(l.href)} />)}
            </div>
            {user ? (
              <button onClick={doLogout} className="mt-3 flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-stone-800 cursor-pointer">
                <LogOut className="h-5 w-5" /> ออกจากระบบ ({user.name})
              </button>
            ) : (
              <div className="mt-3 flex gap-2 px-1">
                <Link href="/login" onClick={() => setMobileMenu(false)} className="flex-1 rounded-xl border border-stone-300 py-2.5 text-center text-sm font-semibold dark:border-stone-700">เข้าสู่ระบบ</Link>
                <Link href="/register" onClick={() => setMobileMenu(false)} className="flex-1 rounded-xl bg-amber-700 py-2.5 text-center text-sm font-semibold text-white dark:bg-amber-600">สมัครสมาชิก</Link>
              </div>
            )}
          </div>
        )}
      </header>

      {/* Desktop top bar: theme + bell */}
      <div className="fixed right-5 top-4 z-40 hidden items-center gap-1 lg:flex">
        {user && (
          <div className="relative">
            <button
              onClick={() => { setShowNotif((s) => !s); loadNotifs(); }}
              className="relative flex h-11 w-11 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 shadow-sm hover:bg-stone-50 cursor-pointer dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
              aria-label="แจ้งเตือน"
            >
              <Bell className="h-5 w-5" />
              {unread > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                  {unread}
                </span>
              )}
            </button>
            {showNotif && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowNotif(false)} />
                <div className="absolute right-0 z-50 mt-2 w-[340px] overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-stone-700 dark:bg-stone-900">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100 dark:border-stone-800">
                    <p className="text-sm font-bold">การแจ้งเตือน</p>
                    <button onClick={markAllRead} className="flex items-center gap-1 text-xs font-semibold text-amber-700 hover:underline cursor-pointer">
                      <CheckCheck className="h-4 w-4" /> อ่านทั้งหมด
                    </button>
                  </div>
                  <div className="max-h-[55dvh] overflow-y-auto">
                    {notifs.length === 0 && <p className="px-4 py-8 text-center text-sm text-stone-400">ไม่มีแจ้งเตือนใหม่</p>}
                    {notifs.map((n) => (
                      <div key={n.id} className={cn("px-4 py-3 border-b border-stone-50 dark:border-stone-800", !n.isRead && "bg-amber-50/70 dark:bg-amber-900/10")}>
                        <p className="text-sm font-semibold text-stone-800 dark:text-stone-100">{n.title}</p>
                        <p className="mt-0.5 text-xs text-stone-500">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
        <button onClick={toggle} className="flex h-11 w-11 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 shadow-sm hover:bg-stone-50 cursor-pointer dark:border-stone-700 dark:bg-stone-900 dark:text-amber-300" aria-label="สลับโหมดมืด/สว่าง">
          {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>
      </div>

      {/* ---------- Content ---------- */}
      <main className="lg:pl-[272px]">
        <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:pb-12 lg:pt-8">{children}</div>
      </main>

      {/* ---------- Bottom Navigation (Mobile) ---------- */}
      {!hideBottomNav && (
        <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 backdrop-blur lg:hidden dark:border-stone-800 dark:bg-stone-950/95">
          <div className="grid grid-cols-5">
            {isAdminArea && isAdmin ? (
              <>
                {[
                  { href: "/admin", label: "ภาพรวม", icon: LayoutDashboard },
                  { href: "/admin/bookings", label: "คิวงาน", icon: ClipboardList },
                  { href: "/admin/services", label: "บริการ", icon: Sparkles },
                  { href: "/admin/barbers", label: "ช่าง", icon: UserRound },
                  { href: "/admin/settings", label: "ตั้งค่า", icon: Settings },
                ].map((l) => (
                  <BottomLink key={l.href} {...l} active={isActive(l.href)} />
                ))}
              </>
            ) : (
              <>
                <BottomLink href="/" label="หน้าแรก" icon={Home} active={pathname === "/"} />
                <BottomLink href="/book" label="จองคิว" icon={CalendarPlus} active={pathname?.startsWith("/book")} />
                <BottomLink href="/my-bookings" label="คิวของฉัน" icon={CalendarDays} active={pathname?.startsWith("/my-bookings")} />
                {isAdmin ? (
                  <BottomLink href="/admin" label="แอดมิน" icon={ShieldCheck} active={isAdminArea} />
                ) : (
                  <span />
                )}
                <BottomLink href={user ? "/account" : "/login"} label={user ? "บัญชี" : "เข้าสู่ระบบ"} icon={User} active={pathname?.startsWith("/account") || pathname === "/login"} />
              </>
            )}
          </div>
          <div className="h-[env(safe-area-inset-bottom)]" />
        </nav>
      )}
    </div>
  );
}

function BottomLink({ href, label, icon: Icon, active }: any) {
  return (
    <Link
      href={href}
      className={cn(
        "relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition-colors",
        active ? "text-amber-700 dark:text-amber-400" : "text-stone-500 dark:text-stone-400"
      )}
    >
      {active && <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-amber-700 dark:bg-amber-500" />}
      <Icon className="h-[22px] w-[22px]" />
      {label}
    </Link>
  );
}
