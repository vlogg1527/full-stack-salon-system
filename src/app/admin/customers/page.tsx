"use client";
import * as React from "react";
import Link from "next/link";
import { Users, Search, Phone, Mail, CalendarDays, Wallet, UserCheck, UserRound, Pencil, Ban, CheckCircle2, Trash2 } from "lucide-react";
import { Card, Input, Spinner, Button, Avatar, Modal, Field } from "@/components/ui";
import { AdminGuard } from "@/components/admin";
import { fmtBaht } from "@/lib/utils";
import { formatThaiDate, formatThaiDateTime } from "@/lib/time";
import { toast } from "sonner";

export default function AdminCustomersPage() {
  return (
    <AdminGuard>
      <CustomersInner />
    </AdminGuard>
  );
}

function CustomersInner() {
  const [customers, setCustomers] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [q, setQ] = React.useState("");
  const [expanded, setExpanded] = React.useState<string | null>(null);
  const [editing, setEditing] = React.useState<any>(null);
  const [form, setForm] = React.useState({ name: "", phone: "" });
  const [busy, setBusy] = React.useState(false);

  const load = React.useCallback(async (query = "") => {
    setLoading(true);
    try {
      const res = await fetch(`/api/customers${query ? `?q=${encodeURIComponent(query)}` : ""}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "โหลดข้อมูลไม่สำเร็จ");
      setCustomers(d.customers || []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const search = () => load(q.trim());

  const openEdit = (c: any) => {
    setEditing(c);
    setForm({ name: c.name || "", phone: c.phone || "" });
  };

  const saveCustomer = async () => {
    if (!editing) return;
    if (!form.name.trim()) return toast.error("กรุณากรอกชื่อลูกค้า");
    setBusy(true);
    try {
      const res = await fetch(`/api/customers/${editing.userId || editing.key.replace(/^[up]:/, "")}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: form.name.trim(), phone: form.phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "บันทึกไม่สำเร็จ");
      toast.success("บันทึกข้อมูลลูกค้าเรียบร้อย");
      setEditing(null);
      load(q.trim());
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleSuspend = async (c: any) => {
    const id = c.userId || c.key.replace(/^[up]:/, "");
    const nextActive = c.isActive === false ? true : false;
    if (!confirm(nextActive ? "เปิดใช้งานบัญชีลูกค้าท่านนี้อีกครั้ง?" : "ระงับบัญชีลูกค้าท่านนี้?\nลูกค้าจะเข้าสู่ระบบไม่ได้และจองคิวใหม่ไม่ได้ (คิวเดิมยังอยู่)")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/customers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ดำเนินการไม่สำเร็จ");
      toast.success(nextActive ? "เปิดใช้งานบัญชีเรียบร้อย" : "ระงับบัญชีเรียบร้อย");
      load(q.trim());
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const removeCustomer = async (c: any) => {
    const id = c.userId || c.key.replace(/^[up]:/, "");
    if (!confirm("ลบข้อมูลลูกค้าท่านนี้?\nหากมีประวัติคิว ระบบจะระงับบัญชีแทนการลบ เพื่อรักษาประวัติการจอง")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/customers/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ลบไม่สำเร็จ");
      toast.success(data.soft ? "ระงับบัญชีเรียบร้อย (มีประวัติคิวอยู่)" : "ลบข้อมูลลูกค้าเรียบร้อย");
      load(q.trim());
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading && !customers.length) return <Spinner />;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-extrabold text-stone-900 dark:text-white">
          <Users className="h-7 w-7 text-amber-700 dark:text-amber-400" /> ข้อมูลลูกค้า
        </h1>
        <p className="mt-0.5 text-sm text-stone-500">
          รวมลูกค้าสมาชิกและลูกค้า walk-in จากประวัติคิวทั้งหมด ({customers.length} ท่าน)
        </p>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-stone-400" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && search()}
            placeholder="ค้นหาจากชื่อ เบอร์โทร หรืออีเมล..."
            className="pl-11"
          />
        </div>
        <Button onClick={search} loading={loading}><Search className="h-4 w-4" /> ค้นหา</Button>
        {q && (
          <Button variant="outline" onClick={() => { setQ(""); load(""); }}>ล้างค่า</Button>
        )}
      </div>

      {loading ? (
        <Spinner />
      ) : customers.length === 0 ? (
        <Card className="p-10 text-center">
          <Users className="mx-auto h-9 w-9 text-stone-300" />
          <p className="mt-2 font-bold text-stone-700 dark:text-stone-200">ไม่พบข้อมูลลูกค้า</p>
          <p className="text-sm text-stone-400">เมื่อมีลูกค้าจองคิวผ่านระบบหรือ walk-in ข้อมูลจะรวมที่นี่โดยอัตโนมัติ</p>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {customers.map((c) => (
            <Card key={c.key} className="overflow-hidden">
              <button
                onClick={() => setExpanded(expanded === c.key ? null : c.key)}
                className="flex w-full items-center gap-3 p-4 text-left cursor-pointer"
              >
                <Avatar name={c.name} color="#92400e" size={44} />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-bold text-stone-900 dark:text-white">
                    <span className="truncate">{c.name}</span>
                    {c.userId ? (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                        <UserCheck className="h-3 w-3" /> สมาชิก
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-stone-100 px-1.5 py-0.5 text-[10px] font-bold text-stone-500 dark:bg-stone-800">
                        <UserRound className="h-3 w-3" /> Walk-in
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-stone-400">
                    {[c.phone, c.email].filter(Boolean).join(" • ") || "-"}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-extrabold text-amber-700 dark:text-amber-400">{fmtBaht(c.totalSpent || 0)}</p>
                  <p className="text-[10px] text-stone-400">{c.visitCount} ครั้ง • ค้าง {c.upcomingCount} คิว</p>
                </div>
              </button>

              {expanded === c.key && (
                <div className="border-t border-stone-100 px-4 py-3.5 dark:border-stone-800">
                  <div className="grid gap-2 text-sm sm:grid-cols-2">
                    <p className="flex items-center gap-2 text-stone-600 dark:text-stone-300"><Phone className="h-4 w-4 text-amber-700" /> {c.phone || "-"}</p>
                    <p className="flex items-center gap-2 text-stone-600 dark:text-stone-300"><Mail className="h-4 w-4 text-amber-700" /> {c.email || "(ไม่มีอีเมล — ลูกค้า walk-in)"}</p>
                    <p className="flex items-center gap-2 text-stone-600 dark:text-stone-300"><CalendarDays className="h-4 w-4 text-amber-700" /> ใช้บริการแล้ว {c.completedCount} ครั้ง</p>
                    <p className="flex items-center gap-2 text-stone-600 dark:text-stone-300"><Wallet className="h-4 w-4 text-amber-700" /> ยอดใช้จ่ายรวม {fmtBaht(c.totalSpent || 0)}</p>
                    <p className="text-stone-500 sm:col-span-2">
                      ล่าสุด: {c.lastVisit ? `${formatThaiDate(c.lastVisit.bookingDate)} เวลา ${c.lastVisit.startTime} น. (${c.lastVisit.status})` : "-"}
                      {"  •  "}สมัคร/เข้าครั้งแรก: {formatThaiDateTime(c.createdAt)}
                    </p>
                    {c.nextBooking && (
                      <p className="rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-900 dark:bg-amber-900/15 dark:text-amber-300 sm:col-span-2">
                        คิวถัดไป: {formatThaiDate(c.nextBooking.bookingDate)} เวลา {c.nextBooking.startTime} น. • รหัส {c.nextBooking.code}
                      </p>
                    )}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {c.phone && (
                      <a href={`tel:${c.phone.replace(/[^0-9+]/g, "")}`}>
                        <Button variant="soft" size="sm"><Phone className="h-3.5 w-3.5" /> โทรหาลูกค้า</Button>
                      </a>
                    )}
                    <Link href="/admin/bookings">
                      <Button variant="outline" size="sm"><CalendarDays className="h-3.5 w-3.5" /> ดู/จัดการคิวทั้งหมด</Button>
                    </Link>
                    {c.userId && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => openEdit(c)}>
                          <Pencil className="h-3.5 w-3.5" /> แก้ไขข้อมูล
                        </Button>
                        <Button variant="ghost" size="sm" loading={busy} onClick={() => toggleSuspend(c)}>
                          {c.isActive === false
                            ? <><CheckCircle2 className="h-3.5 w-3.5" /> เปิดใช้งานบัญชี</>
                            : <><Ban className="h-3.5 w-3.5" /> ระงับบัญชี</>}
                        </Button>
                        <Button variant="ghost" size="sm" loading={busy} className="text-rose-600 hover:bg-rose-50 dark:hover:bg-stone-800" onClick={() => removeCustomer(c)}>
                          <Trash2 className="h-3.5 w-3.5" /> ลบ
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={`แก้ไขข้อมูลลูกค้า: ${editing?.name || ""}`}>
        {editing && (
          <div className="space-y-4">
            <Field label="ชื่อลูกค้า">
              <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="ชื่อลูกค้า" />
            </Field>
            <Field label="เบอร์โทรศัพท์" hint="ใช้ติดต่อยืนยันคิวและเข้าสู่ระบบด้วย OTP">
              <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="0812345678" inputMode="tel" />
            </Field>
            <p className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs text-stone-500 dark:bg-stone-800">
              ช่องทางที่ลูกค้าใช้เข้าสู่ระบบ: {editing.authProvider || "-"}
              {editing.email ? ` • ${editing.email}` : ""}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setEditing(null)}>ยกเลิก</Button>
              <Button className="flex-1" loading={busy} onClick={saveCustomer}>บันทึกข้อมูล</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
