import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireEditor } from "@/lib/supabase/admin";

const VALID_THEMES = new Set(["noir", "parchment", "jade", "rose", "aurora"]);

function isMissingSeriesTableError(err: { code?: string; message?: string } | null) {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    /book_series/i.test(err.message || "")
  );
}

function makeSlug(input: string) {
  const cleaned = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0E00-\u0E7F-_]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || `series-${Date.now()}`;
}

interface IncomingSeriesItem {
  book_id: string;
  volume_number?: number;
  volume_label?: string;
  note?: string;
}

// GET: Fetch all series with ordered books & metadata
export async function GET() {
  const access = await requireEditor();
  if (access instanceof NextResponse) return access;
  const { supabase } = access;

  try {
    const [seriesRes, shelvesRes] = await Promise.all([
      supabase
        .from("book_series")
        .select(`
          id,
          slug,
          title,
          subtitle,
          description,
          theme,
          is_published,
          sort_order,
          created_at,
          items:book_series_items (
            id,
            book_id,
            volume_number,
            volume_label,
            note,
            book:books (
              id,
              title,
              english_title,
              author,
              cover_path,
              synopsis,
              page_count,
              publisher
            )
          )
        `)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase
        .from("genre_shelf_items")
        .select("genre_slug, review:reviews(book_id, rating, tags)"),
    ]);

    if (seriesRes.error) {
      if (isMissingSeriesTableError(seriesRes.error)) {
        return NextResponse.json({
          success: true,
          needsMigration: true,
          data: [],
        });
      }
      throw seriesRes.error;
    }

    const bookMetaMap: Record<
      string,
      { genre_slug: string; rating: number | null; tags: string[] }
    > = {};
    (shelvesRes.data || []).forEach((s: { genre_slug: string; review: unknown }) => {
      const rev = Array.isArray(s.review) ? s.review[0] : s.review;
      const typed = rev as {
        book_id?: string;
        rating?: number | null;
        tags?: string[];
      } | null;
      if (typed?.book_id) {
        bookMetaMap[typed.book_id] = {
          genre_slug: s.genre_slug,
          rating: typed.rating == null ? null : Number(typed.rating),
          tags: Array.isArray(typed.tags) ? typed.tags : [],
        };
      }
    });

    const data = (seriesRes.data || []).map((series) => {
      const rawItems = Array.isArray(series.items) ? series.items : [];
      const items = rawItems
        .sort((a, b) => (a.volume_number || 0) - (b.volume_number || 0))
        .map((it) => {
          const book = Array.isArray(it.book) ? it.book[0] : it.book;
          const cover_url = book?.cover_path
            ? book.cover_path.startsWith("http")
              ? book.cover_path
              : supabase.storage
                  .from("book-covers")
                  .getPublicUrl(book.cover_path).data.publicUrl
            : null;
          const meta = book?.id ? bookMetaMap[book.id] : undefined;
          return {
            id: it.id,
            book_id: it.book_id,
            volume_number: it.volume_number,
            volume_label: it.volume_label || "",
            note: it.note || "",
            book: book
              ? {
                  id: book.id,
                  title: book.title,
                  english_title: book.english_title,
                  author: book.author,
                  cover_path: book.cover_path,
                  cover_url,
                  synopsis: book.synopsis || "",
                  page_count: book.page_count,
                  publisher: book.publisher,
                  genre_slug: meta?.genre_slug || "crime",
                  rating: meta?.rating ?? null,
                  tags: meta?.tags || [],
                }
              : null,
          };
        });

      return {
        id: series.id,
        slug: series.slug,
        title: series.title,
        subtitle: series.subtitle || "",
        description: series.description || "",
        theme: VALID_THEMES.has(series.theme) ? series.theme : "noir",
        is_published: Boolean(series.is_published),
        sort_order: series.sort_order ?? 0,
        items,
      };
    });

    return NextResponse.json({ success: true, needsMigration: false, data });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}

// POST: Create a new book series with its ordered book items
export async function POST(request: Request) {
  const access = await requireEditor();
  if (access instanceof NextResponse) return access;
  const { supabase } = access;

  try {
    const body = await request.json();
    const {
      title,
      slug,
      subtitle,
      description,
      theme,
      is_published,
      sort_order,
      items,
    } = body;

    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json(
        { success: false, error: "กรุณากรอกชื่อซีรีส์" },
        { status: 400 },
      );
    }

    const safeTheme = VALID_THEMES.has(theme) ? theme : "noir";
    const finalSlug = makeSlug(slug?.trim() || title);

    const { data: created, error: createErr } = await supabase
      .from("book_series")
      .insert({
        slug: finalSlug,
        title: title.trim(),
        subtitle: typeof subtitle === "string" ? subtitle.trim() : "",
        description: typeof description === "string" ? description.trim() : "",
        theme: safeTheme,
        is_published: is_published !== false,
        sort_order: Number.isFinite(Number(sort_order)) ? Number(sort_order) : 0,
      })
      .select()
      .single();

    if (createErr) {
      if (isMissingSeriesTableError(createErr)) {
        return NextResponse.json(
          {
            success: false,
            needsMigration: true,
            error: "ยังไม่ได้สร้างตาราง book_series ใน Supabase กรุณารัน migration 010 ก่อน",
          },
          { status: 400 },
        );
      }
      throw createErr;
    }

    if (Array.isArray(items) && items.length > 0) {
      const deduped = new Map<string, IncomingSeriesItem>();
      items.forEach((item: IncomingSeriesItem) => {
        if (item?.book_id && !deduped.has(item.book_id)) {
          deduped.set(item.book_id, item);
        }
      });

      const rows = Array.from(deduped.values()).map((item, idx) => ({
        series_id: created.id,
        book_id: item.book_id,
        volume_number: idx + 1,
        volume_label: typeof item.volume_label === "string" ? item.volume_label.trim() : "",
        note: typeof item.note === "string" ? item.note.trim() : "",
      }));

      if (rows.length > 0) {
        const { error: itemsErr } = await supabase
          .from("book_series_items")
          .insert(rows);
        if (itemsErr) throw itemsErr;
      }
    }

    try {
      revalidatePath("/series", "page");
    } catch {}

    return NextResponse.json({ success: true, data: created });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}

// PUT: Update an existing book series and replace its ordered items
export async function PUT(request: Request) {
  const access = await requireEditor();
  if (access instanceof NextResponse) return access;
  const { supabase } = access;

  try {
    const body = await request.json();
    const {
      id,
      title,
      slug,
      subtitle,
      description,
      theme,
      is_published,
      sort_order,
      items,
    } = body;

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { success: false, error: "ไม่พบรหัสซีรีส์" },
        { status: 400 },
      );
    }
    if (!title || typeof title !== "string" || !title.trim()) {
      return NextResponse.json(
        { success: false, error: "กรุณากรอกชื่อซีรีส์" },
        { status: 400 },
      );
    }

    const safeTheme = VALID_THEMES.has(theme) ? theme : "noir";

    const { data: updated, error: updateErr } = await supabase
      .from("book_series")
      .update({
        slug: makeSlug(slug?.trim() || title),
        title: title.trim(),
        subtitle: typeof subtitle === "string" ? subtitle.trim() : "",
        description: typeof description === "string" ? description.trim() : "",
        theme: safeTheme,
        is_published: is_published !== false,
        sort_order: Number.isFinite(Number(sort_order)) ? Number(sort_order) : 0,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (updateErr) throw updateErr;

    if (Array.isArray(items)) {
      const { error: delErr } = await supabase
        .from("book_series_items")
        .delete()
        .eq("series_id", id);
      if (delErr) throw delErr;

      const deduped = new Map<string, IncomingSeriesItem>();
      items.forEach((item: IncomingSeriesItem) => {
        if (item?.book_id && !deduped.has(item.book_id)) {
          deduped.set(item.book_id, item);
        }
      });

      const rows = Array.from(deduped.values()).map((item, idx) => ({
        series_id: id,
        book_id: item.book_id,
        volume_number: idx + 1,
        volume_label: typeof item.volume_label === "string" ? item.volume_label.trim() : "",
        note: typeof item.note === "string" ? item.note.trim() : "",
      }));

      if (rows.length > 0) {
        const { error: insErr } = await supabase
          .from("book_series_items")
          .insert(rows);
        if (insErr) throw insErr;
      }
    }

    try {
      revalidatePath("/series", "page");
    } catch {}

    return NextResponse.json({ success: true, data: updated });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}

// DELETE: Delete a series (cascade deletes its items)
export async function DELETE(request: Request) {
  const access = await requireEditor();
  if (access instanceof NextResponse) return access;
  const { supabase } = access;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json(
        { success: false, error: "ไม่พบรหัสซีรีส์ที่ต้องการลบ" },
        { status: 400 },
      );
    }

    const { error } = await supabase.from("book_series").delete().eq("id", id);
    if (error) throw error;

    try {
      revalidatePath("/series", "page");
    } catch {}

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}
