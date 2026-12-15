import { NextResponse } from "next/server";
import { syncAllChannels } from "@/lib/youtube";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const data = await syncAllChannels();
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error) {
    console.error("YouTube sync error:", error);
    return NextResponse.json(
      { error: "No se pudo sincronizar con YouTube en este momento." },
      { status: 500 }
    );
  }
}
