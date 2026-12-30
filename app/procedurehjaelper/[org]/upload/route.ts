// Fil: app/procedurehjaelper/[org]/upload/route.ts
// Status: NY
// Modtager én fil ad gangen fra lederens upload og tager proceduren i brug.

import { NextResponse, type NextRequest } from "next/server";
import { fileKind, readLines } from "@/lib/procedures/read-file";
import { hasCpr, splitIntoPoints } from "@/lib/procedures/split";
import { getLeader } from "@/lib/require-leader";

export const maxDuration = 60;

const MAX_FILE = 4 * 1024 * 1024;
const MAX_TEXT = 300_000;
const MAX_POINTS = 300;

const fail = (message: string, status = 422) =>
  NextResponse.json({ message }, { status });

const titleFrom = (filename: string) =>
  filename
    .replace(/\.[^.]+$/, "")
    .replace(/_+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200) || filename.slice(0, 200);

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ org: string }> },
) {
  // Kun vores egen side må uploade.
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const origin = request.headers.get("origin");
  if (!origin || new URL(origin).host !== host) return fail("Ingen adgang.", 403);

  const { org } = await params;
  const leader = await getLeader(org);
  if (!leader) return fail("Du er ikke logget ind som leder her.", 403);

  const file = (await request.formData()).get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Filen er tom.");
  if (file.size > MAX_FILE) return fail("Filen fylder mere end 4 MB.");

  const data = Buffer.from(await file.arrayBuffer());
  const kind = fileKind(data);
  if (!kind) return fail("Det er ikke en PDF- eller Word-fil.");

  let points;
  try {
    points = splitIntoPoints(await readLines(data, kind));
  } catch (error) {
    console.error("Kunne ikke læse filen:", error);
    return fail("Filen kan ikke læses. Den er måske ødelagt eller låst.");
  }

  const text = points.map((p) => `${p.heading}\n${p.text}`).join("\n");
  if (text.trim().length < 20) {
    return fail("Der er ingen tekst i filen. Den er måske scannet som billede.");
  }
  if (text.length > MAX_TEXT || points.length > MAX_POINTS) {
    return fail("Filen er for lang. Del den op i flere.");
  }
  if (hasCpr(text)) {
    return fail("Der står noget i filen, der ligner et CPR-nummer.");
  }

  const { data: result, error } = await leader.supabase.rpc("publish_procedure", {
    p_org: org,
    p_title: titleFrom(file.name),
    p_filename: file.name.slice(0, 200),
    // PostgreSQL kan ikke gemme nul-tegn.
    p_points: points.map((p) => ({
      heading: p.heading.replaceAll("\0", ""),
      text: p.text.replaceAll("\0", ""),
    })),
  });
  if (error?.code === "42501") {
    return fail("Licensen er sat på pause eller stoppet. Kontakt os.", 403);
  }
  if (error) {
    console.error("Kunne ikke gemme procedure:", error.message);
    return fail("Filen kunne ikke gemmes. Prøv igen.", 500);
  }
  return NextResponse.json({ result });
}
