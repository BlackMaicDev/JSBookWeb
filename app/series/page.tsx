import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import Link from "next/link";
import { contentRepository } from "@/lib/content/repository";
import { GenreNav } from "@/components/EditorialSite";
import MotionEffects from "@/components/MotionEffects";
import CurrentYear from "@/components/CurrentYear";
import SeriesMapShowcase from "@/components/SeriesMapShowcase";

export const metadata: Metadata = {
  title: "แผนที่ซีรีส์หนังสือ (Series Map) | Family JS",
  description:
    "สำรวจหนังสือชุดและซีรีส์เรื่องโปรดของ Family JS ในรูปแบบแผนที่เส้นทางการอ่านแบบโต้ตอบ",
};

export default function SeriesPage() {
  return (
    <Suspense
      fallback={
        <div className="bokk series-page">
          <MotionEffects />
          <GenreNav active="series" />
          <main style={{ padding: "100px 24px", textAlign: "center", color: "#8a7e8c" }}>
            <p className="eyebrow" style={{ marginBottom: "12px" }}>
              FAMILY JS / BOOK SERIES ATLAS
            </p>
            <h2 style={{ fontSize: "1.6rem", color: "#26202a", fontWeight: 600 }}>
              กำลังกางแผนที่ซีรีส์หนังสือ...
            </h2>
          </main>
          <footer className="bokk-footer">
            <span>
              FAMILY JS © <CurrentYear />
            </span>
            <Link href="/">หน้าแรก</Link>
            <Link href="/series">ซีรีส์</Link>
            <Link href="/calendar">ปฏิทินการอ่าน</Link>
            <Link href="/about">เกี่ยวกับเรา</Link>
            <span>STORIES · BOOKS · LIFE</span>
          </footer>
        </div>
      }
    >
      <SeriesContent />
    </Suspense>
  );
}

async function SeriesContent() {
  await connection();
  const seriesList = await contentRepository.getBookSeries();

  return (
    <div className="bokk series-page">
      <MotionEffects />
      <GenreNav active="series" />

      <section className="series-hero">
        <p className="eyebrow">FAMILY JS · BOOK SERIES ATLAS</p>
        <h1>แผนที่ซีรีส์หนังสือ</h1>
        <p className="series-lead">
          รวมเรื่องเล่าที่มีมากกว่าหนึ่งเล่ม ร้อยเรียงเป็นแผนที่เส้นทางการอ่านตั้งแต่จุดเริ่มต้นจนถึงเล่มล่าสุด
          คลิกที่แต่ละเล่มบนแผนที่เพื่อดูรายละเอียดและคะแนนความประทับใจได้ทันที
        </p>
      </section>

      <main className="series-page-main">
        <SeriesMapShowcase seriesList={seriesList} />
      </main>

      <footer className="bokk-footer">
        <span>
          FAMILY JS © <CurrentYear />
        </span>
        <Link href="/">หน้าแรก</Link>
        <Link href="/series">ซีรีส์</Link>
        <Link href="/calendar">ปฏิทินการอ่าน</Link>
        <Link href="/blog">บล็อกทั่วไป</Link>
        <Link href="/about">เกี่ยวกับเรา</Link>
        <span>STORIES · BOOKS · LIFE</span>
      </footer>
    </div>
  );
}
