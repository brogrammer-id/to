// Jalankan: bun download-images.ts [file.md]
import { mkdir } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

const file = process.argv[2] ?? "RESULT.md";
const original = await Bun.file(file).text();
const imgDir = join(dirname(file), "images");

// <img src="..."> diubah ke sintaks markdown
let md = original.replace(/<img\b[^>]*?\bsrc="([^"]+)"[^>]*>/g, "![]($1)");

const urls = [...new Set(md.match(/https?:\/\/[^\s)"'<>\\]+\.(?:webp|png|jpe?g|gif|svg)/gi) ?? [])];
if (!urls.length) {
  console.log(`Tidak ada link gambar di ${file}`);
  process.exit(0);
}

await mkdir(imgDir, { recursive: true });
const failed: string[] = [];

for (const [i, url] of urls.entries()) {
  const name = basename(new URL(url).pathname);
  const path = join(imgDir, name);
  try {
    if (!(await Bun.file(path).exists())) {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      await Bun.write(path, await res.arrayBuffer());
    }
    md = md.replaceAll(url, `images/${name}`);
    console.log(`[${i + 1}/${urls.length}] ok ${name}`);
  } catch (err) {
    failed.push(url);
    console.error(`[${i + 1}/${urls.length}] GAGAL ${url} - ${(err as Error).message}`);
  }
}

if (md !== original) {
  const backup = `${file}.bak`;
  if (!(await Bun.file(backup).exists())) await Bun.write(backup, original);
  await Bun.write(file, md);
}

console.log(`Selesai: ${urls.length - failed.length} berhasil, ${failed.length} gagal`);