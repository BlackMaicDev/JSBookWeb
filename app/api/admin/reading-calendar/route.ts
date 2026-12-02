import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireEditor } from "@/lib/supabase/admin";

function isMissingTableError(err: { code?: string; message?: string } | null) {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    /reading_logs/i.test(err.message || "")
  );
}

function isValidDateString(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

// GET: Fetch all reading calendar logs with book details
export async function GET() {
  const access = await requireEditor();
  if (access instanceof NextResponse) return access;
  const { supabase } = access;

  try {
    const [logsRes, shelvesRes] = await Promise.all([
      supabase
        .from("reading_logs")
        .select(`
          id,
          book_id,
          read_date,
          note,
          created_at,
          book:books (
            id,
            title,
            english_title,
            author,
            cover_path,
            page_count,
            publisher
          )
        `)
        .order("read_date", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("genre_shelf_items")
        .select("genre_slug, review:reviews(book_id, rating)"),
    ]);

    if (logsRes.error) {
      if (isMissingTableError(logsRes.error)) {
        return NextResponse.json({
          success: true,
          needsMigration: true,
          data: [],
        });
      }
      throw logsRes.error;
    }

    const bookMetaMap: Record<string, { genre_slug: string; rating: number | null }> = {};
    (shelvesRes.data || []).forEach((s: { genre_slug: string; review: unknown }) => {
      const rev = Array.isArray(s.review) ? s.review[0] : s.review;
      const typedRev = rev as { book_id?: string; rating?: number | null } | null;
      if (typedRev?.book_id) {
        bookMetaMap[typedRev.book_id] = {
          genre_slug: s.genre_slug,
          rating: typedRev.rating == null ? null : Number(typedRev.rating),
        };
      }
    });

    const data = (logsRes.data || []).map((row) => {
      const book = Array.isArray(row.book) ? row.book[0] : row.book;
      const cover_url = book?.cover_path
        ? book.cover_path.startsWith("http")
          ? book.cover_path
          : supabase.storage.from("book-covers").getPublicUrl(book.cover_path).data.publicUrl
        : null;
      const meta = book?.id ? bookMetaMap[book.id] : undefined;

      return {
        id: row.id,
        book_id: row.book_id,
        read_date: row.read_date,
        note: row.note || "",
        created_at: row.created_at,
        book: book
          ? {
              id: book.id,
              title: book.title,
              english_title: book.english_title,
              author: book.author,
              cover_path: book.cover_path,
              cover_url,
              page_count: book.page_count,
              publisher: book.publisher,
              genre_slug: meta?.genre_slug || "crime",
              rating: meta?.rating ?? null,
            }
          : null,
      };
    });

    return NextResponse.json({ success: true, needsMigration: false, data });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}

// POST: Add a new reading log entry
export async function POST(request: Request) {
  const access = await requireEditor();
  if (access instanceof NextResponse) return access;
  const { supabase } = access;

  try {
    const body = await request.json();
    const { book_id, read_date, note } = body;

    if (!book_id || typeof book_id !== "string") {
      return NextResponse.json({ success: false, error: "กรุณาเลือกหนังสือ" }, { status: 400 });
    }
    if (!isValidDateString(read_date)) {
      return NextResponse.json(
        { success: false, error: "กรุณาระบุวันที่อ่านจบให้ถูกต้อง (YYYY-MM-DD)" },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from("reading_logs")
      .insert({
        book_id,
        read_date,
        note: typeof note === "string" ? note.trim() : "",
      })
      .select()
      .single();

    if (error) {
      if (isMissingTableError(error)) {
        return NextResponse.json(
          {
            success: false,
            needsMigration: true,
            error: "ยังไม่ได้สร้างตาราง reading_logs ใน Supabase กรุณารัน migration 009 ก่อน",
          },
          { status: 400 },
        );
      }
      throw error;
    }

    try {
      revalidatePath("/calendar", "page");
    } catch {}

    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}

// PUT: Update an existing reading log entry
export async function PUT(request: Request) {
  const access = await requireEditor();
  if (access instanceof NextResponse) return access;
  const { supabase } = access;

  try {
    const body = await request.json();
    const { id, book_id, read_date, note } = body;

    if (!id || typeof id !== "string") {
      return NextResponse.json({ success: false, error: "ไม่พบรหัสรายการ" }, { status: 400 });
    }
    if (!book_id || typeof book_id !== "string") {
      return NextResponse.json({ success: false, error: "กรุณาเลือกหนังสือ" }, { status: 400 });
    }
    if (!isValidDateString(read_date)) {
      return NextResponse.json(
        { success: false, error: "กรุณาระบุวันที่อ่านจบให้ถูกต้อง (YYYY-MM-DD)" },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from("reading_logs")
      .update({
        book_id,
        read_date,
        note: typeof note === "string" ? note.trim() : "",
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    try {
      revalidatePath("/calendar", "page");
    } catch {}

    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}

// DELETE: Remove a reading log entry
export async function DELETE(request: Request) {
  const access = await requireEditor();
  if (access instanceof NextResponse) return access;
  const { supabase } = access;

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ success: false, error: "ไม่พบรหัสรายการที่ต้องการลบ" }, { status: 400 });
    }

    const { error } = await supabase.from("reading_logs").delete().eq("id", id);
    if (error) throw error;

    try {
      revalidatePath("/calendar", "page");
    } catch {}

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}
