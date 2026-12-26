"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Scissors, User, Mail, Phone, Lock } from "lucide-react";
import { Card, Button, Input, Field } from "@/components/ui";
import { toast } from "sonner";
import { useAuth } from "@/components/providers";
import SocialLoginButtons from "@/components/social-login";

function RegisterInner() {
  const router = useRouter();
  const search = useSearchParams();
  const { refresh } = useAuth();
  const [form, setForm] = React.useState({ name: "", email: "", phone: "", password: "" });
  const [loading, setLoading] = React.useState(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 6) return toast.error("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "สมัครสมาชิกไม่สำเร็จ");
      await refresh();
      toast.success("สมัครสมาชิกเรียบร้อย ยินดีต้อนรับสู่ร้านของเรา");
      router.push(search.get("next") || "/book");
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
        <h1 className="mt-3 text-2xl font-extrabold text-stone-900 dark:text-white">สมัครสมาชิก</h1>
        <p className="mt-1 text-sm text-stone-500">ใช้เวลาเพียงนิดเดียว แล้วจองคิวได้ทันที</p>
      </div>
      <Card className="p-6">
        <SocialLoginButtons next={search.get("next")} heading="สมัครด้วยบัญชีโซเชียล (เร็วที่สุด)" />
        <div className="my-5 flex items-center gap-3 text-xs font-bold text-stone-400">
          <span className="h-px flex-1 bg-stone-200 dark:bg-stone-700" /> หรือกรอกข้อมูลด้านล่าง
          <span className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Field label="ชื่อ-นามสกุล *">
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
              <Input required value={form.name} onChange={set("name")} placeholder="เช่น คุณพิมพ์ใจ รักสวย" className="pl-11" autoComplete="name" />
            </div>
          </Field>
          <Field label="อีเมล * (ใช้เข้าสู่ระบบ)">
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
              <Input type="email" required value={form.email} onChange={set("email")} placeholder="you@example.com" className="pl-11" autoComplete="email" />
            </div>
          </Field>
          <Field label="เบอร์โทรศัพท์ *" hint="ร้านจะใช้เบอร์นี้ติดต่อยืนยันคิว">
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
              <Input required value={form.phone} onChange={set("phone")} placeholder="0812345678" className="pl-11" autoComplete="tel" inputMode="tel" />
            </div>
          </Field>
          <Field label="รหัสผ่าน * (อย่างน้อย 6 ตัวอักษร)">
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
              <Input type="password" required value={form.password} onChange={set("password")} placeholder="ตั้งรหัสผ่าน" className="pl-11" autoComplete="new-password" />
            </div>
          </Field>
          <Button type="submit" loading={loading} className="w-full" size="lg">
            สมัครสมาชิกและจองคิวต่อ
          </Button>
        </form>
        <p className="mt-4 text-center text-sm text-stone-500">
          มีบัญชีอยู่แล้ว?{" "}
          <Link href="/login" className="font-bold text-amber-700 hover:underline dark:text-amber-400">
            เข้าสู่ระบบ
          </Link>
        </p>
      </Card>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <React.Suspense fallback={null}>
      <RegisterInner />
    </React.Suspense>
  );
}
