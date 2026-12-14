import { supabase } from "../api/supabase";

interface ReportContext {
  [key: string]: string | number | boolean | null | undefined;
}

/** Best-effort client error report. Never throws and never includes PII. */
export async function reportError(
  area: string,
  error: unknown,
  context: ReportContext = {},
): Promise<void> {
  try {
    const message =
      error instanceof Error ? error.message.slice(0, 300) : "Unknown error";
    await supabase.from("error_events").insert({
      area: area.slice(0, 80),
      message,
      context,
    });
  } catch {
    // Reporting must never affect the user flow.
  }
}
