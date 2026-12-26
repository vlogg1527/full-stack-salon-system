"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Scissors, Mail, Lock, LogIn, ShieldCheck, KeyRound, Smartphone, Send, Timer, User } from "lucide-react";
import { Card, Button, Input, Field } from "@/components/ui";
import { toast } from "sonner";
import { useAuth } from "@/components/providers";
import SocialLoginButtons from "@/components/social-login";
import { cn } from "@/lib/utils";

type Mode = "password" | "otp-email" | "otp-phone";

const ERROR_MESSAGES: Record<string, string> = {
  provider_not_configured: "ช่องทางดังกล่าวยังไม่ได้เปิดใช้บนเซิร์ฟเวอร์นี้ (เจ้าของร้านต้องตั้งค่า Client ID/Secret ก่อน)",
  provider_not_found: "ไม่พบช่องทางการเข้าสู่ระบบดังกล่าว",
  oauth_cancelled: "ยกเลิกการเข้าสู่ระบบด้วยช่องทางภายนอก",
  oauth_state: "เซสชันการเข้าสู่ระบบหมดอายุหรือไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง",
  oauth_failed: "เข้าสู่ระบบด้วยช่องทางภายนอกไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
  account_suspended: "บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อร้าน",
  account_linked_other: "บัญชีผู้ให้บริการนี้ถูกผูกกับผู้ใช้อื่นแล้ว",
  link_need_login: "กรุณาเข้าสู่ระบบก่อนเชื่อมบัญชี",
};

function LoginInner() {
  const router = useRouter();
  const search = useSearchParams();
  const { refresh, user } = useAuth();
  const nextParam = search.get("next");

  const [mode, setMode] = React.useState<Mode>("password");
  // password mode
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  // otp mode
  const [destination, setDestination] = React.useState("");
  const [otpName, setOtpName] = React.useState("");
  const [code, setCode] = React.useState("");
  const [otpStep, setOtpStep] = React.useState<"dest" | "code">("dest");
  const [sending, setSending] = React.useState(false);
  const [verifying, setVerifying] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);

  React.useEffect(() => {
    if (user) router.replace(nextParam || "/");
  }, [user, router, nextParam]);

  React.useEffect(() => {
    const err = search.get("error");
    if (err) toast.error(ERROR_MESSAGES[err] || "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
    // แสดงครั้งเดียวตอนเข้ามาจาก OAuth callback
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const finishLogin = async (userData: any, isNew?: boolean) => {
    await refresh();
    if (isNew) toast.success("สมัครบัญชีและเข้าสู่ระบบสำเร็จ ยินดีต้อนรับสู่ร้านของเรา");
    else toast.success(`ยินดีต้อนรับกลับ, ${userData.name}`);
    router.push(nextParam || (userData.role === "admin" ? "/admin" : "/"));
    router.refresh();
  };

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "เข้าสู่ระบบไม่สำเร็จ");
      await finishLogin(data.user);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  const channel = mode === "otp-phone" ? "phone" : "email";

  const requestOtp = async () => {
    if (!destination.trim()) return toast.error(channel === "email" ? "กรุณากรอกอีเมล" : "กรุณากรอกเบอร์โทรศัพท์");
    setSending(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel, destination: destination.trim(), name: otpName.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ส่งรหัสไม่สำเร็จ");
      setOtpStep("code");
      setCooldown(60);
      toast.success(
        channel === "email"
          ? `ส่งรหัส 6 หลักไปยังอีเมล ${destination} แล้ว (มีอายุ 5 นาที)`
          : `ส่งรหัส 6 หลักไปยังเบอร์ ${destination} แล้ว (มีอายุ 5 นาที)`
      );
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifying(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel, destination: destination.trim(), code: code.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ตรวจรหัสไม่สำเร็จ");
      await finishLogin(data.user, data.isNew);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setVerifying(false);
    }
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setOtpStep("dest");
    setCode("");
  };

  const modeTabs: { id: Mode; label: string; icon: any }[] = [
    { id: "password", label: "รหัสผ่าน", icon: KeyRound },
    { id: "otp-email", label: "OTP อีเมล", icon: Mail },
    { id: "otp-phone", label: "OTP โทรศัพท์", icon: Smartphone },
  ];

  return (
    <div className="mx-auto w-full max-w-md pt-4 sm:pt-10">
      <div className="mb-6 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-700 text-white shadow-lg dark:bg-amber-600">
          <Scissors className="h-7 w-7" />
        </span>
        <h1 className="mt-3 text-2xl font-extrabold text-stone-900 dark:text-white">เข้าสู่ระบบ / สมัครสมาชิก</h1>
        <p className="mt-1 text-sm text-stone-500">เลือกช่องทางที่สะดวกที่สุด — ใช้บัญชีเดียวกันทุกช่องทาง</p>
      </div>

      <Card className="p-6">
        <SocialLoginButtons next={nextParam} heading="เข้าสู่ระบบด้วยบัญชีโซเชียล" />

        <div className="my-5 flex items-center gap-3 text-xs font-bold text-stone-400">
          <span className="h-px flex-1 bg-stone-200 dark:bg-stone-700" /> หรือ
          <span className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />
        </div>

        <div className="mb-5 grid grid-cols-3 gap-1 rounded-2xl bg-stone-100 p-1 dark:bg-stone-800" role="tablist" aria-label="วิธีเข้าสู่ระบบ">
          {modeTabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={mode === t.id}
              onClick={() => switchMode(t.id)}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all cursor-pointer sm:text-sm",
                mode === t.id ? "bg-white shadow-sm text-amber-800 dark:bg-stone-900 dark:text-amber-300" : "text-stone-500 hover:text-stone-700 dark:hover:text-stone-200"
              )}
            >
              <t.icon className="h-4 w-4 shrink-0" />
              <span className="hidden min-[400px]:inline">{t.label}</span>
              <span className="min-[400px]:hidden">{t.id === "password" ? "รหัสผ่าน" : "OTP"}</span>
            </button>
          ))}
        </div>

        {mode === "password" && (
          <>
            <form onSubmit={submitPassword} className="space-y-4">
              <Field label="อีเมล">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                  <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="pl-11" autoComplete="email" />
                </div>
              </Field>
              <Field label="รหัสผ่าน">
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                  <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="รหัสผ่านของคุณ" className="pl-11" autoComplete="current-password" />
                </div>
              </Field>
              <div className="flex items-center justify-between">
                <span className="text-xs text-stone-400">จำบัญชีไว้ในเครื่องนี้อย่างปลอดภัย</span>
                <Link href="/forgot-password" className="text-sm font-bold text-amber-700 hover:underline dark:text-amber-400">
                  ลืมรหัสผ่าน?
                </Link>
              </div>
              <Button type="submit" loading={loading} className="w-full" size="lg">
                <LogIn className="h-5 w-5" /> เข้าสู่ระบบ
              </Button>
            </form>
            <p className="mt-4 text-center text-sm text-stone-500">
              ยังไม่มีบัญชีแบบอีเมล/รหัสผ่าน?{" "}
              <Link href={`/register${nextParam ? `?next=${encodeURIComponent(nextParam)}` : ""}`} className="font-bold text-amber-700 hover:underline dark:text-amber-400">
                สมัครสมาชิก
              </Link>
            </p>
            <Card className="mt-4 border-dashed p-4 shadow-none">
              <p className="flex items-center gap-1.5 text-xs font-bold text-stone-500">
                <ShieldCheck className="h-4 w-4 text-amber-700" /> บัญชีเจ้าของร้าน (สำหรับทดสอบระบบแอดมิน)
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <code className="rounded-lg bg-stone-100 px-2 py-1 text-xs dark:bg-stone-800">admin@mane.studio</code>
                <code className="rounded-lg bg-stone-100 px-2 py-1 text-xs dark:bg-stone-800">admin1234</code>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("admin@mane.studio");
                    setPassword("admin1234");
                    toast.info("กรอกข้อมูลแอดมินให้แล้ว กดเข้าสู่ระบบได้เลย");
                  }}
                  className="font-bold text-amber-700 hover:underline cursor-pointer dark:text-amber-400"
                >
                  กรอกให้อัตโนมัติ
                </button>
              </div>
            </Card>
          </>
        )}

        {mode !== "password" && (
          <div>
            {otpStep === "dest" ? (
              <div className="space-y-4">
                <p className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs leading-relaxed text-stone-500 dark:bg-stone-800">
                  {channel === "email"
                    ? "กรอกอีเมลเพื่อรับรหัส 6 หลัก หากยังไม่มีบัญชี ระบบจะสมัครให้อัตโนมัติหลังกรอกรหัสถูกต้อง"
                    : "กรอกเบอร์มือถือเพื่อรับรหัส 6 หลักทาง SMS หากยังไม่มีบัญชี ระบบจะสมัครให้อัตโนมัติหลังกรอกรหัสถูกต้อง"}
                </p>
                <Field label={channel === "email" ? "อีเมล" : "เบอร์โทรศัพท์มือถือ"}>
                  <div className="relative">
                    {channel === "email" ? (
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                    ) : (
                      <Smartphone className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                    )}
                    <Input
                      type={channel === "email" ? "email" : "tel"}
                      inputMode={channel === "email" ? "email" : "tel"}
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      placeholder={channel === "email" ? "you@example.com" : "0812345678"}
                      className="pl-11"
                      autoComplete={channel === "email" ? "email" : "tel"}
                      onKeyDown={(e) => e.key === "Enter" && requestOtp()}
                    />
                  </div>
                </Field>
                <Field label="ชื่อของคุณ (ถ้ายังไม่มีบัญชี ใช้ตั้งชื่อบัญชีใหม่)" hint="เว้นว่างไว้ได้ ระบบจะตั้งชื่อเริ่มต้นให้">
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                    <Input value={otpName} onChange={(e) => setOtpName(e.target.value)} placeholder="เช่น คุณพิมพ์ใจ" className="pl-11" autoComplete="name" />
                  </div>
                </Field>
                <Button type="button" loading={sending} onClick={requestOtp} className="w-full" size="lg" disabled={cooldown > 0}>
                  {cooldown > 0 ? <><Timer className="h-5 w-5" /> รอ {cooldown} วินาที</> : <><Send className="h-5 w-5" /> ส่งรหัส OTP</>}
                </Button>
              </div>
            ) : (
              <form onSubmit={verifyOtp} className="space-y-4">
                <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 dark:bg-emerald-900/15 dark:text-emerald-300">
                  ส่งรหัส 6 หลักไปยัง <b>{destination}</b> แล้ว กรุณากรอกรหัสภายใน 5 นาที
                </p>
                <Field label="รหัส OTP 6 หลัก">
                  <Input
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    className="text-center text-2xl font-extrabold tracking-[0.4em]"
                    maxLength={6}
                    autoFocus
                  />
                </Field>
                <Button type="submit" loading={verifying} className="w-full" size="lg">
                  <LogIn className="h-5 w-5" /> ยืนยันรหัสและเข้าสู่ระบบ
                </Button>
                <div className="flex items-center justify-between text-sm">
                  <button type="button" onClick={() => { setOtpStep("dest"); setCode(""); }} className="font-semibold text-stone-500 hover:underline cursor-pointer">
                    เปลี่ยน {channel === "email" ? "อีเมล" : "เบอร์โทร"}
                  </button>
                  <button
                    type="button"
                    disabled={cooldown > 0 || sending}
                    onClick={requestOtp}
                    className="font-bold text-amber-700 hover:underline disabled:cursor-not-allowed disabled:text-stone-400 cursor-pointer dark:text-amber-400"
                  >
                    {cooldown > 0 ? `ขอรหัสใหม่ใน ${cooldown} วิ` : "ขอรหัสใหม่"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        <p className="mt-5 text-center text-[11px] leading-relaxed text-stone-400">
          การเข้าสู่ระบบด้วย Google/LINE/Facebook/Apple/GitHub จะใช้ข้อมูลชื่อ รูปโปรไฟล์ และอีเมล (ถ้าผู้ให้บริการส่งให้)
          ตามนโยบายของผู้ให้บริการนั้น ๆ โดยอีเมลจะถูกผูกกับบัญชีเดิมของร้านเฉพาะเมื่อผู้ให้บริการยืนยันอีเมลแล้วเท่านั้น
        </p>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <React.Suspense fallback={null}>
      <LoginInner />
    </React.Suspense>
  );
}
