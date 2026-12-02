import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { contentRepository } from "@/lib/content/repository";
import { GenreNav } from "@/components/EditorialSite";
import MotionEffects from "@/components/MotionEffects";
import CurrentYear from "@/components/CurrentYear";
import ReadingCalendarView from "@/components/ReadingCalendarView";

export const metadata: Metadata = {
  title: "ปฏิทินการอ่าน (Reading Calendar) | Family JS",
  description:
    "ติดตามบันทึกการอ่านหนังสือรายเดือนและรายปีของ Family JS พร้อมส่งออกเป็นภาพปฏิทินสวยงาม",
};

export default function CalendarPage() {
  return (
    <Suspense
      fallback={
        <div className="bokk calendar-page">
          <MotionEffects />
          <GenreNav active="calendar" />
          <main style={{ padding: "100px 24px", textAlign: "center", color: "#8a7e75" }}>
            <p className="eyebrow" style={{ marginBottom: "12px" }}>
              FAMILY JS / READING CALENDAR
            </p>
            <h2 style={{ fontSize: "1.6rem", color: "#26201c", fontWeight: 600 }}>
              กำลังเปิดปฏิทินการอ่าน...
            </h2>
          </main>
          <footer className="bokk-footer">
            <span>
              FAMILY JS © <CurrentYear />
            </span>
            <Link href="/">หน้าแรก</Link>
            <Link href="/blog">บล็อกทั่วไป</Link>
            <Link href="/about">เกี่ยวกับเรา</Link>
            <span>STORIES · BOOKS · LIFE</span>
          </footer>
        </div>
      }
    >
      <CalendarContent />
    </Suspense>
  );
}

async function CalendarContent() {
  await connection();
  const [logs, profile] = await Promise.all([
    contentRepository.getReadingLogs(),
    contentRepository.getAboutProfile(),
  ]);

  return (
    <div className="bokk calendar-page">
      <MotionEffects />
      <GenreNav active="calendar" />

      <section className="calendar-hero">
        <p className="eyebrow">FAMILY JS · READING TRACKER &amp; WRAP-UP</p>
        <h1>ปฏิทินการอ่าน</h1>
        <p className="calendar-lead">
          บันทึกการเดินทางผ่านหน้ากระดาษในแต่ละเดือนและตลอดทั้งปี ดูภาพรวมหนังสือที่อ่านจบ
          และส่งออกเป็นภาพปฏิทินสำหรับเก็บไว้ดูหรือแชร์ได้ทันที
        </p>
      </section>

      <main className="calendar-page-main">
        <ReadingCalendarView logs={logs} readerName={profile.name || "Family JS"} />
      </main>

      <footer className="bokk-footer">
        <span>
          FAMILY JS © <CurrentYear />
        </span>
        <Link href="/">หน้าแรก</Link>
        <Link href="/blog">บล็อกทั่วไป</Link>
        <Link href="/calendar">ปฏิทินการอ่าน</Link>
        <Link href="/about">เกี่ยวกับเรา</Link>
        <span>STORIES · BOOKS · LIFE</span>
      </footer>
    </div>
  );
}
