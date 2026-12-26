"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  User, Mail, Phone, CalendarDays, ShieldCheck, LogOut, LogIn, Moon, Sun, ChevronRight,
  Link2, Unlink, Lock, BadgeCheck, KeyRound,
} from "lucide-react";
import { Card, Button, Spinner, EmptyState, Input, Field } from "@/components/ui";
import { useAuth, useThemeMode } from "@/components/providers";
import { ProviderIcon, type ProviderInfo } from "@/components/social-login";
import { toast } from "sonner";
import { formatThaiDateTime } from "@/lib/time";

const PROVIDER_LABEL_TH: Record<string, string> = {
  email: "อีเมล/รหัสผ่าน",
  google: "Google",
  line: "LINE",
  facebook: "Facebook",
  apple: "Apple",
  github: "GitHub",
  "otp-email": "OTP ทางอีเมล",
  "otp-phone": "OTP ทางโทรศัพท์",
  custom: "ผู้ให้บริการอื่น",
};

export default function AccountPage() {
  return (
    <React.Suspense fallback={<Spinner />}>
      <AccountInner />
    </React.Suspense>
  );
}

function AccountInner() {
  const { user, loading, logout, refresh } = useAuth();
  const { dark, toggle } = useThemeMode();
  const router = useRouter();
  const search = useSearchParams();
  const [stats, setStats] = React.useState<any>(null);
  const [providers, setProviders] = React.useState<ProviderInfo[]>([]);

  // แก้ไขโปรไฟล์
  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [savingProfile, setSavingProfile] = React.useState(false);
  // ตั้ง/เปลี่ยนรหัสผ่าน
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [savingPassword, setSavingPassword] = React.useState(false);
  const [unlinking, setUnlinking] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!user) return;
    fetch("/api/bookings")
      .then((r) => r.json())
      .then((d) => {
        const list = d.bookings || [];
        setStats({
          total: list.filter((b: any) => b.status !== "cancelled").length,
          upcoming: list.filter((b: any) => b.status === "confirmed").length,
          completed: list.filter((b: any) => b.status === "completed").length,
        });
      })
      .catch(() => {});
    fetch("/api/auth/providers")
      .then((r) => r.json())
      .then((d) => setProviders(d.providers || []))
      .catch(() => {});
    setName(user.name || "");
    setPhone(user.phone || "");
  }, [user]);

  React.useEffect(() => {
    const linked = search.get("linked");
    if (linked) {
      toast.success(`เชื่อมบัญชี ${PROVIDER_LABEL_TH[linked] || linked} กับบัญชีของคุณเรียบร้อยแล้ว`);
      refresh();
    }
    const err = search.get("error");
    if (err) toast.error("เชื่อมบัญชีไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <Spinner />;
  if (!user) {
    return (
      <EmptyState
        icon={<User className="h-7 w-7" />}
        title="ยังไม่ได้เข้าสู่ระบบ"
        desc="เข้าสู่ระบบด้วย Google, LINE, Facebook, Apple, อีเมล/รหัสผ่าน หรือรหัส OTP เพื่อจองคิวและจัดการบัญชีของคุณ"
        action={
          <div className="flex gap-2">
            <Link href="/login"><Button><LogIn className="h-4 w-4" /> เข้าสู่ระบบ</Button></Link>
            <Link href="/register"><Button variant="outline">สมัครสมาชิก</Button></Link>
          </div>
        }
      />
    );
  }

  const isAdmin = user.role === "admin";
  const linkedProviders = user.linkedProviders || [];
  const linkedIds = new Set(linkedProviders.map((p) => p.provider));
  const linkable = providers.filter((p) => p.configured && !linkedIds.has(p.id));
  const hasPassword = !!user.hasPassword;

  const doLogout = async () => {
    await logout();
    toast.success("ออกจากระบบเรียบร้อย");
    router.push("/");
  };

  const saveProfile = async () => {
    if (!name.trim()) return toast.error("กรุณากรอกชื่อ");
    setSavingProfile(true);
    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "บันทึกโปรไฟล์ไม่สำเร็จ");
      await refresh();
      toast.success("บันทึกข้อมูลโปรไฟล์เรียบร้อย");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async () => {
    if (newPassword.length < 6) return toast.error("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
    if (newPassword !== confirmPassword) return toast.error("รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน");
    setSavingPassword(true);
    try {
      const res = await fetch("/api/auth/set-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: newPassword, currentPassword: currentPassword || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ตั้งรหัสผ่านไม่สำเร็จ");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      await refresh();
      toast.success(hasPassword ? "เปลี่ยนรหัสผ่านเรียบร้อย" : "ตั้งรหัสผ่านเรียบร้อย ตอนนี้เข้าสู่ระบบด้วยอีเมล/รหัสผ่านได้ควบคู่กัน");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSavingPassword(false);
    }
  };

  const unlink = async (provider: string, label: string) => {
    if (!confirm(`ยกเลิกการเชื่อม ${label}?\nคุณจะเข้าสู่ระบบด้วยช่องทางนี้ไม่ได้อีก จนกว่าจะเชื่อมใหม่`)) return;
    setUnlinking(provider);
    try {
      const res = await fetch("/api/auth/unlink", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ยกเลิกการเชื่อมไม่สำเร็จ");
      toast.success(data.message || "ยกเลิกการเชื่อมเรียบร้อย");
      await refresh();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setUnlinking(null);
    }
  };

  const primaryLabel = PROVIDER_LABEL_TH[user.authProvider || "email"] || user.authProvider;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-extrabold text-stone-900 dark:text-white">บัญชีของฉัน</h1>

      <Card className="flex items-center gap-4 p-5">
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.avatarUrl} alt={user.name} className="h-16 w-16 shrink-0 rounded-full object-cover" referrerPolicy="no-referrer" />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-amber-700 text-xl font-extrabold text-white dark:bg-amber-600">
            {user.name.slice(0, 2)}
          </div>
        )}
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 text-lg font-extrabold text-stone-900 dark:text-white">
            <span className="truncate">{user.name}</span>
            {isAdmin && (
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-2 py-0.5 text-[11px] font-bold text-white dark:bg-amber-600">
                <ShieldCheck className="h-3 w-3" /> แอดมิน
              </span>
            )}
            {user.emailVerified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                <BadgeCheck className="h-3 w-3" /> อีเมลยืนยันแล้ว
              </span>
            )}
          </p>
          <p className="flex items-center gap-1.5 truncate text-sm text-stone-500"><Mail className="h-4 w-4 shrink-0" /> {user.email || "(ไม่มีอีเมล — เข้าสู่ระบบด้วยเบอร์โทร/LINE)"}</p>
          <p className="flex items-center gap-1.5 text-sm text-stone-500"><Phone className="h-4 w-4 shrink-0" /> {user.phone || "ยังไม่ได้กรอกเบอร์โทร"}</p>
          <p className="mt-0.5 text-xs text-stone-400">ช่องทางหลักที่สมัคร: {primaryLabel}</p>
        </div>
      </Card>

      {stats && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "คิวทั้งหมด", value: stats.total },
            { label: "คิวรอยืนยัน/กำลังจะถึง", value: stats.upcoming },
            { label: "ใช้บริการแล้ว", value: stats.completed },
          ].map((s) => (
            <Card key={s.label} className="p-4 text-center">
              <p className="text-2xl font-extrabold text-amber-700 dark:text-amber-400">{s.value}</p>
              <p className="mt-0.5 text-xs text-stone-500">{s.label}</p>
            </Card>
          ))}
        </div>
      )}

      {/* ช่องทางเข้าสู่ระบบที่เชื่อมไว้ */}
      <Card className="p-5">
        <h2 className="flex items-center gap-2 font-extrabold text-stone-900 dark:text-white">
          <Link2 className="h-5 w-5 text-amber-700 dark:text-amber-400" /> ช่องทางเข้าสู่ระบบของฉัน
        </h2>
        <p className="mt-1 text-xs text-stone-400">ทุกช่องทางด้านล่างเข้าสู่บัญชีเดียวกันและประวัติคิวเดียวกัน — เชื่อมเพิ่มได้ไม่จำกัด (ยกเลิกช่องทางสุดท้ายในระบบไม่ได้)</p>

        <div className="mt-3 space-y-2">
          <div className="flex items-center gap-3 rounded-xl bg-stone-50 px-3.5 py-3 dark:bg-stone-800/60">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900">
              <Mail className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-stone-800 dark:text-stone-100">อีเมล / รหัสผ่าน{hasPassword ? "" : " (ยังไม่ได้ตั้งรหัสผ่าน)"}</p>
              <p className="truncate text-xs text-stone-400">{user.email || "ไม่มีอีเมลในบัญชีนี้"}</p>
            </div>
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
              {hasPassword ? "ใช้งานได้" : "ตั้งรหัสผ่านด้านล่าง"}
            </span>
          </div>

          {linkedProviders.map((p) => (
            <div key={p.provider} className="flex items-center gap-3 rounded-xl bg-stone-50 px-3.5 py-3 dark:bg-stone-800/60">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm dark:bg-stone-900">
                <ProviderIcon id={p.provider} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-stone-800 dark:text-stone-100">{p.label}</p>
                <p className="truncate text-xs text-stone-400">
                  {[p.email || null, `เชื่อมเมื่อ ${formatThaiDateTime(p.createdAt)}`].filter(Boolean).join(" • ")}
                </p>
              </div>
              <Button variant="outline" size="sm" loading={unlinking === p.provider} onClick={() => unlink(p.provider, p.label)} className="shrink-0 text-rose-600 hover:bg-rose-50 dark:text-rose-400">
                <Unlink className="h-3.5 w-3.5" /> ยกเลิกเชื่อม
              </Button>
            </div>
          ))}

          {linkable.length > 0 && (
            <div className="border-t border-dashed border-stone-200 pt-3 dark:border-stone-700">
              <p className="mb-2 text-xs font-bold text-stone-500">เชื่อมช่องทางเพิ่มเติม:</p>
              <div className="flex flex-wrap gap-2">
                {linkable.map((p) => (
                  <a
                    key={p.id}
                    href={`/api/auth/oauth/${p.id}?link=1&next=/account`}
                    className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:border-amber-500 hover:text-amber-800 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-200"
                  >
                    <ProviderIcon id={p.id} className="h-4 w-4" />
                    เชื่อม {p.label}
                  </a>
                ))}
              </div>
            </div>
          )}
          {linkable.length === 0 && providers.length > 0 && !providers.some((p) => p.configured) && (
            <p className="text-xs text-stone-400">ช่องทางโซเชียลยังไม่ได้เปิดใช้บนเซิร์ฟเวอร์นี้ — เมื่อเจ้าของร้านตั้งค่าแล้ว ปุ่มเชื่อมบัญชีจะปรากฏที่นี่</p>
          )}
        </div>
      </Card>

      {/* แก้ไขโปรไฟล์ */}
      <Card className="p-5">
        <h2 className="flex items-center gap-2 font-extrabold text-stone-900 dark:text-white">
          <User className="h-5 w-5 text-amber-700 dark:text-amber-400" /> ข้อมูลส่วนตัว
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Field label="ชื่อที่แสดง">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="ชื่อของคุณ" />
          </Field>
          <Field label="เบอร์โทรศัพท์" hint="ร้านใช้ติดต่อยืนยันคิว (ผู้ใช้ LINE กรอกได้ที่นี่)">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0812345678" inputMode="tel" />
          </Field>
        </div>
        <Button className="mt-3" loading={savingProfile} onClick={saveProfile}>บันทึกข้อมูลส่วนตัว</Button>
      </Card>

      {/* ตั้ง/เปลี่ยนรหัสผ่าน */}
      <Card className="p-5">
        <h2 className="flex items-center gap-2 font-extrabold text-stone-900 dark:text-white">
          <KeyRound className="h-5 w-5 text-amber-700 dark:text-amber-400" /> {hasPassword ? "เปลี่ยนรหัสผ่าน" : "ตั้งรหัสผ่านเข้าสู่ระบบ"}
        </h2>
        {!hasPassword && (
          <p className="mt-1 text-xs leading-relaxed text-stone-400">
            บัญชีของคุณเข้าสู่ระบบด้วยช่องทางสังคมออนไลน์/OTP เป็นหลัก — ตั้งรหัสผ่านไว้เพื่อใช้เข้าสู่ระบบด้วยอีเมล/รหัสผ่านเพิ่มอีกทาง
          </p>
        )}
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {hasPassword && (
            <Field label="รหัสผ่านปัจจุบัน">
              <Input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="รหัสผ่านปัจจุบัน" autoComplete="current-password" />
            </Field>
          )}
          <Field label={hasPassword ? "รหัสผ่านใหม่" : "รหัสผ่านที่ต้องการตั้ง (อย่างน้อย 6 ตัวอักษร)"}>
            <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="รหัสผ่านใหม่" autoComplete="new-password" />
          </Field>
          <Field label="ยืนยันรหัสผ่านใหม่อีกครั้ง">
            <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="กรอกซ้ำอีกครั้ง" autoComplete="new-password" />
          </Field>
        </div>
        <Button className="mt-3" variant="soft" loading={savingPassword} onClick={savePassword}>
          <Lock className="h-4 w-4" /> {hasPassword ? "เปลี่ยนรหัสผ่าน" : "ตั้งรหัสผ่าน"}
        </Button>
        {!hasPassword && user.email && (
          <p className="mt-2 text-xs text-stone-400">
            ลืมรหัสผ่านภายหลังได้ที่{" "}
            <Link href="/forgot-password" className="font-bold text-amber-700 hover:underline dark:text-amber-400">หน้าลืมรหัสผ่าน</Link>{" "}
            (รับรหัสทางอีเมล {user.email})
          </p>
        )}
      </Card>

      <Card className="divide-y divide-stone-100 overflow-hidden dark:divide-stone-800">
        <Link href="/my-bookings" className="flex items-center gap-3 px-5 py-4 hover:bg-stone-50 dark:hover:bg-stone-800/60">
          <CalendarDays className="h-5 w-5 text-amber-700 dark:text-amber-400" />
          <span className="flex-1 text-sm font-semibold">คิวของฉัน / ประวัติการจอง</span>
          <ChevronRight className="h-5 w-5 text-stone-400" />
        </Link>
        {isAdmin && (
          <Link href="/admin" className="flex items-center gap-3 px-5 py-4 hover:bg-stone-50 dark:hover:bg-stone-800/60">
            <ShieldCheck className="h-5 w-5 text-amber-700 dark:text-amber-400" />
            <span className="flex-1 text-sm font-semibold">แดชบอร์ดเจ้าของร้าน</span>
            <ChevronRight className="h-5 w-5 text-stone-400" />
          </Link>
        )}
        <button onClick={toggle} className="flex w-full items-center gap-3 px-5 py-4 text-left hover:bg-stone-50 cursor-pointer dark:hover:bg-stone-800/60">
          {dark ? <Sun className="h-5 w-5 text-amber-600" /> : <Moon className="h-5 w-5 text-amber-700" />}
          <span className="flex-1 text-sm font-semibold">{dark ? "โหมดสว่าง" : "โหมดมืด"}</span>
          <span className="text-xs text-stone-400">แตะเพื่อสลับ</span>
        </button>
      </Card>

      <Button variant="danger" className="w-full" onClick={doLogout}>
        <LogOut className="h-4 w-4" /> ออกจากระบบ
      </Button>
      <p className="text-center text-xs text-stone-400">Mane Studio • ข้อมูลของคุณถูกเก็บอย่างปลอดภัยในเซิร์ฟเวอร์ของร้าน</p>
    </div>
  );
}
