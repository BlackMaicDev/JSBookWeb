"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Copy,
  Edit,
  ExternalLink,
  Loader2,
  Map as MapIcon,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { BookSeriesData, SeriesMapTheme } from "@/lib/content/repository";
import { GENRE_THEMES, type GenreId } from "@/lib/genres-data";
import { SERIES_THEME_META } from "@/components/SeriesMapShowcase";

export interface SeriesBookOption {
  id: string;
  title: string;
  author: string;
  english_title?: string;
  cover_url?: string | null;
  genre_slug?: GenreId | string;
}

interface DraftSeriesItem {
  book_id: string;
  volume_label: string;
  note: string;
}

interface AdminSeriesManagerProps {
  books: SeriesBookOption[];
  seriesList: BookSeriesData[];
  needsMigration: boolean;
  onReload: () => Promise<void>;
  onNotify: (n: { type: "success" | "error" | "info"; text: string }) => void;
}

const GENRE_IDS: GenreId[] = ["crime", "classics", "wuxia", "romance", "manga"];
const THEME_IDS: SeriesMapTheme[] = ["noir", "parchment", "jade", "rose", "aurora"];

const MIGRATION_010_SQL = `begin;

create table if not exists public.book_series (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  subtitle text not null default '',
  description text not null default '',
  theme text not null default 'noir' check (theme in ('noir', 'parchment', 'jade', 'rose', 'aurora')),
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.book_series_items (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references public.book_series (id) on delete cascade,
  book_id uuid not null references public.books (id) on delete cascade,
  volume_number integer not null default 1,
  volume_label text not null default '',
  note text not null default '',
  created_at timestamptz not null default now(),
  unique (series_id, book_id)
);

create index if not exists book_series_sort_idx on public.book_series (sort_order asc, created_at desc);
create index if not exists book_series_items_order_idx on public.book_series_items (series_id, volume_number asc);

alter table public.book_series enable row level security;
alter table public.book_series_items enable row level security;

revoke all on public.book_series, public.book_series_items from public, anon, authenticated;
grant select on public.book_series, public.book_series_items to anon, authenticated;
grant insert, update, delete on public.book_series, public.book_series_items to authenticated;

drop policy if exists book_series_read on public.book_series;
create policy book_series_read on public.book_series for select to anon, authenticated
using (
  is_published = true
  or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor'))
);

drop policy if exists book_series_items_read on public.book_series_items;
create policy book_series_items_read on public.book_series_items for select to anon, authenticated
using (
  exists (select 1 from public.book_series s where s.id = series_id and s.is_published = true)
  or exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor'))
);

drop policy if exists book_series_write on public.book_series;
create policy book_series_write on public.book_series for all to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor')))
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor')));

drop policy if exists book_series_items_write on public.book_series_items;
create policy book_series_items_write on public.book_series_items for all to authenticated
using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor')))
with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'editor')));

commit;

notify pgrst, 'reload schema';`;

export default function AdminSeriesManager({
  books,
  seriesList,
  needsMigration,
  onReload,
  onNotify,
}: AdminSeriesManagerProps) {
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [theme, setTheme] = useState<SeriesMapTheme>("noir");
  const [isPublished, setIsPublished] = useState(true);
  const [draftItems, setDraftItems] = useState<DraftSeriesItem[]>([]);
  const [saving, setSaving] = useState(false);

  // Multi-select book picker modal
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerGenre, setPickerGenre] = useState<GenreId | "all">("all");
  const [copiedSql, setCopiedSql] = useState(false);

  const bookMap = useMemo(
    () => new Map(books.map((b) => [b.id, b])),
    [books],
  );

  const filteredPickerBooks = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    return books.filter((b) => {
      const matchGenre = pickerGenre === "all" || b.genre_slug === pickerGenre;
      const matchQ =
        !q ||
        `${b.title} ${b.english_title || ""} ${b.author}`
          .toLowerCase()
          .includes(q);
      return matchGenre && matchQ;
    });
  }, [books, pickerSearch, pickerGenre]);

  function openNewSeries() {
    setEditingId("new");
    setTitle("");
    setSlug("");
    setSubtitle("");
    setDescription("");
    setTheme("noir");
    setIsPublished(true);
    setDraftItems([]);
  }

  function openEditSeries(series: BookSeriesData) {
    setEditingId(series.id);
    setTitle(series.title);
    setSlug(series.slug);
    setSubtitle(series.subtitle);
    setDescription(series.description);
    setTheme(series.theme);
    setIsPublished(series.is_published);
    setDraftItems(
      series.items.map((it) => ({
        book_id: it.book_id,
        volume_label: it.volume_label || "",
        note: it.note || "",
      })),
    );
  }

  function toggleBookInSeries(bookId: string) {
    setDraftItems((prev) => {
      const exists = prev.some((it) => it.book_id === bookId);
      if (exists) {
        return prev.filter((it) => it.book_id !== bookId);
      }
      return [...prev, { book_id: bookId, volume_label: "", note: "" }];
    });
  }

  function moveItem(index: number, direction: -1 | 1) {
    setDraftItems((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  }

  function updateDraftItem(
    bookId: string,
    field: "volume_label" | "note",
    value: string,
  ) {
    setDraftItems((prev) =>
      prev.map((it) =>
        it.book_id === bookId ? { ...it, [field]: value } : it,
      ),
    );
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      onNotify({ type: "error", text: "กรุณากรอกชื่อซีรีส์" });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...(editingId && editingId !== "new" ? { id: editingId } : {}),
        title: title.trim(),
        slug: slug.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        theme,
        is_published: isPublished,
        items: draftItems.map((it, idx) => ({
          book_id: it.book_id,
          volume_number: idx + 1,
          volume_label: it.volume_label.trim(),
          note: it.note.trim(),
        })),
      };

      const res = await fetch("/api/admin/series", {
        method: editingId === "new" ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error || "บันทึกซีรีส์ไม่สำเร็จ");
      }

      onNotify({
        type: "success",
        text:
          editingId === "new"
            ? `สร้างซีรีส์ "${title.trim()}" เรียบร้อยแล้ว!`
            : `อัปเดตซีรีส์ "${title.trim()}" เรียบร้อยแล้ว!`,
      });
      setEditingId(null);
      await onReload();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      onNotify({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(series: BookSeriesData) {
    if (
      !window.confirm(
        `ต้องการลบซีรีส์ "${series.title}" ใช่หรือไม่? (หนังสือในคลังจะไม่ถูกลบ)`,
      )
    ) {
      return;
    }
    try {
      const res = await fetch(
        `/api/admin/series?id=${encodeURIComponent(series.id)}`,
        { method: "DELETE" },
      );
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "ลบไม่สำเร็จ");
      onNotify({ type: "success", text: `ลบซีรีส์ "${series.title}" แล้ว` });
      await onReload();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      onNotify({ type: "error", text: msg });
    }
  }

  function copySql() {
    navigator.clipboard.writeText(MIGRATION_010_SQL);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 3000);
  }

  return (
    <>
      <div className="admin-page-heading">
        <div>
          <p className="workspace-eyebrow">SERIES ATLAS BUILDER</p>
          <h1>
            {editingId === "new"
              ? "สร้างแผนที่ซีรีส์ใหม่"
              : editingId
                ? `แก้ไขซีรีส์: ${title}`
                : "จัดการซีรีส์หนังสือ (Series Map)"}
          </h1>
          <p>
            จัดกลุ่มหนังสือที่เป็นชุดหรือซีรีส์เดียวกัน เรียงลำดับเล่ม และเลือกธีมแผนที่สำหรับแสดงบนหน้า{" "}
            <code>/series</code>
          </p>
        </div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link
            href="/series"
            target="_blank"
            className="admin-secondary-button"
            style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            <ExternalLink size={16} /> ดูหน้าแผนที่ซีรีส์
          </Link>
          {editingId ? (
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => setEditingId(null)}
            >
              กลับไปหน้ารายการ
            </button>
          ) : (
            <button
              type="button"
              className="workspace-primary-button"
              onClick={openNewSeries}
            >
              <Plus size={18} /> สร้างซีรีส์ใหม่
            </button>
          )}
        </div>
      </div>

      {needsMigration && (
        <div className="admin-sql-banner">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "12px",
              flexWrap: "wrap",
            }}
          >
            <p style={{ margin: 0, fontWeight: 700 }}>
              ⚠️ ยังไม่ได้สร้างตาราง <code>book_series</code> ใน Supabase
              กรุณาคัดลอก SQL ด้านล่างไปรันใน Supabase SQL Editor (หรือไฟล์{" "}
              <code>supabase/migrations/202612020010_book_series.sql</code>)
            </p>
            <button
              type="button"
              className="workspace-primary-button"
              style={{ minHeight: "38px", padding: "6px 14px", fontSize: "0.84rem" }}
              onClick={copySql}
            >
              {copiedSql ? <Check size={15} /> : <Copy size={15} />}
              <span>{copiedSql ? "คัดลอก SQL แล้ว!" : "คัดลอก SQL Migration"}</span>
            </button>
          </div>
        </div>
      )}

      {/* LIST VIEW */}
      {!editingId ? (
        <div className="admin-surface">
          {seriesList.length === 0 ? (
            <div className="admin-empty-small" style={{ minHeight: "260px" }}>
              <MapIcon size={36} />
              <p>ยังไม่มีซีรีส์หนังสือในระบบ</p>
              <button
                type="button"
                className="workspace-primary-button"
                onClick={openNewSeries}
                style={{ marginTop: "6px", color: "#fff" }}
              >
                <Plus size={17} /> สร้างซีรีส์แรกของคุณ
              </button>
            </div>
          ) : (
            <div className="admin-blog-list">
              {seriesList.map((series) => (
                <div className="admin-blog-row" key={series.id}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "16px",
                      minWidth: 0,
                      flex: 1,
                    }}
                  >
                    {/* Mini cover stack */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        flexShrink: 0,
                      }}
                    >
                      {series.items.slice(0, 3).map((it, idx) => (
                        <div
                          key={it.id}
                          style={{
                            width: "40px",
                            height: "56px",
                            borderRadius: "5px",
                            overflow: "hidden",
                            background: "#312636",
                            border: "2px solid #fff",
                            marginLeft: idx === 0 ? 0 : "-14px",
                            boxShadow: "0 3px 8px rgba(0,0,0,0.18)",
                          }}
                        >
                          {it.book?.cover_url ? (
                            <img
                              src={it.book.cover_url}
                              alt={it.book.title}
                              loading="lazy"
                              style={{
                                width: "100%",
                                height: "100%",
                                objectFit: "cover",
                              }}
                            />
                          ) : (
                            <div
                              style={{
                                width: "100%",
                                height: "100%",
                                display: "grid",
                                placeItems: "center",
                                color: "#d5c7db",
                                fontSize: "0.7rem",
                                fontWeight: 700,
                              }}
                            >
                              #{it.volume_number}
                            </div>
                          )}
                        </div>
                      ))}
                      {series.items.length === 0 && (
                        <div
                          style={{
                            width: "44px",
                            height: "56px",
                            borderRadius: "6px",
                            background: "#f3edf7",
                            display: "grid",
                            placeItems: "center",
                            color: "#8b729c",
                          }}
                        >
                          <BookOpen size={18} />
                        </div>
                      )}
                    </div>

                    <div className="admin-blog-info">
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          flexWrap: "wrap",
                        }}
                      >
                        <span
                          className="admin-badge-category"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                          }}
                        >
                          <span
                            style={{
                              width: "10px",
                              height: "10px",
                              borderRadius: "50%",
                              background: SERIES_THEME_META[series.theme].swatch,
                            }}
                          />
                          {SERIES_THEME_META[series.theme].label}
                        </span>
                        <span
                          className={
                            series.is_published
                              ? "admin-badge-published"
                              : "admin-badge-draft"
                          }
                        >
                          {series.is_published ? "เผยแพร่แล้ว" : "ซ่อนไว้"}
                        </span>
                        <span
                          style={{
                            fontSize: "0.78rem",
                            fontWeight: 700,
                            color: "#6d4e81",
                          }}
                        >
                          {series.items.length} เล่มบนแผนที่
                        </span>
                      </div>
                      <h3>{series.title}</h3>
                      {series.subtitle && <p>{series.subtitle}</p>}
                    </div>
                  </div>

                  <div className="admin-actions-cell">
                    <Link
                      href="/series"
                      target="_blank"
                      className="admin-btn-action"
                      title="ดูแผนที่บนเว็บ"
                    >
                      <ExternalLink size={16} />
                    </Link>
                    <button
                      type="button"
                      className="admin-btn-action btn-edit"
                      onClick={() => openEditSeries(series)}
                      title="แก้ไขซีรีส์"
                    >
                      <Edit size={16} />
                    </button>
                    <button
                      type="button"
                      className="admin-btn-action btn-delete"
                      onClick={() => handleDelete(series)}
                      title="ลบซีรีส์"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* EDITOR VIEW */
        <form className="admin-editor" onSubmit={handleSave}>
          <div className="admin-surface" style={{ marginBottom: "20px" }}>
            <div className="admin-surface-heading">
              <div>
                <p className="workspace-eyebrow">STEP 1</p>
                <h2>1. ข้อมูลซีรีส์ &amp; ธีมแผนที่</h2>
              </div>
            </div>

            <div className="admin-form-grid">
              <div className="workspace-field">
                <label htmlFor="series-title">
                  ชื่อซีรีส์ <span>*</span>
                </label>
                <input
                  id="series-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="เช่น Robert Hunter, Rizzoli & Isles, สารวัตรคางะ"
                />
              </div>

              <div className="workspace-field">
                <label htmlFor="series-subtitle">คำโปรยสั้น / ชื่อผู้แต่ง</label>
                <input
                  id="series-subtitle"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="เช่น Chris Carter · ซีรีส์สืบสวนฆาตกรต่อเนื่อง"
                />
              </div>

              <div className="workspace-field admin-field-wide">
                <label htmlFor="series-desc">คำอธิบายซีรีส์ (ไม่บังคับ)</label>
                <textarea
                  id="series-desc"
                  rows={3}
                  style={{ minHeight: "96px" }}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="เล่าบรรยากาศหรือจุดเด่นของชุดหนังสือนี้..."
                />
              </div>

              <div className="workspace-field admin-field-wide">
                <label>เลือกธีมแผนที่ (Map Theme)</label>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
                    gap: "10px",
                  }}
                >
                  {THEME_IDS.map((tId) => {
                    const meta = SERIES_THEME_META[tId];
                    const selected = theme === tId;
                    return (
                      <button
                        key={tId}
                        type="button"
                        onClick={() => setTheme(tId)}
                        style={{
                          display: "grid",
                          gap: "6px",
                          padding: "11px 12px",
                          borderRadius: "14px",
                          border: selected
                            ? "2px solid #6d4e81"
                            : "1px solid #e4dce8",
                          background: selected ? "#f7effb" : "#ffffff",
                          textAlign: "left",
                          cursor: "pointer",
                        }}
                      >
                        <span
                          style={{
                            width: "100%",
                            height: "28px",
                            borderRadius: "8px",
                            background: meta.swatch,
                          }}
                        />
                        <strong style={{ fontSize: "0.84rem", color: "#27202e" }}>
                          {meta.label}
                        </strong>
                        <span style={{ fontSize: "0.72rem", color: "#81778a" }}>
                          {meta.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="workspace-field admin-field-wide">
                <label className="admin-checkbox-label">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                  />
                  <span>เผยแพร่แผนที่ซีรีส์นี้บนหน้า /series</span>
                </label>
              </div>
            </div>
          </div>

          {/* STEP 2: Ordered books in series */}
          <div className="admin-surface">
            <div className="admin-surface-heading">
              <div>
                <p className="workspace-eyebrow">STEP 2</p>
                <h2>
                  2. หนังสือในซีรีส์ ({draftItems.length} เล่ม) — เรียงตามลำดับบนแผนที่
                </h2>
              </div>
              <button
                type="button"
                className="workspace-primary-button"
                style={{ minHeight: "40px", padding: "8px 16px", fontSize: "0.86rem", color: "#fff" }}
                onClick={() => {
                  setPickerSearch("");
                  setPickerGenre("all");
                  setPickerOpen(true);
                }}
              >
                <Plus size={16} /> เลือกหนังสือเข้าซีรีส์
              </button>
            </div>

            {draftItems.length === 0 ? (
              <div className="admin-empty-small">
                <BookOpen size={30} />
                <p>ยังไม่ได้เลือกหนังสือเข้าซีรีส์นี้</p>
                <button
                  type="button"
                  onClick={() => {
                    setPickerSearch("");
                    setPickerGenre("all");
                    setPickerOpen(true);
                  }}
                >
                  + คลิกเพื่อเลือกหนังสือจากคลัง
                </button>
              </div>
            ) : (
              <div style={{ display: "grid", gap: "10px" }}>
                {draftItems.map((it, idx) => {
                  const book = bookMap.get(it.book_id);
                  return (
                    <div
                      key={it.book_id}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "36px 46px 1fr auto",
                        gap: "12px",
                        alignItems: "center",
                        padding: "12px 14px",
                        borderRadius: "15px",
                        border: "1px solid #ebe5ef",
                        background: "#fcfafd",
                      }}
                    >
                      {/* Order # & Move arrows */}
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: "3px",
                        }}
                      >
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveItem(idx, -1)}
                          title="เลื่อนขึ้น"
                          style={{
                            border: "1px solid #e2dae6",
                            background: "#fff",
                            borderRadius: "6px",
                            width: "26px",
                            height: "22px",
                            display: "grid",
                            placeItems: "center",
                            opacity: idx === 0 ? 0.35 : 1,
                          }}
                        >
                          <ArrowUp size={13} />
                        </button>
                        <span
                          style={{
                            fontFamily: "var(--font-space-mono), monospace",
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            color: "#6d4e81",
                          }}
                        >
                          #{String(idx + 1).padStart(2, "0")}
                        </span>
                        <button
                          type="button"
                          disabled={idx === draftItems.length - 1}
                          onClick={() => moveItem(idx, 1)}
                          title="เลื่อนลง"
                          style={{
                            border: "1px solid #e2dae6",
                            background: "#fff",
                            borderRadius: "6px",
                            width: "26px",
                            height: "22px",
                            display: "grid",
                            placeItems: "center",
                            opacity: idx === draftItems.length - 1 ? 0.35 : 1,
                          }}
                        >
                          <ArrowDown size={13} />
                        </button>
                      </div>

                      {/* Cover */}
                      <div
                        style={{
                          width: "46px",
                          height: "66px",
                          borderRadius: "6px",
                          overflow: "hidden",
                          background: "#312636",
                          boxShadow: "0 3px 8px rgba(0,0,0,0.16)",
                        }}
                      >
                        {book?.cover_url ? (
                          <img
                            src={book.cover_url}
                            alt={book.title}
                            loading="lazy"
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                            }}
                          />
                        ) : (
                          <div
                            style={{
                              width: "100%",
                              height: "100%",
                              display: "grid",
                              placeItems: "center",
                              fontSize: "0.62rem",
                              color: "#c8b9cf",
                            }}
                          >
                            ไม่มีรูป
                          </div>
                        )}
                      </div>

                      {/* Info + optional volume label & map note */}
                      <div style={{ minWidth: 0, display: "grid", gap: "6px" }}>
                        <div>
                          <strong style={{ fontSize: "0.95rem", color: "#241d29" }}>
                            {book?.title || "ไม่พบชื่อหนังสือ"}
                          </strong>
                          <span
                            style={{
                              marginLeft: "8px",
                              fontSize: "0.78rem",
                              color: "#847b8c",
                            }}
                          >
                            {book?.author || ""}
                          </span>
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "150px 1fr",
                            gap: "8px",
                          }}
                        >
                          <input
                            type="text"
                            value={it.volume_label}
                            onChange={(e) =>
                              updateDraftItem(it.book_id, "volume_label", e.target.value)
                            }
                            placeholder={`เล่มที่ ${idx + 1} (กำหนดเองได้)`}
                            style={{
                              padding: "6px 10px",
                              borderRadius: "9px",
                              border: "1px solid #dfd8e5",
                              fontSize: "0.8rem",
                              background: "#fff",
                            }}
                          />
                          <input
                            type="text"
                            value={it.note}
                            onChange={(e) =>
                              updateDraftItem(it.book_id, "note", e.target.value)
                            }
                            placeholder="โน้ตสั้นบนแผนที่ (ไม่บังคับ) เช่น คดีแรกที่เปิดตัวนักสืบ..."
                            style={{
                              padding: "6px 10px",
                              borderRadius: "9px",
                              border: "1px solid #dfd8e5",
                              fontSize: "0.8rem",
                              background: "#fff",
                            }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        className="admin-btn-action btn-delete"
                        title="นำออกจากซีรีส์"
                        onClick={() => toggleBookInSeries(it.book_id)}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="admin-editor-bottom">
            <p>ลำดับบนแผนที่จะเรียงตามรายการด้านบน (เลื่อนสลับขึ้นลงได้ตลอด)</p>
            <div>
              <button
                type="button"
                className="admin-secondary-button"
                onClick={() => setEditingId(null)}
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="workspace-primary-button"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> กำลังบันทึก...
                  </>
                ) : editingId === "new" ? (
                  "สร้างแผนที่ซีรีส์"
                ) : (
                  "บันทึกการแก้ไข"
                )}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Multi-Select Book Picker Modal */}
      {pickerOpen && (
        <div
          className="modal-backdrop"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="book-picker-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            style={{ maxWidth: "680px" }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: "12px",
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: "1.22rem", color: "#1f1823" }}>
                  เลือกหนังสือเข้าซีรีส์ ({draftItems.length} เล่มที่เลือก)
                </h3>
                <p style={{ margin: "3px 0 0", fontSize: "0.84rem", color: "#6d6375" }}>
                  คลิกที่หนังสือเพื่อเพิ่มหรือเอาออกได้หลายเล่มพร้อมกัน
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                style={{
                  background: "#f3edf7",
                  border: "none",
                  borderRadius: "50%",
                  width: "36px",
                  height: "36px",
                  display: "grid",
                  placeItems: "center",
                  color: "#5f5568",
                }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: "grid", gap: "10px" }}>
              <div style={{ position: "relative" }}>
                <Search
                  size={17}
                  style={{
                    position: "absolute",
                    left: "14px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    color: "#8c8291",
                    pointerEvents: "none",
                  }}
                />
                <input
                  type="text"
                  autoFocus
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="พิมพ์ค้นหาชื่อหนังสือ, ชื่อภาษาอังกฤษ หรือผู้เขียน..."
                  style={{
                    width: "100%",
                    padding: "10px 14px 10px 40px",
                    borderRadius: "12px",
                    border: "2px solid #8c57a8",
                    fontSize: "0.94rem",
                    outline: "none",
                    background: "#fff",
                  }}
                />
              </div>

              <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={() => setPickerGenre("all")}
                  style={{
                    padding: "5px 12px",
                    borderRadius: "999px",
                    border: "none",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    background: pickerGenre === "all" ? "#6d4e81" : "#f2edf5",
                    color: pickerGenre === "all" ? "#fff" : "#5e5466",
                  }}
                >
                  ทุกหมวด ({books.length})
                </button>
                {GENRE_IDS.map((gId) => (
                  <button
                    key={gId}
                    type="button"
                    onClick={() => setPickerGenre(gId)}
                    style={{
                      padding: "5px 12px",
                      borderRadius: "999px",
                      border: "none",
                      fontSize: "0.78rem",
                      fontWeight: 600,
                      background: pickerGenre === gId ? "#6d4e81" : "#f2edf5",
                      color: pickerGenre === gId ? "#fff" : "#5e5466",
                    }}
                  >
                    {GENRE_THEMES[gId].name}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                maxHeight: "360px",
                overflowY: "auto",
                display: "grid",
                gap: "8px",
                paddingRight: "4px",
              }}
            >
              {filteredPickerBooks.map((b) => {
                const idxInSeries = draftItems.findIndex((it) => it.book_id === b.id);
                const isSelected = idxInSeries >= 0;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => toggleBookInSeries(b.id)}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "44px 1fr auto",
                      gap: "12px",
                      alignItems: "center",
                      padding: "8px 12px",
                      borderRadius: "12px",
                      border: isSelected ? "2px solid #6d4e81" : "1px solid #ebe5ef",
                      background: isSelected ? "#f6effb" : "#faf8fb",
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <div
                      style={{
                        width: "44px",
                        height: "62px",
                        borderRadius: "5px",
                        overflow: "hidden",
                        background: "#312636",
                      }}
                    >
                      {b.cover_url ? (
                        <img
                          src={b.cover_url}
                          alt={b.title}
                          loading="lazy"
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : (
                        <div
                          style={{
                            width: "100%",
                            height: "100%",
                            display: "grid",
                            placeItems: "center",
                            fontSize: "0.58rem",
                            color: "#c3b5c7",
                          }}
                        >
                          ไม่มีรูป
                        </div>
                      )}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <strong
                        style={{
                          display: "block",
                          fontSize: "0.93rem",
                          color: "#221b28",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {b.title}
                      </strong>
                      <span style={{ fontSize: "0.78rem", color: "#746b7d" }}>
                        โดย {b.author || "ไม่ระบุผู้แต่ง"}
                        {b.english_title ? ` · ${b.english_title}` : ""}
                      </span>
                    </div>
                    {isSelected ? (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "4px 10px",
                          borderRadius: "999px",
                          background: "#6d4e81",
                          color: "#fff",
                          fontSize: "0.76rem",
                          fontWeight: 700,
                        }}
                      >
                        <Check size={13} /> เล่ม #{idxInSeries + 1}
                      </span>
                    ) : (
                      <span
                        style={{
                          padding: "4px 10px",
                          borderRadius: "8px",
                          border: "1px solid #d5c7de",
                          background: "#fff",
                          color: "#6d4e81",
                          fontSize: "0.78rem",
                          fontWeight: 600,
                        }}
                      >
                        + เพิ่ม
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="workspace-primary-button"
                onClick={() => setPickerOpen(false)}
              >
                เสร็จสิ้น ({draftItems.length} เล่ม)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
