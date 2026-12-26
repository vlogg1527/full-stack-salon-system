import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex min-h-[50dvh] flex-col items-center justify-center gap-3 text-stone-500">
      <Loader2 className="h-7 w-7 animate-spin text-amber-700 dark:text-amber-400" />
      <p className="text-sm font-semibold">กำลังโหลดข้อมูล...</p>
    </div>
  );
}
