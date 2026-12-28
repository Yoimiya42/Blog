import { missingFilesScript } from "@/lib/missing-files";

/** First in the `<head>` of both root layouts (ADR-0050). */
export function MissingFilesScript() {
  return <script dangerouslySetInnerHTML={{ __html: missingFilesScript }} />;
}
