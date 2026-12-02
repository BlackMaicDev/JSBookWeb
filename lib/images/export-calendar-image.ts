import type { ReadingLogItem } from "@/lib/content/repository";
import { GENRE_THEMES, type GenreId } from "@/lib/genres-data";

export type ExportThemeId = "cream" | "midnight" | "rose";

export const THAI_MONTHS = [
  "มกราคม",
  "กุมภาพันธ์",
  "มีนาคม",
  "เมษายน",
  "พฤษภาคม",
  "มิถุนายน",
  "กรกฎาคม",
  "สิงหาคม",
  "กันยายน",
  "ตุลาคม",
  "พฤศจิกายน",
  "ธันวาคม",
];

export const EN_MONTHS = [
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
];

export const THAI_WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];

interface Palette {
  bgTop: string;
  bgBottom: string;
  cardBg: string;
  cardBorder: string;
  cellBg: string;
  cellEmptyBg: string;
  cellBorder: string;
  ink: string;
  muted: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  pillBg: string;
  pillBorder: string;
  shadow: string;
}

const THEMES: Record<ExportThemeId, Palette> = {
  cream: {
    bgTop: "#fbf7f0",
    bgBottom: "#f1e8dc",
    cardBg: "#ffffff",
    cardBorder: "#e7ddd0",
    cellBg: "#fdfbf8",
    cellEmptyBg: "#f8f4ee",
    cellBorder: "#ece3d7",
    ink: "#26201c",
    muted: "#7d7167",
    accent: "#b57b3c",
    accentSoft: "#f7ecd9",
    accentText: "#7c4e1b",
    pillBg: "#f6efe5",
    pillBorder: "#e4d5c3",
    shadow: "rgba(56, 38, 22, 0.08)",
  },
  midnight: {
    bgTop: "#13111c",
    bgBottom: "#1d192b",
    cardBg: "#221e31",
    cardBorder: "#342e4a",
    cellBg: "#29243b",
    cellEmptyBg: "#1d192a",
    cellBorder: "#352f4b",
    ink: "#f7f3ec",
    muted: "#a99fb8",
    accent: "#e3b66b",
    accentSoft: "#3a3029",
    accentText: "#f6d79c",
    pillBg: "#2c273e",
    pillBorder: "#40385a",
    shadow: "rgba(0, 0, 0, 0.35)",
  },
  rose: {
    bgTop: "#fdf4f6",
    bgBottom: "#f5e4ea",
    cardBg: "#ffffff",
    cardBorder: "#edd7df",
    cellBg: "#fffbfc",
    cellEmptyBg: "#fbf2f5",
    cellBorder: "#f1dfe6",
    ink: "#35212a",
    muted: "#896c79",
    accent: "#b55d7a",
    accentSoft: "#fae6ed",
    accentText: "#873853",
    pillBg: "#faedf1",
    pillBorder: "#ebd0da",
    shadow: "rgba(92, 40, 62, 0.09)",
  },
};

const GENRE_COLORS: Record<string, [string, string]> = {
  crime: ["#8e3a46", "#2b2533"],
  classics: ["#b07b4c", "#5b4738"],
  wuxia: ["#4d826c", "#244740"],
  romance: ["#d47f94", "#8a566d"],
  manga: ["#d9ab43", "#8c573c"],
};

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}

async function loadImageSafe(url?: string | null): Promise<HTMLImageElement | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { mode: "cors", cache: "force-cache" });
    if (!res.ok) return null;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new window.Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = objUrl;
      });
      return img;
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  } catch {
    return null;
  }
}

function drawBookCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  book: ReadingLogItem["book"],
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 8,
) {
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.22)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;
  roundRect(ctx, x, y, w, h, radius);
  ctx.fillStyle = "#2d2633";
  ctx.fill();
  ctx.restore();

  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();

  if (img) {
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const drawX = x + (w - drawW) / 2;
    const drawY = y + (h - drawH) / 2;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  } else {
    const [c1, c2] = GENRE_COLORS[book?.genre_slug || "crime"] || GENRE_COLORS.crime;
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, c1);
    grad.addColorStop(1, c2);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Subtle book spine line
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(x + Math.max(4, w * 0.08), y, 1.5, h);

    // Book title fallback
    ctx.fillStyle = "#ffffff";
    ctx.font = `600 ${Math.max(10, Math.round(w * 0.14))}px "Noto Sans Thai", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const title = book?.title || "Book";
    const line1 = truncateText(ctx, title, w - 12);
    ctx.fillText(line1, x + w / 2, y + h / 2);
  }

  // Subtle top sheen
  const sheen = ctx.createLinearGradient(x, y, x + w, y + h);
  sheen.addColorStop(0, "rgba(255,255,255,0.14)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);

  ctx.restore();

  // Crisp border
  ctx.save();
  roundRect(ctx, x, y, w, h, radius);
  ctx.strokeStyle = "rgba(255,255,255,0.28)";
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: Palette,
) {
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, theme.bgTop);
  bg.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Soft decorative ambient circles
  const orb1 = ctx.createRadialGradient(width * 0.88, height * 0.08, 10, width * 0.88, height * 0.08, 380);
  orb1.addColorStop(0, `${theme.accent}22`);
  orb1.addColorStop(1, `${theme.accent}00`);
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, width, height);

  const orb2 = ctx.createRadialGradient(width * 0.12, height * 0.92, 10, width * 0.12, height * 0.92, 420);
  orb2.addColorStop(0, `${theme.accent}1b`);
  orb2.addColorStop(1, `${theme.accent}00`);
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, width, height);
}

function triggerDownload(canvas: HTMLCanvasElement, filename: string) {
  const url = canvas.toDataURL("image/png", 1.0);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/** Export Monthly Reading Calendar as crisp PNG poster */
export async function exportMonthlyCalendarPng(options: {
  year: number;
  monthIndex: number; // 0..11
  logs: ReadingLogItem[];
  themeId: ExportThemeId;
  readerName?: string;
}) {
  if (typeof document !== "undefined" && document.fonts) {
    await document.fonts.ready;
  }

  const { year, monthIndex, logs, themeId, readerName = "Family JS" } = options;
  const theme = THEMES[themeId];
  const monthPrefix = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  const monthLogs = logs.filter((l) => l.read_date.startsWith(monthPrefix));

  // Preload all unique cover images in parallel
  const coverMap = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    Array.from(new Set(monthLogs.map((l) => l.book?.cover_url).filter(Boolean) as string[])).map(
      async (url) => {
        coverMap.set(url, await loadImageSafe(url));
      },
    ),
  );

  // Calendar grid geometry
  const firstDayOfWeek = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((firstDayOfWeek + daysInMonth) / 7) * 7;
  const rows = totalCells / 7;

  const width = 1440;
  const padX = 76;
  const headerH = 210;
  const weekdayH = 48;
  const cellGap = 14;
  const gridW = width - padX * 2;
  const cellW = (gridW - cellGap * 6) / 7;
  const cellH = rows >= 6 ? 172 : 196;
  const gridH = rows * cellH + (rows - 1) * cellGap;
  const summaryH = monthLogs.length > 0 ? 156 : 70;
  const footerH = 76;
  const height = headerH + weekdayH + gridH + summaryH + footerH + 40;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  drawBackdrop(ctx, width, height, theme);

  // Outer poster frame
  ctx.save();
  roundRect(ctx, 36, 36, width - 72, height - 72, 36);
  ctx.fillStyle = theme.cardBg;
  ctx.shadowColor = theme.shadow;
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fill();
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Header
  const topY = 88;
  ctx.fillStyle = theme.accent;
  ctx.font = '700 18px "Space Mono", monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`FAMILY JS · READING CALENDAR · ${EN_MONTHS[monthIndex]} ${year}`, padX, topY);

  ctx.fillStyle = theme.ink;
  ctx.font = '700 56px "Noto Sans Thai", sans-serif';
  ctx.fillText(`${THAI_MONTHS[monthIndex]} ${year}`, padX, topY + 32);

  // Right stats pills
  const totalPages = monthLogs.reduce((acc, item) => acc + (item.book?.page_count || 0), 0);
  const pillY = topY + 26;
  const countPillW = 248;
  const countPillX = width - padX - countPillW;

  ctx.save();
  roundRect(ctx, countPillX, pillY, countPillW, 88, 22);
  ctx.fillStyle = theme.accentSoft;
  ctx.fill();
  ctx.strokeStyle = `${theme.accent}44`;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = theme.accentText;
  ctx.textAlign = "center";
  ctx.font = '700 38px "Space Mono", "Noto Sans Thai", sans-serif';
  ctx.fillText(`${monthLogs.length} เล่ม`, countPillX + countPillW / 2, pillY + 12);
  ctx.font = '600 16px "Noto Sans Thai", sans-serif';
  ctx.fillText(
    totalPages > 0 ? `รวม ${totalPages.toLocaleString()} หน้า` : "อ่านจบในเดือนนี้",
    countPillX + countPillW / 2,
    pillY + 58,
  );

  // Weekday headers
  const weekY = headerH + 8;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '700 18px "Noto Sans Thai", sans-serif';
  for (let d = 0; d < 7; d++) {
    const cx = padX + d * (cellW + cellGap) + cellW / 2;
    ctx.fillStyle = d === 0 || d === 6 ? theme.accent : theme.muted;
    ctx.fillText(THAI_WEEKDAYS[d], cx, weekY + weekdayH / 2 - 4);
  }

  // Group logs by day
  const byDay = new Map<number, ReadingLogItem[]>();
  for (const log of monthLogs) {
    const dayNum = Number(log.read_date.slice(8, 10));
    if (!Number.isNaN(dayNum)) {
      const list = byDay.get(dayNum) || [];
      list.push(log);
      byDay.set(dayNum, list);
    }
  }

  // Draw day cells
  const gridStartY = weekY + weekdayH;
  for (let idx = 0; idx < totalCells; idx++) {
    const row = Math.floor(idx / 7);
    const col = idx % 7;
    const x = padX + col * (cellW + cellGap);
    const y = gridStartY + row * (cellH + cellGap);
    const dayNum = idx - firstDayOfWeek + 1;
    const inMonth = dayNum >= 1 && dayNum <= daysInMonth;
    const dayLogs = inMonth ? byDay.get(dayNum) || [] : [];

    ctx.save();
    roundRect(ctx, x, y, cellW, cellH, 16);
    ctx.fillStyle = inMonth
      ? dayLogs.length > 0
        ? theme.cellBg
        : theme.cellEmptyBg
      : "transparent";
    if (inMonth) {
      ctx.fill();
      ctx.strokeStyle = dayLogs.length > 0 ? `${theme.accent}66` : theme.cellBorder;
      ctx.lineWidth = dayLogs.length > 0 ? 1.8 : 1;
      ctx.stroke();
    }
    ctx.restore();

    if (!inMonth) continue;

    // Day number
    ctx.fillStyle = dayLogs.length > 0 ? theme.accent : theme.muted;
    ctx.font = `700 17px "Space Mono", sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(String(dayNum), x + 12, y + 10);

    // Draw covers inside cell
    if (dayLogs.length === 1) {
      const item = dayLogs[0];
      const coverH = cellH - 44;
      const coverW = Math.min(cellW - 28, Math.round(coverH * 0.68));
      const coverX = x + (cellW - coverW) / 2;
      const coverY = y + 32 + (cellH - 44 - coverH) / 2;
      const img = item.book?.cover_url ? coverMap.get(item.book.cover_url) ?? null : null;
      drawBookCover(ctx, img, item.book, coverX, coverY, coverW, coverH, 8);
    } else if (dayLogs.length >= 2) {
      const coverH = cellH - 52;
      const coverW = Math.min(Math.round(cellW * 0.52), Math.round(coverH * 0.68));
      const baseY = y + 36;
      const second = dayLogs[1];
      const first = dayLogs[0];

      // Back cover (2nd)
      const img2 = second.book?.cover_url ? coverMap.get(second.book.cover_url) ?? null : null;
      drawBookCover(ctx, img2, second.book, x + cellW - coverW - 12, baseY - 2, coverW, coverH, 7);

      // Front cover (1st)
      const img1 = first.book?.cover_url ? coverMap.get(first.book.cover_url) ?? null : null;
      drawBookCover(ctx, img1, first.book, x + 12, baseY + 6, coverW, coverH, 7);

      // Count pill
      const badgeW = 34;
      const badgeH = 22;
      ctx.save();
      roundRect(ctx, x + cellW - badgeW - 8, y + 8, badgeW, badgeH, 11);
      ctx.fillStyle = theme.accent;
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = '700 12px "Space Mono", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`×${dayLogs.length}`, x + cellW - badgeW / 2 - 8, y + 19);
      ctx.restore();
    }
  }

  // Bottom book list summary
  const summaryY = gridStartY + gridH + 28;
  if (monthLogs.length > 0) {
    ctx.fillStyle = theme.muted;
    ctx.font = '700 15px "Noto Sans Thai", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText("หนังสือที่อ่านจบในเดือนนี้", padX, summaryY);

    const maxChips = 8;
    const shown = monthLogs.slice(0, maxChips);
    let chipX = padX;
    let chipY = summaryY + 30;
    const chipH = 38;
    const chipGap = 10;

    ctx.font = '600 16px "Noto Sans Thai", sans-serif';
    for (const item of shown) {
      const label = truncateText(ctx, item.book?.title || "หนังสือ", 280);
      const chipW = ctx.measureText(label).width + 32;
      if (chipX + chipW > width - padX) {
        chipX = padX;
        chipY += chipH + 10;
      }
      if (chipY > summaryY + 95) break;

      ctx.save();
      roundRect(ctx, chipX, chipY, chipW, chipH, 19);
      ctx.fillStyle = theme.pillBg;
      ctx.fill();
      ctx.strokeStyle = theme.pillBorder;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = theme.ink;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, chipX + 16, chipY + chipH / 2);
      ctx.restore();

      chipX += chipW + chipGap;
    }

    if (monthLogs.length > maxChips) {
      const moreText = `+ อีก ${monthLogs.length - maxChips} เล่ม`;
      ctx.fillStyle = theme.accent;
      ctx.font = '700 16px "Noto Sans Thai", sans-serif';
      ctx.textBaseline = "middle";
      ctx.fillText(moreText, chipX + 6, chipY + chipH / 2);
    }
  }

  // Footer
  const footerY = height - 84;
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, footerY - 18);
  ctx.lineTo(width - padX, footerY - 18);
  ctx.stroke();

  ctx.fillStyle = theme.muted;
  ctx.font = '700 15px "Space Mono", monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`${readerName.toUpperCase()} · READING TRACKER`, padX, footerY + 6);

  ctx.textAlign = "right";
  ctx.fillText("STORIES · BOOKS · LIFE", width - padX, footerY + 6);

  triggerDownload(
    canvas,
    `family-js-reading-${year}-${String(monthIndex + 1).padStart(2, "0")}.png`,
  );
}

/** Export Yearly 12-Month Reading Summary as crisp PNG poster */
export async function exportYearlyCalendarPng(options: {
  year: number;
  logs: ReadingLogItem[];
  themeId: ExportThemeId;
  readerName?: string;
}) {
  if (typeof document !== "undefined" && document.fonts) {
    await document.fonts.ready;
  }

  const { year, logs, themeId, readerName = "Family JS" } = options;
  const theme = THEMES[themeId];
  const yearPrefix = `${year}-`;
  const yearLogs = logs.filter((l) => l.read_date.startsWith(yearPrefix));

  // Preload up to 4 covers per month
  const urlsToLoad = new Set<string>();
  const byMonth: ReadingLogItem[][] = Array.from({ length: 12 }, () => []);
  for (const log of yearLogs) {
    const m = Number(log.read_date.slice(5, 7)) - 1;
    if (m >= 0 && m < 12) {
      byMonth[m].push(log);
    }
  }
  byMonth.forEach((list) => {
    list.slice(0, 4).forEach((item) => {
      if (item.book?.cover_url) urlsToLoad.add(item.book.cover_url);
    });
  });

  const coverMap = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    Array.from(urlsToLoad).map(async (url) => {
      coverMap.set(url, await loadImageSafe(url));
    }),
  );

  const width = 1440;
  const height = 1860;
  const padX = 76;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");

  drawBackdrop(ctx, width, height, theme);

  // Outer card
  ctx.save();
  roundRect(ctx, 36, 36, width - 72, height - 72, 36);
  ctx.fillStyle = theme.cardBg;
  ctx.shadowColor = theme.shadow;
  ctx.shadowBlur = 40;
  ctx.shadowOffsetY = 18;
  ctx.fill();
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Header
  const topY = 88;
  ctx.fillStyle = theme.accent;
  ctx.font = '700 18px "Space Mono", monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`FAMILY JS · YEAR IN BOOKS · ${year}`, padX, topY);

  ctx.fillStyle = theme.ink;
  ctx.font = '700 54px "Noto Sans Thai", sans-serif';
  ctx.fillText(`บันทึกการอ่านปี ${year}`, padX, topY + 32);

  // 3 summary KPI boxes
  const totalPages = yearLogs.reduce((acc, item) => acc + (item.book?.page_count || 0), 0);
  let bestMonthIdx = -1;
  let bestMonthCount = 0;
  byMonth.forEach((list, idx) => {
    if (list.length > bestMonthCount) {
      bestMonthCount = list.length;
      bestMonthIdx = idx;
    }
  });
  const activeMonths = byMonth.filter((l) => l.length > 0).length;

  const statsY = topY + 118;
  const statGap = 18;
  const statW = (width - padX * 2 - statGap * 2) / 3;
  const statH = 104;
  const stats = [
    { label: "อ่านจบตลอดปี", value: `${yearLogs.length} เล่ม`, sub: `เฉลี่ย ${(yearLogs.length / 12).toFixed(1)} เล่ม/เดือน` },
    { label: "จำนวนหน้ารวม", value: totalPages > 0 ? `${totalPages.toLocaleString()}` : "—", sub: totalPages > 0 ? "หน้าตลอดทั้งปี" : "ยังไม่ระบุจำนวนหน้า" },
    {
      label: "เดือนที่อ่านมากที่สุด",
      value: bestMonthIdx >= 0 ? THAI_MONTHS[bestMonthIdx] : "—",
      sub: bestMonthIdx >= 0 ? `${bestMonthCount} เล่ม · อ่าน ${activeMonths}/12 เดือน` : "ยังไม่มีบันทึกในปีนี้",
    },
  ];

  stats.forEach((st, i) => {
    const sx = padX + i * (statW + statGap);
    ctx.save();
    roundRect(ctx, sx, statsY, statW, statH, 20);
    ctx.fillStyle = i === 0 ? theme.accentSoft : theme.pillBg;
    ctx.fill();
    ctx.strokeStyle = i === 0 ? `${theme.accent}44` : theme.pillBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = "left";
    ctx.fillStyle = theme.muted;
    ctx.font = '600 15px "Noto Sans Thai", sans-serif';
    ctx.fillText(st.label, sx + 22, statsY + 16);

    ctx.fillStyle = i === 0 ? theme.accentText : theme.ink;
    ctx.font = '700 32px "Noto Sans Thai", sans-serif';
    ctx.fillText(st.value, sx + 22, statsY + 40);

    ctx.fillStyle = theme.muted;
    ctx.font = '500 14px "Noto Sans Thai", sans-serif';
    ctx.fillText(st.sub, sx + 22, statsY + 79);
  });

  // 3 x 4 Month grid
  const gridY = statsY + statH + 34;
  const cols = 3;
  const rows = 4;
  const mGap = 18;
  const cardW = (width - padX * 2 - mGap * (cols - 1)) / cols;
  const cardH = 294;

  for (let m = 0; m < 12; m++) {
    const col = m % cols;
    const row = Math.floor(m / cols);
    const mx = padX + col * (cardW + mGap);
    const my = gridY + row * (cardH + mGap);
    const list = byMonth[m];

    ctx.save();
    roundRect(ctx, mx, my, cardW, cardH, 22);
    ctx.fillStyle = list.length > 0 ? theme.cellBg : theme.cellEmptyBg;
    ctx.fill();
    ctx.strokeStyle = list.length > 0 ? `${theme.accent}55` : theme.cellBorder;
    ctx.lineWidth = list.length > 0 ? 1.8 : 1;
    ctx.stroke();
    ctx.restore();

    // Month header
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = theme.ink;
    ctx.font = '700 22px "Noto Sans Thai", sans-serif';
    ctx.fillText(THAI_MONTHS[m], mx + 20, my + 18);

    // Count pill
    const pillText = `${list.length} เล่ม`;
    ctx.font = '700 15px "Noto Sans Thai", sans-serif';
    const pw = ctx.measureText(pillText).width + 24;
    ctx.save();
    roundRect(ctx, mx + cardW - pw - 18, my + 18, pw, 30, 15);
    ctx.fillStyle = list.length > 0 ? theme.accentSoft : theme.pillBg;
    ctx.fill();
    ctx.fillStyle = list.length > 0 ? theme.accentText : theme.muted;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(pillText, mx + cardW - pw / 2 - 18, my + 33);
    ctx.restore();

    if (list.length === 0) {
      ctx.fillStyle = `${theme.muted}66`;
      ctx.font = '500 16px "Noto Sans Thai", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("ยังไม่มีบันทึก", mx + cardW / 2, my + cardH / 2 + 16);
    } else {
      const displayCount = Math.min(list.length, 4);
      const areaX = mx + 20;
      const areaY = my + 66;
      const areaW = cardW - 40;
      const areaH = cardH - 88;

      if (displayCount === 1) {
        const ch = areaH - 8;
        const cw = Math.min(areaW, Math.round(ch * 0.68));
        const cx = areaX + (areaW - cw) / 2;
        const cy = areaY + (areaH - ch) / 2;
        const item = list[0];
        const img = item.book?.cover_url ? coverMap.get(item.book.cover_url) ?? null : null;
        drawBookCover(ctx, img, item.book, cx, cy, cw, ch, 10);
      } else {
        const gap = 10;
        const cw = Math.min(
          Math.floor((areaW - gap * (displayCount - 1)) / displayCount),
          Math.round((areaH - 12) * 0.68),
        );
        const ch = Math.min(areaH - 8, Math.round(cw / 0.68));
        const totalRowW = cw * displayCount + gap * (displayCount - 1);
        const startX = areaX + (areaW - totalRowW) / 2;
        const startY = areaY + (areaH - ch) / 2;

        for (let i = 0; i < displayCount; i++) {
          const item = list[i];
          const img = item.book?.cover_url ? coverMap.get(item.book.cover_url) ?? null : null;
          drawBookCover(ctx, img, item.book, startX + i * (cw + gap), startY, cw, ch, 8);
        }

        if (list.length > 4) {
          const extraText = `+${list.length - 4}`;
          ctx.save();
          roundRect(ctx, mx + cardW - 58, my + cardH - 42, 42, 26, 13);
          ctx.fillStyle = theme.accent;
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.font = '700 13px "Space Mono", sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(extraText, mx + cardW - 37, my + cardH - 29);
          ctx.restore();
        }
      }
    }
  }

  // Genre breakdown row
  const genreCounts: Record<string, number> = {};
  for (const log of yearLogs) {
    const g = log.book?.genre_slug || "crime";
    genreCounts[g] = (genreCounts[g] || 0) + 1;
  }
  const genreEntries = Object.entries(genreCounts).sort((a, b) => b[1] - a[1]);
  const genreY = gridY + rows * cardH + (rows - 1) * mGap + 26;

  if (genreEntries.length > 0) {
    let gx = padX;
    ctx.font = '600 15px "Noto Sans Thai", sans-serif';
    for (const [slug, count] of genreEntries) {
      const name = GENRE_THEMES[slug as GenreId]?.name || slug;
      const text = `${name}: ${count} เล่ม`;
      const gw = ctx.measureText(text).width + 30;
      if (gx + gw > width - padX) break;

      ctx.save();
      roundRect(ctx, gx, genreY, gw, 36, 18);
      ctx.fillStyle = theme.pillBg;
      ctx.fill();
      ctx.strokeStyle = theme.pillBorder;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = theme.ink;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(text, gx + 15, genreY + 18);
      ctx.restore();
      gx += gw + 10;
    }
  }

  // Footer
  const footerY = height - 84;
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padX, footerY - 18);
  ctx.lineTo(width - padX, footerY - 18);
  ctx.stroke();

  ctx.fillStyle = theme.muted;
  ctx.font = '700 15px "Space Mono", monospace';
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(`${readerName.toUpperCase()} · YEAR IN BOOKS ${year}`, padX, footerY + 6);

  ctx.textAlign = "right";
  ctx.fillText("STORIES · BOOKS · LIFE", width - padX, footerY + 6);

  triggerDownload(canvas, `family-js-reading-year-${year}.png`);
}
