import pdfParse from "pdf-parse";

export async function extractPdfText(file: File) {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const parsed = await pdfParse(buffer);

  return {
    text: parsed.text,
    pages: parsed.numpages
  };
}
