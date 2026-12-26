import Link from "next/link";
import { Scissors, Home, CalendarPlus } from "lucide-react";
import { Button, Card } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-10">
      <Card className="p-6 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-700 text-white dark:bg-amber-600">
          <Scissors className="h-7 w-7" />
        </span>
        <h1 className="mt-3 text-xl font-extrabold text-stone-900 dark:text-white">ไม่พบหน้าที่คุณต้องการ (404)</h1>
        <p className="mt-1 text-sm text-stone-500">
          ลิงก์นี้อาจถูกลบหรือย้ายไปแล้ว ลองกลับไปหน้าแรกหรือจองคิวใหม่ได้เลย
        </p>
        <div className="mt-5 flex gap-2">
          <Link href="/" className="flex-1">
            <Button variant="outline" className="w-full">
              <Home className="h-4 w-4" /> หน้าแรก
            </Button>
          </Link>
          <Link href="/book" className="flex-1">
            <Button className="w-full">
              <CalendarPlus className="h-4 w-4" /> จองคิว
            </Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
