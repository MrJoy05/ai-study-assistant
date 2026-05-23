import path from "path";

export function dataFilePath(fileName: string) {
  const baseDir = process.env.VERCEL
    ? path.join("/tmp", "ai-study-assistant")
    : path.join(process.cwd(), "data");

  return path.join(baseDir, fileName);
}
