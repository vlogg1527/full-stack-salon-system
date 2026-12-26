import { generateSlots } from "@/lib/booking";
import { todayBangkok } from "@/lib/time";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const date = url.searchParams.get("date") || todayBangkok();
  const serviceId = url.searchParams.get("serviceId") || undefined;
  const barberId = url.searchParams.get("barberId") || undefined;
  const result = await generateSlots({ date, serviceId, barberId });
  return Response.json({
    date,
    slots: result.slots,
    closedReason: result.closedReason || null,
    settings: {
      openTime: result.settings.openTime,
      closeTime: result.settings.closeTime,
      slotIntervalMin: result.settings.slotIntervalMin,
      closedWeekdays: result.settings.closedWeekdays,
      advanceDays: result.settings.advanceDays,
    },
    service: result.service
      ? { id: result.service.id, name: result.service.name, durationMin: result.service.durationMin, price: result.service.price }
      : null,
  });
}
