/**
 * Frame HTML is verbose and compresses about tenfold; sent raw, a large one
 * outgrows the request size hosted functions accept.
 */
export async function gzipBase64(text: string): Promise<string> {
  const compression = new CompressionStream("gzip");
  const writer = compression.writable.getWriter();
  const written = writer
    .write(new TextEncoder().encode(text))
    .then(() => writer.close());
  const reader = compression.readable.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  await written;
  let binary = "";
  for (const chunk of chunks) {
    for (let start = 0; start < chunk.length; start += 0x8000) {
      binary += String.fromCharCode(...chunk.subarray(start, start + 0x8000));
    }
  }
  return btoa(binary);
}
