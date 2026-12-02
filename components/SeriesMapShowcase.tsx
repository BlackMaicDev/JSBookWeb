"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Crown,
  Flag,
  Map as MapIcon,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import type {
  BookSeriesData,
  BookSeriesItem,
  SeriesMapTheme,
} from "@/lib/content/repository";
import { GENRE_THEMES, type GenreId } from "@/lib/genres-data";

export const SERIES_THEME_META: Record<
  SeriesMapTheme,
  { label: string; desc: string; swatch: string }
> = {
  noir: {
    label: "Noir สืบสวน",
    desc: "มืดขรึม แดงเลือดนก & ทอง",
    swatch: "linear-gradient(135deg, #271b24, #8f2d3c)",
  },
  parchment: {
    label: "Parchment แผนที่โบราณ",
    desc: "กระดาษเก่า อบอุ่นคลาสสิก",
    swatch: "linear-gradient(135deg, #efe2c8, #b07a42)",
  },
  jade: {
    label: "Jade กำลังภายใน",
    desc: "หยกเข้ม หมอกภูเขา & ทองคำ",
    swatch: "linear-gradient(135deg, #1b3630, #4d8a72)",
  },
  rose: {
    label: "Rose โรแมนซ์",
    desc: "กลีบกุหลาบละมุน & ประกายดาว",
    swatch: "linear-gradient(135deg, #fce8ee, #c26a86)",
  },
  aurora: {
    label: "Aurora แฟนตาซี",
    desc: "ห้วงจักรวาล ม่วงคราม & ฟ้าไซเบอร์",
    swatch: "linear-gradient(135deg, #1b1736, #6f52c4)",
  },
};

const BOOKS_PER_ROW = 3;

function chunkItems<T>(arr: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    rows.push(arr.slice(i, i + size));
  }
  return rows;
}

function getSeriesStats(series: BookSeriesData) {
  const total = series.items.length;
  const readItems = series.items.filter((it) => it.book?.rating != null);
  const readCount = readItems.length;
  const percent = total > 0 ? Math.round((readCount / total) * 100) : 0;
  const avgRating =
    readCount > 0
      ? readItems.reduce((sum, it) => sum + (it.book?.rating || 0), 0) /
        readCount
      : null;
  return { total, readCount, percent, avgRating };
}

export default function SeriesMapShowcase({
  seriesList,
}: {
  seriesList: BookSeriesData[];
}) {
  const [activeId, setActiveId] = useState<string>(seriesList[0]?.id || "");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const activeSeries = useMemo(
    () => seriesList.find((s) => s.id === activeId) || seriesList[0] || null,
    [seriesList, activeId],
  );

  const snakeRows = useMemo(
    () => (activeSeries ? chunkItems(activeSeries.items, BOOKS_PER_ROW) : []),
    [activeSeries],
  );

  const activeStats = useMemo(
    () => (activeSeries ? getSeriesStats(activeSeries) : null),
    [activeSeries],
  );

  const selectedItem: BookSeriesItem | null =
    activeSeries && selectedIndex !== null
      ? activeSeries.items[selectedIndex] || null
      : null;

  if (seriesList.length === 0) {
    return (
      <div className="series-empty-atlas">
        <div className="series-empty-compass" aria-hidden="true">
          <Compass size={44} />
        </div>
        <h2>ยังไม่มีแผนที่ซีรีส์หนังสือ</h2>
        <p>
          เข้าไปสร้างซีรีส์แรกของคุณในแผงจัดการ เลือกหนังสือที่อยู่ในชุดเดียวกัน
          เรียงลำดับเล่ม แล้วหน้านี้จะสร้างแผนที่เส้นทางการอ่านให้สวยงามอัตโนมัติ
        </p>
        <Link href="/admin" className="series-empty-cta">
          <MapIcon size={17} /> ไปสร้างซีรีส์ในแผงจัดการ
        </Link>
      </div>
    );
  }

  return (
    <div className="series-showcase">
      {/* Atlas Directory Selector */}
      <section className="series-atlas-strip" aria-label="เลือกซีรีส์ที่ต้องการดูแผนที่">
        <div className="series-strip-head">
          <span>
            <Compass size={15} /> ATLAS DIRECTORY · {seriesList.length} ซีรีส์
          </span>
          <small>คลิกเลือกซีรีส์เพื่อเปิดแผนที่เส้นทาง</small>
        </div>
        <div className="series-cards-grid">
          {seriesList.map((series) => {
            const st = getSeriesStats(series);
            const isActive = activeSeries?.id === series.id;
            return (
              <button
                key={series.id}
                type="button"
                className={`series-atlas-card theme-chip-${series.theme} ${isActive ? "is-active" : ""}`}
                onClick={() => {
                  setActiveId(series.id);
                  setSelectedIndex(null);
                }}
              >
                <div className="series-card-stack" aria-hidden="true">
                  {series.items.slice(0, 4).map((it, idx) => (
                    <span
                      key={it.id}
                      className="series-stack-book"
                      style={{ "--stack-i": idx } as React.CSSProperties}
                    >
                      {it.book?.cover_url ? (
                        <img
                          src={it.book.cover_url}
                          alt=""
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <span
                          className={`series-mini-fallback genre-${it.book?.genre_slug || "crime"}`}
                        >
                          {it.volume_number}
                        </span>
                      )}
                    </span>
                  ))}
                  {series.items.length === 0 && (
                    <span className="series-stack-empty">
                      <BookOpen size={18} />
                    </span>
                  )}
                </div>

                <div className="series-card-meta">
                  <div className="series-card-top">
                    <strong>{series.title}</strong>
                    <span className="series-card-count">{st.total} เล่ม</span>
                  </div>
                  {series.subtitle && (
                    <p className="series-card-sub">{series.subtitle}</p>
                  )}
                  <div className="series-card-progress">
                    <div className="series-progress-track">
                      <span style={{ width: `${st.percent}%` }} />
                    </div>
                    <small>
                      อ่านแล้ว {st.readCount}/{st.total} เล่ม
                    </small>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Grand Winding Series Map */}
      {activeSeries && activeStats && (
        <section
          className={`series-map-board series-theme-${activeSeries.theme}`}
          aria-labelledby="active-series-title"
        >
          {/* Decorative Map Grid & Compass Watermark */}
          <div className="series-map-texture" aria-hidden="true" />
          <svg
            className="series-compass-rose"
            viewBox="0 0 120 120"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="60" cy="60" r="52" stroke="currentColor" strokeWidth="1" strokeDasharray="4 4" />
            <circle cx="60" cy="60" r="38" stroke="currentColor" strokeWidth="0.8" />
            <path d="M60 6 L68 52 L114 60 L68 68 L60 114 L52 68 L6 60 L52 52 Z" stroke="currentColor" strokeWidth="1.2" />
            <circle cx="60" cy="60" r="5" fill="currentColor" />
          </svg>

          {/* Series Header Banner */}
          <header className="series-map-header">
            <div className="series-map-title-block">
              <span className="series-map-eyebrow">
                <MapIcon size={14} /> SERIES JOURNEY MAP ·{" "}
                {SERIES_THEME_META[activeSeries.theme].label}
              </span>
              <h2 id="active-series-title">{activeSeries.title}</h2>
              {activeSeries.subtitle && (
                <p className="series-map-subtitle">{activeSeries.subtitle}</p>
              )}
              {activeSeries.description && (
                <p className="series-map-desc">{activeSeries.description}</p>
              )}
            </div>

            <div className="series-map-kpi">
              <div className="series-kpi-box">
                <span>จำนวนทั้งหมด</span>
                <strong>
                  {activeStats.total} <small>เล่ม</small>
                </strong>
              </div>
              <div className="series-kpi-box">
                <span>ความคืบหน้า</span>
                <strong>
                  {activeStats.percent}
                  <small>%</small>
                </strong>
                <div className="series-kpi-bar">
                  <span style={{ width: `${activeStats.percent}%` }} />
                </div>
              </div>
              <div className="series-kpi-box">
                <span>คะแนนเฉลี่ย</span>
                <strong>
                  {activeStats.avgRating !== null
                    ? `★ ${activeStats.avgRating.toFixed(1)}`
                    : "—"}
                </strong>
              </div>
            </div>
          </header>

          {/* The Winding S-Curve Map Trail */}
          {activeSeries.items.length === 0 ? (
            <div className="series-map-no-books">
              <Sparkles size={26} />
              <p>ซีรีส์นี้ยังไม่มีหนังสือบนเส้นทาง เข้าไปเพิ่มเล่มในแผงจัดการได้เลย</p>
            </div>
          ) : (
            <div className="series-trail">
              {snakeRows.map((rowItems, rowIdx) => {
                const isReversed = rowIdx % 2 === 1;
                const hasNextRow = rowIdx < snakeRows.length - 1;
                return (
                  <div
                    key={rowIdx}
                    className={`series-trail-row ${isReversed ? "is-reversed" : "is-ltr"} ${hasNextRow ? "has-turn" : ""}`}
                  >
                    {/* Winding U-turn connector looping down to the next row */}
                    {hasNextRow && (
                      <div
                        className={`series-turn-connector ${isReversed ? "turn-left" : "turn-right"}`}
                        aria-hidden="true"
                      />
                    )}

                    <div className="series-nodes-row">
                      {rowItems.map((item, colIdx) => {
                        const globalIndex = rowIdx * BOOKS_PER_ROW + colIdx;
                        const isFirst = globalIndex === 0;
                        const isLast =
                          globalIndex === activeSeries.items.length - 1;
                        const isRead = item.book?.rating != null;
                        const hasNextInRow = colIdx < rowItems.length - 1;

                        return (
                          <div
                            key={item.id}
                            className={`series-node-wrap ${hasNextInRow ? "has-next" : ""}`}
                          >
                            {/* Horizontal connecting path to next book in this row */}
                            {hasNextInRow && (
                              <div
                                className={`series-path-line ${isReversed ? "dir-left" : "dir-right"}`}
                                aria-hidden="true"
                              >
                                <span className="series-path-arrow">
                                  {isReversed ? "◀" : "▶"}
                                </span>
                              </div>
                            )}

                            <button
                              type="button"
                              className={`series-node-card ${isRead ? "is-read" : "is-unread"} ${isFirst ? "is-start" : ""} ${isLast ? "is-finale" : ""}`}
                              onClick={() => setSelectedIndex(globalIndex)}
                            >
                              {/* Special Start / Finale Landmark Pill */}
                              {isFirst && (
                                <span className="series-landmark landmark-start">
                                  <Flag size={11} /> จุดเริ่มต้น
                                </span>
                              )}
                              {isLast && activeSeries.items.length > 1 && (
                                <span className="series-landmark landmark-end">
                                  <Crown size={11} /> เล่มล่าสุด
                                </span>
                              )}

                              {/* Pin Badge */}
                              <div className="series-pin-row">
                                <span className="series-pin-num">
                                  {String(item.volume_number).padStart(2, "0")}
                                </span>
                                <span className="series-pin-label">
                                  {item.volume_label || `เล่มที่ ${item.volume_number}`}
                                </span>
                                {isRead ? (
                                  <span className="series-status-chip chip-read">
                                    <Check size={11} /> อ่านแล้ว
                                  </span>
                                ) : (
                                  <span className="series-status-chip chip-unread">
                                    รออ่าน
                                  </span>
                                )}
                              </div>

                              {/* Book Cover */}
                              <div className="series-node-cover">
                                {item.book?.cover_url ? (
                                  <img
                                    src={item.book.cover_url}
                                    alt={item.book.title}
                                    loading="lazy"
                                    decoding="async"
                                  />
                                ) : (
                                  <div
                                    className={`series-cover-art-fallback genre-${item.book?.genre_slug || "crime"}`}
                                  >
                                    <span>#{item.volume_number}</span>
                                    <strong>{item.book?.title || "Book"}</strong>
                                  </div>
                                )}
                                {isRead && item.book?.rating != null && (
                                  <span className="series-cover-rating">
                                    <Star size={11} fill="currentColor" />{" "}
                                    {item.book.rating.toFixed(1)}
                                  </span>
                                )}
                              </div>

                              {/* Title & Author */}
                              <div className="series-node-info">
                                <h3>{item.book?.title || "หนังสือในซีรีส์"}</h3>
                                <p className="series-node-author">
                                  {item.book?.author || "ไม่ระบุผู้แต่ง"}
                                </p>
                                {item.note && (
                                  <p className="series-node-note">“{item.note}”</p>
                                )}
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Milestone Detail Modal with Prev/Next Stepping along the Map */}
      {activeSeries && selectedItem && selectedIndex !== null && (
        <div
          className="series-modal-backdrop"
          onClick={() => setSelectedIndex(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="series-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="series-modal-close"
              aria-label="ปิดหน้าต่าง"
              onClick={() => setSelectedIndex(null)}
            >
              <X size={18} />
            </button>

            <div className="series-modal-body">
              <div className="series-modal-cover">
                {selectedItem.book?.cover_url ? (
                  <img
                    src={selectedItem.book.cover_url}
                    alt={selectedItem.book.title}
                  />
                ) : (
                  <div
                    className={`series-cover-art-fallback genre-${selectedItem.book?.genre_slug || "crime"}`}
                  >
                    <span>#{selectedItem.volume_number}</span>
                    <strong>{selectedItem.book?.title || "Book"}</strong>
                  </div>
                )}
              </div>

              <div className="series-modal-info">
                <span className="series-modal-kicker">
                  {activeSeries.title} ·{" "}
                  {selectedItem.volume_label || `เล่มที่ ${selectedItem.volume_number}`}
                </span>
                <h3>{selectedItem.book?.title || "หนังสือในซีรีส์"}</h3>
                {selectedItem.book?.english_title && (
                  <p className="series-modal-en">
                    {selectedItem.book.english_title}
                  </p>
                )}
                <p className="series-modal-author">
                  โดย {selectedItem.book?.author || "ไม่ระบุผู้แต่ง"}
                </p>

                <div className="series-modal-pills">
                  {selectedItem.book?.rating != null ? (
                    <span className="pill-rating">
                      ★ {selectedItem.book.rating.toFixed(1)} / 5
                    </span>
                  ) : (
                    <span className="pill-unread">ยังไม่ได้อ่าน</span>
                  )}
                  {selectedItem.book?.genre_slug &&
                    GENRE_THEMES[selectedItem.book.genre_slug as GenreId] && (
                      <span>
                        {
                          GENRE_THEMES[selectedItem.book.genre_slug as GenreId]
                            .name
                        }
                      </span>
                    )}
                  {selectedItem.book?.page_count ? (
                    <span>{selectedItem.book.page_count} หน้า</span>
                  ) : null}
                  {selectedItem.book?.publisher && (
                    <span>{selectedItem.book.publisher}</span>
                  )}
                </div>

                {selectedItem.note && (
                  <blockquote className="series-modal-note">
                    “{selectedItem.note}”
                  </blockquote>
                )}

                {selectedItem.book?.synopsis && (
                  <p className="series-modal-synopsis">
                    {selectedItem.book.synopsis}
                  </p>
                )}
              </div>
            </div>

            <div className="series-modal-footer">
              <button
                type="button"
                className="series-step-btn"
                disabled={selectedIndex <= 0}
                onClick={() => setSelectedIndex((i) => (i !== null ? i - 1 : 0))}
              >
                <ChevronLeft size={16} /> เล่มก่อนหน้า
              </button>
              <span className="series-step-counter">
                {selectedIndex + 1} / {activeSeries.items.length}
              </span>
              <button
                type="button"
                className="series-step-btn"
                disabled={selectedIndex >= activeSeries.items.length - 1}
                onClick={() =>
                  setSelectedIndex((i) =>
                    i !== null
                      ? Math.min(activeSeries.items.length - 1, i + 1)
                      : 0,
                  )
                }
              >
                เล่มถัดไป <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
