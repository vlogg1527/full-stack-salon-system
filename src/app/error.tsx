"use client";

import * as React from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { Button, Card } from "@/components/ui";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    console.error("[app error]", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-md py-10">
      <Card className="p-6 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-900/30">
          <AlertTriangle className="h-7 w-7" />
        </span>
        <h1 className="mt-3 text-xl font-extrabold text-stone-900 dark:text-white">เกิดข้อผิดพลาดในหน้านี้</h1>
        <p className="mt-1 text-sm text-stone-500">
          ขออภัย ระบบประสบปัญหาขณะโหลดข้อมูล ลองกด "ลองอีกครั้ง" หากยังพบอยู่ กรุณาติดต่อร้านหรือโหลดหน้าใหม่
        </p>
        {error?.digest && <p className="mt-2 text-[11px] text-stone-400">รหัสอ้างอิง: {error.digest}</p>}
        <div className="mt-5 flex gap-2">
          <Button className="flex-1" onClick={reset}>
            <RefreshCw className="h-4 w-4" /> ลองอีกครั้ง
          </Button>
          <a href="/" className="flex-1">
            <Button variant="outline" className="w-full">
              <Home className="h-4 w-4" /> หน้าแรก
            </Button>
          </a>
        </div>
      </Card>
    </div>
  );
}
