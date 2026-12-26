"use client";
import * as React from "react";
import { Sparkles, Plus, Pencil, Trash2, Scissors, Timer, Wallet, Eye, EyeOff } from "lucide-react";
import { Card, Button, Modal, Input, Textarea, Field, Spinner, Badge, apiFetch } from "@/components/ui";
import { AdminGuard } from "@/components/admin";
import { fmtBaht } from "@/lib/utils";
import { toast } from "sonner";

const COLORS = ["#b45309", "#be185d", "#0f766e", "#7c3aed", "#0369a1", "#334155", "#15803d", "#92400e", "#9f1239"];

export default function AdminServicesPage() {
  return (
    <AdminGuard>
      <ServicesInner />
    </AdminGuard>
  );
}

function ServicesInner() {
  const [services, setServices] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [editing, setEditing] = React.useState<any>(null); // null=ปิด, {}=ใหม่
  const [form, setForm] = React.useState(blank());
  const [busy, setBusy] = React.useState(false);

  function blank() {
    return { name: "", description: "", category: "ทั่วไป", price: "", durationMin: "60", color: COLORS[0], isActive: true, sortOrder: 0 };
  }

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const d = await apiFetch("/api/services?all=1");
      setServices(d.services || []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing({}); setForm(blank()); };
  const openEdit = (s: any) => {
    setEditing(s);
    setForm({
      name: s.name, description: s.description || "", category: s.category || "ทั่วไป",
      price: String(s.price), durationMin: String(s.durationMin), color: s.color || COLORS[0],
      isActive: !!s.isActive, sortOrder: s.sortOrder || 0,
    });
  };

  const save = async () => {
    if (!form.name.trim()) return toast.error("กรุณากรอกชื่อบริการ");
    if (Number(form.price) < 0 || form.price === "") return toast.error("กรุณากรอกราคาที่ถูกต้อง");
    if (Number(form.durationMin) < 5) return toast.error("ระยะเวลาต้องอย่างน้อย 5 นาที");
    setBusy(true);
    try {
      const payload = { ...form, price: Number(form.price), durationMin: Number(form.durationMin), sortOrder: Number(form.sortOrder || 0) };
      if (editing?.id) await apiFetch(`/api/services/${editing.id}`, { method: "PATCH", body: JSON.stringify(payload) });
      else await apiFetch("/api/services", { method: "POST", body: JSON.stringify(payload) });
      toast.success("บันทึกบริการเรียบร้อย");
      setEditing(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (s: any) => {
    try {
      await apiFetch(`/api/services/${s.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !s.isActive }) });
      toast.success(s.isActive ? "ปิดบริการแล้ว (ลูกค้าจะจองไม่ได้)" : "เปิดบริการแล้ว");
      load();
    } catch (e: any) { toast.error(e.message); }
  };

  const remove = async (s: any) => {
    if (!confirm(`ลบ/ปิดบริการ "${s.name}"?\nหากมีประวัติคิวของบริการนี้ ระบบจะปิดบริการแทนการลบ เพื่อรักษาประวัติ`)) return;
    try {
      const d = await apiFetch(`/api/services/${s.id}`, { method: "DELETE" });
      toast.success(d.soft ? "ปิดบริการเรียบร้อย (มีประวัติคิวอยู่)" : "ลบบริการเรียบร้อย");
      load();
    } catch (e: any) { toast.error(e.message); }
  };

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (loading) return <Spinner />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-stone-900 dark:text-white">
            <Sparkles className="h-7 w-7 text-amber-700 dark:text-amber-400" /> บริการ & ราคา
          </h1>
          <p className="mt-0.5 text-sm text-stone-500">จัดการเมนูบริการ ราคา และระยะเวลาที่ใช้ต่อคิว (ระบบใช้คำนวณเวลาสิ้นสุดอัตโนมัติ)</p>
        </div>
        <Button onClick={openNew}><Plus className="h-4 w-4" /> เพิ่มบริการ</Button>
      </div>

      {services.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="font-bold text-stone-700 dark:text-stone-200">ยังไม่มีบริการในระบบ</p>
          <p className="text-sm text-stone-400">กด "เพิ่มบริการ" เพื่อสร้างเมนูแรกของร้าน</p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {services.map((s) => (
            <Card key={s.id} className={`p-4 ${!s.isActive && "opacity-60"}`}>
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white" style={{ backgroundColor: s.color || "#b45309" }}>
                  <Scissors className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-stone-900 dark:text-white">{s.name}</p>
                    <Badge className={s.isActive ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-stone-200 text-stone-600 dark:bg-stone-800 dark:text-stone-400"}>
                      {s.isActive ? "เปิดให้บริการ" : "ปิดให้บริการ"}
                    </Badge>
                    {s.category && <Badge className="bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300">{s.category}</Badge>}
                  </div>
                  {s.description && <p className="mt-0.5 line-clamp-2 text-sm text-stone-500">{s.description}</p>}
                  <p className="mt-2 flex flex-wrap gap-x-4 text-sm">
                    <span className="inline-flex items-center gap-1 font-extrabold text-amber-700 dark:text-amber-400"><Wallet className="h-4 w-4" /> {fmtBaht(s.price)}</span>
                    <span className="inline-flex items-center gap-1 text-stone-500"><Timer className="h-4 w-4" /> {s.durationMin} นาที</span>
                    <span className="text-stone-400">{s.barberCount || 0} ช่างทำได้</span>
                  </p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2 border-t border-dashed border-stone-200 pt-3 dark:border-stone-700">
                <Button variant="outline" size="sm" onClick={() => openEdit(s)}><Pencil className="h-3.5 w-3.5" /> แก้ไข</Button>
                <Button variant="ghost" size="sm" onClick={() => toggleActive(s)}>
                  {s.isActive ? <><EyeOff className="h-3.5 w-3.5" /> ปิดบริการ</> : <><Eye className="h-3.5 w-3.5" /> เปิดบริการ</>}
                </Button>
                <Button variant="ghost" size="sm" className="ml-auto text-rose-600 hover:bg-rose-50 dark:hover:bg-stone-800" onClick={() => remove(s)}>
                  <Trash2 className="h-3.5 w-3.5" /> ลบ
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? `แก้ไขบริการ: ${editing.name}` : "เพิ่มบริการใหม่"} wide>
        <div className="space-y-4">
          <Field label="ชื่อบริการ *">
            <Input value={form.name} onChange={set("name")} placeholder="เช่น ตัดผมหญิง, ทำสีผม" />
          </Field>
          <Field label="คำอธิบายบริการ">
            <Textarea value={form.description} onChange={set("description")} placeholder="รายละเอียดที่ลูกค้าจะเห็น เช่น รวมสระและไดร์จัดทรง" className="min-h-[76px]" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="ราคา (บาท) *">
              <Input type="number" min={0} value={form.price} onChange={set("price")} placeholder="450" inputMode="numeric" />
            </Field>
            <Field label="ระยะเวลา (นาที) *" hint="ใช้คำนวณเวลาสิ้นสุดของคิว">
              <Input type="number" min={5} step={5} value={form.durationMin} onChange={set("durationMin")} placeholder="60" inputMode="numeric" />
            </Field>
            <Field label="หมวดหมู่">
              <Input value={form.category} onChange={set("category")} placeholder="ตัดผม / ทำสี / บำรุงผม" />
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="สีไอคอนบริการ">
              <div className="flex flex-wrap gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, color: c }))}
                    className={`h-9 w-9 rounded-full border-2 cursor-pointer ${form.color === c ? "border-stone-900 scale-110 dark:border-white" : "border-transparent"}`}
                    style={{ backgroundColor: c }}
                    aria-label={c}
                  />
                ))}
              </div>
            </Field>
            <Field label="ลำดับการแสดงผล">
              <Input type="number" value={form.sortOrder} onChange={set("sortOrder")} />
            </Field>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-stone-700 dark:text-stone-200">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} className="h-5 w-5 accent-amber-700" />
            เปิดให้บริการ (ลูกค้าสามารถจองบริการนี้ได้)
          </label>
          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1" onClick={() => setEditing(null)}>ยกเลิก</Button>
            <Button className="flex-1" loading={busy} onClick={save}>{editing?.id ? "บันทึกการแก้ไข" : "เพิ่มบริการ"}</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
