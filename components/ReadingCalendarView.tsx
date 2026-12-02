"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { ReadingLogItem } from "@/lib/content/repository";
import { GENRE_THEMES, type GenreId } from "@/lib/genres-data";
import {
  EN_MONTHS,
  THAI_MONTHS,
  THAI_WEEKDAYS,
  exportMonthlyCalendarPng,
  exportYearlyCalendarPng,
  type ExportThemeId,
} from "@/lib/images/export-calendar-image";

interface ReadingCalendarViewProps {
  logs: ReadingLogItem[];
  editable?: boolean;
  readerName?: string;
  onAddForDate?: (dateStr: string) => void;
  onDeleteLog?: (log: ReadingLogItem) => void;
}

const THEME_OPTIONS: { id: ExportThemeId; label: string; dot: string }[] = [
  { id: "cream", label: "ครีมละมุน", dot: "#e7d3b7" },
  { id: "midnight", label: "กลางคืนหรู", dot: "#262138" },
  { id: "rose", label: "กุหลาบอบอุ่น", dot: "#e7b9c8" },
];

function formatThaiDate(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return `${d} ${THAI_MONTHS[m - 1]} ${y}`;
}

function getInitialYearMonth(logs: ReadingLogItem[]) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();
  const currentPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;

  if (logs.some((l) => l.read_date.startsWith(currentPrefix))) {
    return { year: currentYear, month: currentMonth };
  }

  if (logs.length > 0) {
    const latest = logs.reduce((max, cur) =>
      cur.read_date > max.read_date ? cur : max,
    );
    const [y, m] = latest.read_date.split("-").map(Number);
    if (y && m) return { year: y, month: m - 1 };
  }

  return { year: currentYear, month: currentMonth };
}

export default function ReadingCalendarView({
  logs,
  editable = false,
  readerName = "Family JS",
  onAddForDate,
  onDeleteLog,
}: ReadingCalendarViewProps) {
  const initial = useMemo(() => getInitialYearMonth(logs), []);
  const [viewMode, setViewMode] = useState<"month" | "year">("month");
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month); // 0..11
  const [exportTheme, setExportTheme] = useState<ExportThemeId>("cream");
  const [exporting, setExporting] = useState(false);
  const [selectedLog, setSelectedLog] = useState<ReadingLogItem | null>(null);
  const hasAutoJumped = useRef(logs.length > 0);

  useEffect(() => {
    if (hasAutoJumped.current || logs.length === 0) return;
    hasAutoJumped.current = true;
    const target = getInitialYearMonth(logs);
    setYear(target.year);
    setMonth(target.month);
  }, [logs]);

  const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const yearPrefix = `${year}-`;

  const yearLogs = useMemo(
    () => logs.filter((l) => l.read_date.startsWith(yearPrefix)),
    [logs, yearPrefix],
  );

  const monthLogs = useMemo(
    () => yearLogs.filter((l) => l.read_date.startsWith(monthPrefix)),
    [yearLogs, monthPrefix],
  );

  const logsByDay = useMemo(() => {
    const map = new Map<number, ReadingLogItem[]>();
    for (const log of monthLogs) {
      const day = Number(log.read_date.slice(8, 10));
      if (!Number.isNaN(day)) {
        const arr = map.get(day) || [];
        arr.push(log);
        map.set(day, arr);
      }
    }
    return map;
  }, [monthLogs]);

  const logsByMonth = useMemo(() => {
    const arr: ReadingLogItem[][] = Array.from({ length: 12 }, () => []);
    for (const log of yearLogs) {
      const mIdx = Number(log.read_date.slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12) arr[mIdx].push(log);
    }
    return arr;
  }, [yearLogs]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const total = Math.ceil((firstDay + daysInMonth) / 7) * 7;
    return Array.from({ length: total }, (_, idx) => {
      const dayNum = idx - firstDay + 1;
      if (dayNum < 1 || dayNum > daysInMonth) return null;
      const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
      return { dayNum, dateStr, items: logsByDay.get(dayNum) || [] };
    });
  }, [year, month, logsByDay]);

  const monthPages = useMemo(
    () => monthLogs.reduce((sum, l) => sum + (l.book?.page_count || 0), 0),
    [monthLogs],
  );
  const yearPages = useMemo(
    () => yearLogs.reduce((sum, l) => sum + (l.book?.page_count || 0), 0),
    [yearLogs],
  );

  const bestMonth = useMemo(() => {
    let bestIdx = -1;
    let bestCount = 0;
    logsByMonth.forEach((list, idx) => {
      if (list.length > bestCount) {
        bestCount = list.length;
        bestIdx = idx;
      }
    });
    return bestIdx >= 0 ? { name: THAI_MONTHS[bestIdx], count: bestCount } : null;
  }, [logsByMonth]);

  function handlePrev() {
    if (viewMode === "year") {
      setYear((y) => y - 1);
      return;
    }
    if (month === 0) {
      setYear((y) => y - 1);
      setMonth(11);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function handleNext() {
    if (viewMode === "year") {
      setYear((y) => y + 1);
      return;
    }
    if (month === 11) {
      setYear((y) => y + 1);
      setMonth(0);
    } else {
      setMonth((m) => m + 1);
    }
  }

  function handleToday() {
    const now = new Date();
    setYear(now.getFullYear());
    setMonth(now.getMonth());
  }

  async function handleExportImage() {
    setExporting(true);
    try {
      if (viewMode === "month") {
        await exportMonthlyCalendarPng({
          year,
          monthIndex: month,
          logs,
          themeId: exportTheme,
          readerName,
        });
      } else {
        await exportYearlyCalendarPng({
          year,
          logs,
          themeId: exportTheme,
          readerName,
        });
      }
    } catch (err) {
      console.error("Export PNG failed:", err);
      alert("ไม่สามารถสร้างรูปภาพได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setExporting(false);
    }
  }

  const activeLogs = viewMode === "month" ? monthLogs : yearLogs;

  return (
    <div className={`rc-root rc-theme-${exportTheme}`}>
      {/* Top Toolbar */}
      <div className="rc-toolbar">
        <div className="rc-view-switch" role="tablist" aria-label="รูปแบบปฏิทิน">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "month"}
            className={viewMode === "month" ? "is-active" : ""}
            onClick={() => setViewMode("month")}
          >
            <CalendarIcon size={16} />
            <span>รายเดือน</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "year"}
            className={viewMode === "year" ? "is-active" : ""}
            onClick={() => setViewMode("year")}
          >
            <Sparkles size={16} />
            <span>สรุปรายปี (12 เดือน)</span>
          </button>
        </div>

        <div className="rc-period-nav">
          <button type="button" onClick={handlePrev} aria-label="ก่อนหน้า" className="rc-icon-btn">
            <ChevronLeft size={18} />
          </button>
          <div className="rc-period-label">
            <strong>
              {viewMode === "month" ? `${THAI_MONTHS[month]} ${year}` : `ปี ${year}`}
            </strong>
            <small>
              {viewMode === "month" ? `${EN_MONTHS[month]} ${year}` : `YEAR IN BOOKS`}
            </small>
          </div>
          <button type="button" onClick={handleNext} aria-label="ถัดไป" className="rc-icon-btn">
            <ChevronRight size={18} />
          </button>
          <button type="button" onClick={handleToday} className="rc-today-btn">
            วันนี้
          </button>
        </div>

        <div className="rc-export-controls">
          <div className="rc-theme-dots" aria-label="ธีมสีรูปที่ Export">
            {THEME_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                title={`ธีมรูป: ${t.label}`}
                aria-label={`เลือกธีม ${t.label}`}
                className={`rc-theme-dot ${exportTheme === t.id ? "is-active" : ""}`}
                onClick={() => setExportTheme(t.id)}
              >
                <span style={{ background: t.dot }} />
              </button>
            ))}
          </div>
          <button
            type="button"
            className="rc-export-btn"
            onClick={handleExportImage}
            disabled={exporting}
          >
            {exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            <span>
              {exporting
                ? "กำลังสร้างรูป..."
                : viewMode === "month"
                  ? "Export รูปเดือนนี้"
                  : "Export รูปสรุปรายปี"}
            </span>
          </button>
        </div>
      </div>

      {/* Stats Summary Cards */}
      <div className="rc-stats-grid">
        {viewMode === "month" ? (
          <>
            <div className="rc-stat-card rc-stat-primary">
              <span>อ่านจบในเดือน{THAI_MONTHS[month]}</span>
              <strong>
                {monthLogs.length} <small>เล่ม</small>
              </strong>
              <p>{monthPages > 0 ? `รวม ${monthPages.toLocaleString()} หน้า` : "คลิกที่วันเพื่อดูรายละเอียด"}</p>
            </div>
            <div className="rc-stat-card">
              <span>สะสมทั้งปี {year}</span>
              <strong>
                {yearLogs.length} <small>เล่ม</small>
              </strong>
              <p>
                {yearPages > 0
                  ? `รวม ${yearPages.toLocaleString()} หน้าตลอดปี`
                  : `เฉลี่ย ${(yearLogs.length / 12).toFixed(1)} เล่ม/เดือน`}
              </p>
            </div>
            <div className="rc-stat-card">
              <span>เดือนที่อ่านมากที่สุด ({year})</span>
              <strong>{bestMonth ? bestMonth.name : "—"}</strong>
              <p>{bestMonth ? `${bestMonth.count} เล่ม` : "ยังไม่มีบันทึกในปีนี้"}</p>
            </div>
          </>
        ) : (
          <>
            <div className="rc-stat-card rc-stat-primary">
              <span>อ่านจบตลอดปี {year}</span>
              <strong>
                {yearLogs.length} <small>เล่ม</small>
              </strong>
              <p>เฉลี่ย {(yearLogs.length / 12).toFixed(1)} เล่ม / เดือน</p>
            </div>
            <div className="rc-stat-card">
              <span>จำนวนหน้ารวมทั้งปี</span>
              <strong>
                {yearPages > 0 ? yearPages.toLocaleString() : "—"}{" "}
                {yearPages > 0 && <small>หน้า</small>}
              </strong>
              <p>{logsByMonth.filter((m) => m.length > 0).length} จาก 12 เดือนที่มีการอ่าน</p>
            </div>
            <div className="rc-stat-card">
              <span>เดือนที่อ่านมากที่สุด</span>
              <strong>{bestMonth ? bestMonth.name : "—"}</strong>
              <p>{bestMonth ? `${bestMonth.count} เล่มในเดือนเดียว` : "ยังไม่มีบันทึกในปีนี้"}</p>
            </div>
          </>
        )}
      </div>

      {/* Main Calendar Stage (visually mirrors the chosen export theme!) */}
      <div className="rc-stage">
        {viewMode === "month" ? (
          <>
            <div className="rc-weekdays">
              {THAI_WEEKDAYS.map((day, idx) => (
                <div key={day} className={`rc-weekday ${idx === 0 || idx === 6 ? "is-weekend" : ""}`}>
                  {day}
                </div>
              ))}
            </div>
            <div className="rc-month-grid">
              {calendarCells.map((cell, idx) => {
                if (!cell) {
                  return <div key={`empty-${idx}`} className="rc-day-cell is-outside" />;
                }
                const hasBooks = cell.items.length > 0;
                return (
                  <div
                    key={cell.dateStr}
                    className={`rc-day-cell ${hasBooks ? "has-books" : ""} ${editable ? "is-editable" : ""}`}
                    onClick={() => {
                      if (editable && onAddForDate && !hasBooks) {
                        onAddForDate(cell.dateStr);
                      }
                    }}
                  >
                    <div className="rc-day-top">
                      <span className="rc-day-num">{cell.dayNum}</span>
                      {editable && onAddForDate && (
                        <button
                          type="button"
                          className="rc-day-add-btn"
                          title={`เพิ่มหนังสือวันที่ ${cell.dayNum}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddForDate(cell.dateStr);
                          }}
                        >
                          <Plus size={13} />
                        </button>
                      )}
                    </div>

                    {hasBooks ? (
                      <div className={`rc-day-covers rc-covers-count-${Math.min(cell.items.length, 3)}`}>
                        {cell.items.slice(0, 2).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            className="rc-cover-thumb"
                            title={`${item.book?.title || "หนังสือ"}${item.note ? ` — ${item.note}` : ""}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLog(item);
                            }}
                          >
                            {item.book?.cover_url ? (
                              <img
                                src={item.book.cover_url}
                                alt={item.book.title}
                                loading="lazy"
                                decoding="async"
                              />
                            ) : (
                              <span className={`rc-cover-fallback genre-${item.book?.genre_slug || "crime"}`}>
                                {item.book?.title || "Book"}
                              </span>
                            )}
                          </button>
                        ))}
                        {cell.items.length > 2 && (
                          <span className="rc-more-badge">+{cell.items.length - 2}</span>
                        )}
                      </div>
                    ) : (
                      editable && <div className="rc-day-empty-hint">+ เพิ่ม</div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="rc-year-grid">
            {logsByMonth.map((list, mIdx) => (
              <div
                key={mIdx}
                className={`rc-month-card ${list.length > 0 ? "has-books" : ""}`}
                onClick={() => {
                  setMonth(mIdx);
                  setViewMode("month");
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setMonth(mIdx);
                    setViewMode("month");
                  }
                }}
              >
                <div className="rc-month-card-head">
                  <strong>{THAI_MONTHS[mIdx]}</strong>
                  <span className="rc-month-count">{list.length} เล่ม</span>
                </div>
                {list.length > 0 ? (
                  <div className="rc-month-card-covers">
                    {list.slice(0, 4).map((item) => (
                      <div key={item.id} className="rc-year-mini-cover" title={item.book?.title}>
                        {item.book?.cover_url ? (
                          <img
                            src={item.book.cover_url}
                            alt={item.book.title}
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          <span className={`rc-cover-fallback genre-${item.book?.genre_slug || "crime"}`}>
                            {item.book?.title?.slice(0, 12) || "Book"}
                          </span>
                        )}
                      </div>
                    ))}
                    {list.length > 4 && (
                      <span className="rc-year-extra">+{list.length - 4}</span>
                    )}
                  </div>
                ) : (
                  <div className="rc-month-empty">ยังไม่มีบันทึก</div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Chronological List of Books Read in Selected Period */}
      <div className="rc-log-list-section">
        <div className="rc-log-list-header">
          <div>
            <h3>
              {viewMode === "month"
                ? `รายการหนังสือที่อ่านจบในเดือน${THAI_MONTHS[month]} ${year}`
                : `รายการหนังสือที่อ่านจบทั้งหมดในปี ${year}`}
            </h3>
            <p>ทั้งหมด {activeLogs.length} เล่ม</p>
          </div>
          {editable && onAddForDate && (
            <button
              type="button"
              className="rc-add-btn"
              onClick={() => {
                const today = new Date();
                const defaultDay =
                  today.getFullYear() === year && today.getMonth() === month
                    ? today.getDate()
                    : 1;
                const d = `${year}-${String(month + 1).padStart(2, "0")}-${String(defaultDay).padStart(2, "0")}`;
                onAddForDate(d);
              }}
            >
              <Plus size={16} />
              <span>บันทึกหนังสือที่อ่าน</span>
            </button>
          )}
        </div>

        {activeLogs.length === 0 ? (
          <div className="rc-empty-box">
            <BookOpen size={28} />
            <p>
              {viewMode === "month"
                ? `ยังไม่มีบันทึกการอ่านในเดือน${THAI_MONTHS[month]} ${year}`
                : `ยังไม่มีบันทึกการอ่านในปี ${year}`}
            </p>
            {editable && onAddForDate && (
              <button
                type="button"
                className="rc-add-btn"
                onClick={() =>
                  onAddForDate(`${year}-${String(month + 1).padStart(2, "0")}-01`)
                }
              >
                <Plus size={16} /> เพิ่มหนังสือเล่มแรกของช่วงเวลานี้
              </button>
            )}
          </div>
        ) : (
          <div className="rc-log-cards">
            {activeLogs.map((log) => {
              const genreName =
                log.book?.genre_slug && GENRE_THEMES[log.book.genre_slug as GenreId]
                  ? GENRE_THEMES[log.book.genre_slug as GenreId].name
                  : null;
              return (
                <article
                  key={log.id}
                  className="rc-log-card"
                  onClick={() => setSelectedLog(log)}
                >
                  <div className="rc-log-cover">
                    {log.book?.cover_url ? (
                      <img
                        src={log.book.cover_url}
                        alt={log.book.title}
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <span className={`rc-cover-fallback genre-${log.book?.genre_slug || "crime"}`}>
                        {log.book?.title || "Book"}
                      </span>
                    )}
                  </div>
                  <div className="rc-log-info">
                    <span className="rc-log-date">{formatThaiDate(log.read_date)}</span>
                    <h4>{log.book?.title || "หนังสือ"}</h4>
                    <p className="rc-log-author">
                      โดย {log.book?.author || "ไม่ระบุผู้แต่ง"}
                      {genreName ? ` · ${genreName}` : ""}
                    </p>
                    {log.note && <p className="rc-log-note">“{log.note}”</p>}
                  </div>
                  {editable && onDeleteLog && (
                    <button
                      type="button"
                      className="rc-log-delete"
                      title="ลบบันทึกนี้"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteLog(log);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Book Reading Detail Modal */}
      {selectedLog && (
        <div
          className="rc-modal-backdrop"
          onClick={() => setSelectedLog(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="rc-modal-card" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="rc-modal-close"
              aria-label="ปิดหน้าต่าง"
              onClick={() => setSelectedLog(null)}
            >
              <X size={18} />
            </button>
            <div className="rc-modal-body">
              <div className="rc-modal-cover">
                {selectedLog.book?.cover_url ? (
                  <img src={selectedLog.book.cover_url} alt={selectedLog.book.title} />
                ) : (
                  <span className={`rc-cover-fallback genre-${selectedLog.book?.genre_slug || "crime"}`}>
                    {selectedLog.book?.title || "Book"}
                  </span>
                )}
              </div>
              <div className="rc-modal-meta">
                <span className="rc-modal-date">
                  <CalendarIcon size={14} /> อ่านจบเมื่อ {formatThaiDate(selectedLog.read_date)}
                </span>
                <h3>{selectedLog.book?.title || "หนังสือ"}</h3>
                <p className="rc-modal-author">โดย {selectedLog.book?.author || "ไม่ระบุผู้แต่ง"}</p>
                <div className="rc-modal-badges">
                  {selectedLog.book?.genre_slug &&
                    GENRE_THEMES[selectedLog.book.genre_slug as GenreId] && (
                      <span>{GENRE_THEMES[selectedLog.book.genre_slug as GenreId].name}</span>
                    )}
                  {selectedLog.book?.page_count ? (
                    <span>{selectedLog.book.page_count} หน้า</span>
                  ) : null}
                  {selectedLog.book?.rating != null ? (
                    <span>★ {selectedLog.book.rating.toFixed(1)}</span>
                  ) : null}
                </div>
                {selectedLog.note && (
                  <blockquote className="rc-modal-note">“{selectedLog.note}”</blockquote>
                )}
                {editable && onDeleteLog && (
                  <div className="rc-modal-actions">
                    <button
                      type="button"
                      className="rc-modal-delete-btn"
                      onClick={() => {
                        const target = selectedLog;
                        setSelectedLog(null);
                        onDeleteLog(target);
                      }}
                    >
                      <Trash2 size={15} /> ลบออกจากปฏิทิน
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
