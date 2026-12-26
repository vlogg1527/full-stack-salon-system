"use client";
import * as React from "react";
import { UserRound, Plus, Pencil, Trash2, Phone, Eye, EyeOff, CalendarOff } from "lucide-react";
import { Card, Button, Modal, Input, Textarea, Field, Spinner, Badge, Avatar, apiFetch } from "@/components/ui";
import { AdminGuard } from "@/components/admin";
import { toast } from "sonner";
import { todayBangkok } from "@/lib/time";

const COLORS = ["#b45309", "#be185d", "#0f766e", "#0369a1", "#7c3aed", "#15803d", "#9f1239", "#334155"];

export default function AdminBarbersPage() {
  return (
    <AdminGuard>
      <BarbersInner />
    </AdminGuard>
  );
}

function BarbersInner() {
  const [barbers, setBarbers] = React.useState<any[]>([]);
  const [services, setServices] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [editing, setEditing] = React.useState<any>(null);
  const [form, setForm] = React.useState(blank());
  const [busy, setBusy] = React.useState(false);
  const [offTarget, setOffTarget] = React.useState<any>(null);
  const [offDate, setOffDate] = React.useState(todayBangkok());
  const [offReason, setOffReason] = React.useState("");
  const [offs, setOffs] = React.useState<any[]>([]);

  function blank() {
    return { name: "", nickname: "", phone: "", specialty: "", bio: "", color: COLORS[0], isActive: true, serviceIds: [] as string[] };
  }

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [b, s, h] = await Promise.all([
        apiFetch("/api/barbers?all=1"),
        apiFetch("/api/services?all=1"),
        apiFetch("/api/holidays"),
      ]);
      setBarbers(b.barbers || []);
      setServices(s.services || []);
      setOffs(h.daysOff || []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing({}); setForm(blank()); };
  const openEdit = (b: any) => {
    setEditing(b);
    setForm({
      name: b.name, nickname: b.nickname || "", phone: b.phone || "", specialty: b.specialty || "",
      bio: b.bio || "", color: b.color || COLORS[0], isActive: !!b.isActive, serviceIds: b.serviceIds || [],
    });
  };

  const toggleService = (id: string) => {
    setForm((f) => ({
      ...f,
      serviceIds: f.serviceIds.includes(id) ? f.serviceIds.filter((x) => x !== id) : [...f.serviceIds, id],
    }));
  };

  const save = async () => {
    if (!form.name.trim()) return toast.error("กรุณากรอกชื่อช่าง");
    setBusy(true);
    try {
      if (editing?.id) await apiFetch(`/api/barbers/${editing.id}`, { method: "PATCH", body: JSON.stringify(form) });
      else await apiFetch("/api/barbers", { method: "POST", body: JSON.stringify(form) });
      toast.success("บันทึกข้อมูลช่างเรียบร้อย");
      setEditing(null);
      load();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (b: any) => {
    try {
      await apiFetch(`/api/barbers/${b.id}`, { method: "PATCH", body: JSON.stringify({ isActive: !b.isActive }) });
      toast.success(b.isActive ? "ปิดรับคิวช่างท่านนี้แล้ว" : "เปิดรับคิวช่างท่านนี้แล้ว");
      load();
    } catch (e: any) { toast.error(e.message); }
  };

  const remove = async (b: any) => {
    if (!confirm(`ลบ/ปิดรับคิวช่าง "${b.name}"?\nหากมีประวัติคิวของช่างท่านนี้ ระบบจะปิดรับคิวแทนการลบ`)) return;
    try {
      const d = await apiFetch(`/api/barbers/${b.id}`, { method: "DELETE" });
      toast.success(d.soft ? "ปิดรับคิวช่างเรียบร้อย (มีประวัติคิวอยู่)" : "ลบช่างเรียบร้อย");
      load();
    } catch (e: any) { toast.error(e.message); }
  };

  const addDayOff = async () => {
    if (!offTarget) return;
    try {
      await apiFetch("/api/holidays", {
        method: "POST",
        body: JSON.stringify({ type: "barber", barberId: offTarget.id, date: offDate, reason: offReason || "หยุดพัก" }),
      });
      toast.success(`บันทึกวันหยุดของ ${offTarget.name} เรียบร้อย`);
      setOffTarget(null);
      setOffReason("");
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
            <UserRound className="h-7 w-7 text-amber-700 dark:text-amber-400" /> ช่างทำผม
          </h1>
          <p className="mt-0.5 text-sm text-stone-500">จัดการช่าง บริการที่ทำได้ วันหยุดรายคน และสถานะเปิดรับคิว</p>
        </div>
        <Button onClick={openNew}><Plus className="h-4 w-4" /> เพิ่มช่าง</Button>
      </div>

      {barbers.length === 0 ? (
        <Card className="p-10 text-center text-sm text-stone-400">ยังไม่มีช่างในระบบ กด "เพิ่มช่าง" เพื่อเริ่มใช้งาน</Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {barbers.map((b) => {
            const myOffs = offs.filter((o) => o.barberId === b.id && o.offDate >= todayBangkok());
            return (
              <Card key={b.id} className={`p-4 ${!b.isActive && "opacity-60"}`}>
                <div className="flex items-start gap-3">
                  <Avatar name={b.nickname || b.name} color={b.color} size={52} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-stone-900 dark:text-white">{b.name}</p>
                      <Badge className={b.isActive ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300" : "bg-stone-200 text-stone-600 dark:bg-stone-800 dark:text-stone-400"}>
                        {b.isActive ? "เปิดรับคิว" : "ปิดรับคิว"}
                      </Badge>
                    </div>
                    {b.specialty && <p className="text-xs font-bold text-amber-700 dark:text-amber-400">{b.specialty}</p>}
                    {b.phone && <p className="mt-0.5 flex items-center gap-1 text-xs text-stone-400"><Phone className="h-3.5 w-3.5" /> {b.phone}</p>}
                    {b.bio && <p className="mt-1 line-clamp-2 text-sm text-stone-500">{b.bio}</p>}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(b.serviceIds || []).length === 0 ? (
                    <span className="text-xs text-stone-400">ยังไม่ได้ระบุบริการที่ทำได้ (ระบบถือว่าทำได้ทุกบริการ)</span>
                  ) : (
                    (b.serviceIds || []).map((sid: string) => {
                      const svc = services.find((s) => s.id === sid);
                      return svc ? (
                        <span key={sid} className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">{svc.name}</span>
                      ) : null;
                    })
                  )}
                </div>
                {myOffs.length > 0 && (
                  <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/20 dark:text-amber-300">
                    วันหยุดล่วงหน้า: {myOffs.map((o) => o.offDate).join(", ")}
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2 border-t border-dashed border-stone-200 pt-3 dark:border-stone-700">
                  <Button variant="outline" size="sm" onClick={() => openEdit(b)}><Pencil className="h-3.5 w-3.5" /> แก้ไข</Button>
                  <Button variant="soft" size="sm" onClick={() => { setOffTarget(b); setOffDate(todayBangkok()); }}>
                    <CalendarOff className="h-3.5 w-3.5" /> วันหยุดช่าง
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => toggleActive(b)}>
                    {b.isActive ? <><EyeOff className="h-3.5 w-3.5" /> ปิดรับคิว</> : <><Eye className="h-3.5 w-3.5" /> เปิดรับคิว</>}
                  </Button>
                  <Button variant="ghost" size="sm" className="ml-auto text-rose-600 hover:bg-rose-50 dark:hover:bg-stone-800" onClick={() => remove(b)}>
                    <Trash2 className="h-3.5 w-3.5" /> ลบ
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? `แก้ไขช่าง: ${editing.name}` : "เพิ่มช่างใหม่"} wide>
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Avatar name={form.nickname || form.name || "?"} color={form.color} size={52} />
            <div className="flex-1">
              <Field label="ชื่อช่าง *">
                <Input value={form.name} onChange={set("name")} placeholder="เช่น ช่างมิ้นท์" />
              </Field>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="ชื่อเล่น (ใช้เป็นตัวย่อ)">
              <Input value={form.nickname} onChange={set("nickname")} placeholder="มิ้นท์" />
            </Field>
            <Field label="เบอร์โทรศัพท์ช่าง">
              <Input value={form.phone} onChange={set("phone")} placeholder="08x-xxx-xxxx" />
            </Field>
          </div>
          <Field label="ความถนัดพิเศษ">
            <Input value={form.specialty} onChange={set("specialty")} placeholder="เช่น ตัดผมชาย & แต่งหนวดเครา" />
          </Field>
          <Field label="แนะนำตัวสั้น ๆ (แสดงให้ลูกค้าเห็น)">
            <Textarea value={form.bio} onChange={set("bio")} placeholder="ประสบการณ์ ความถนัด สไตล์การทำงาน..." className="min-h-[72px]" />
          </Field>
          <div>
            <p className="mb-1.5 text-sm font-medium text-stone-700 dark:text-stone-300">บริการที่ช่างท่านนี้ทำได้</p>
            <p className="mb-2 text-xs text-stone-400">หากไม่เลือกเลย ระบบจะถือว่าช่างทำได้ทุกบริการ • เลือกเฉพาะบริการที่ช่างถนัดจริง เพื่อไม่ให้ลูกค้าจองผิดช่าง</p>
            <div className="flex flex-wrap gap-2">
              {services.map((s) => {
                const on = form.serviceIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleService(s.id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-bold cursor-pointer ${on ? "bg-amber-700 text-white dark:bg-amber-600" : "bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300"}`}
                  >
                    {on ? "✓ " : ""}{s.name}
                  </button>
                );
              })}
              {services.length === 0 && <span className="text-sm text-stone-400">ยังไม่มีบริการในระบบ</span>}
            </div>
          </div>
          <Field label="สีประจำช่าง">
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
          <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-stone-700 dark:text-stone-200">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))} className="h-5 w-5 accent-amber-700" />
            เปิดรับคิว (ลูกค้าสามารถเลือกช่างท่านนี้ได้)
          </label>
          <div className="flex gap-2 pt-1">
            <Button variant="outline" className="flex-1" onClick={() => setEditing(null)}>ยกเลิก</Button>
            <Button className="flex-1" loading={busy} onClick={save}>{editing?.id ? "บันทึกการแก้ไข" : "เพิ่มช่าง"}</Button>
          </div>
        </div>
      </Modal>

      <Modal open={!!offTarget} onClose={() => setOffTarget(null)} title={`วันหยุดของ ${offTarget?.name || ""}`}>
        {offTarget && (
          <div className="space-y-4">
            <Input type="date" value={offDate} min={todayBangkok()} onChange={(e) => setOffDate(e.target.value)} />
            <Field label="หมายเหตุวันหยุด">
              <Input value={offReason} onChange={(e) => setOffReason(e.target.value)} placeholder="เช่น หยุดพัก, ไปอบรม, ลากิจ" />
            </Field>
            <p className="text-xs text-stone-400">ในวันนี้ลูกค้าจะไม่สามารถจองคิวกับช่างท่านนี้ได้ ระบบจะแสดงว่า "ช่างหยุดวันนี้"</p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setOffTarget(null)}>ยกเลิก</Button>
              <Button className="flex-1" onClick={addDayOff}><CalendarOff className="h-4 w-4" /> บันทึกวันหยุด</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
