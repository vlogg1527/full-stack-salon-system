"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Scissors, Mail, Lock, KeyRound, Send, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Card, Button, Input, Field } from "@/components/ui";
import { toast } from "sonner";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = React.useState<"email" | "reset">("email");
  const [email, setEmail] = React.useState("");
  const [code, setCode] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const requestCode = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return toast.error("กรุณากรอกอีเมลให้ถูกต้อง");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ส่งรหัสไม่สำเร็จ");
      toast.success(data.message || "ส่งรหัสไปยังอีเมลแล้ว");
      setStep("reset");
      setCooldown(60);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  const reset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) return toast.error("กรุณากรอกรหัส 6 หลัก");
    if (newPassword.length < 6) return toast.error("รหัสผ่านใหม่ต้องมีอย่างน้อย 6 ตัวอักษร");
    if (newPassword !== confirmPassword) return toast.error("รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: code.trim(), newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ตั้งรหัสผ่านใหม่ไม่สำเร็จ");
      toast.success("ตั้งรหัสผ่านใหม่เรียบร้อย เข้าสู่ระบบแล้ว");
      router.push(data.role === "admin" ? "/admin" : "/");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md pt-4 sm:pt-10">
      <div className="mb-6 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-700 text-white shadow-lg dark:bg-amber-600">
          <Scissors className="h-7 w-7" />
        </span>
        <h1 className="mt-3 text-2xl font-extrabold text-stone-900 dark:text-white">ลืมรหัสผ่าน?</h1>
        <p className="mt-1 text-sm text-stone-500">รับรหัส 6 หลักทางอีเมล แล้วตั้งรหัสผ่านใหม่ได้ทันที</p>
      </div>

      <Card className="p-6">
        {step === "email" ? (
          <div className="space-y-4">
            <Field label="อีเมลของบัญชี" hint="หากอีเมลนี้ไม่มีบัญชีในระบบ เราจะตอบแบบเดียวกันเพื่อความปลอดภัยของคุณ">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="pl-11"
                  autoComplete="email"
                  onKeyDown={(e) => e.key === "Enter" && requestCode()}
                />
              </div>
            </Field>
            <Button type="button" onClick={requestCode} loading={loading} className="w-full" size="lg">
              <Send className="h-5 w-5" /> ส่งรหัสตั้งรหัสผ่านใหม่
            </Button>
            <p className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs leading-relaxed text-stone-500 dark:bg-stone-800">
              บัญชีที่สมัครด้วย Google/LINE/Facebook/Apple/GitHub หรือ OTP จะไม่มีรหัสผ่านเดิม —
              กรอกรหัสจากหน้านี้เพื่อ <b>ตั้งรหัสผ่านครั้งแรก</b> แล้วใช้เข้าสู่ระบบด้วยอีเมล/รหัสผ่านควบคู่กับช่องทางเดิมได้
            </p>
          </div>
        ) : (
          <form onSubmit={reset} className="space-y-4">
            <p className="rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 dark:bg-emerald-900/15 dark:text-emerald-300">
              ส่งรหัส 6 หลักไปยัง <b>{email}</b> แล้ว (มีอายุ 5 นาที)
            </p>
            <Field label="รหัส 6 หลักจากอีเมล">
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
            <Field label="รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)">
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="รหัสผ่านใหม่" className="pl-11" autoComplete="new-password" />
              </div>
            </Field>
            <Field label="ยืนยันรหัสผ่านใหม่">
              <div className="relative">
                <CheckCircle2 className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
                <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="กรอกรหัสผ่านใหม่อีกครั้ง" className="pl-11" autoComplete="new-password" />
              </div>
            </Field>
            <Button type="submit" loading={loading} className="w-full" size="lg">
              <KeyRound className="h-5 w-5" /> ตั้งรหัสผ่านใหม่และเข้าสู่ระบบ
            </Button>
            <div className="flex items-center justify-between text-sm">
              <button type="button" onClick={() => setStep("email")} className="inline-flex items-center gap-1 font-semibold text-stone-500 hover:underline cursor-pointer">
                <ArrowLeft className="h-4 w-4" /> เปลี่ยนอีเมล
              </button>
              <button
                type="button"
                disabled={cooldown > 0}
                onClick={requestCode}
                className="font-bold text-amber-700 hover:underline disabled:cursor-not-allowed disabled:text-stone-400 cursor-pointer dark:text-amber-400"
              >
                {cooldown > 0 ? `ขอรหัสใหม่ใน ${cooldown} วิ` : "ขอรหัสใหม่"}
              </button>
            </div>
          </form>
        )}
      </Card>

      <p className="mt-4 text-center text-sm text-stone-500">
        <Link href="/login" className="font-bold text-amber-700 hover:underline dark:text-amber-400">
          ← กลับไปหน้าเข้าสู่ระบบ
        </Link>
      </p>
    </div>
  );
}
