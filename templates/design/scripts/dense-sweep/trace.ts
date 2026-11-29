import type { Browser } from "@playwright/test";
import { open } from "node:fs/promises";

export async function startTrace(browser: Browser, path: string) {
  const session = await browser.newBrowserCDPSession();
  await session.send("Tracing.start", {
    categories: "devtools.timeline,disabled-by-default-devtools.timeline,blink.user_timing,toplevel,cc,viz",
    transferMode: "ReturnAsStream", streamFormat: "json", streamCompression: "gzip",
  });
  return async () => {
    const completed = new Promise<{stream?: string}>(res => session.once("Tracing.tracingComplete",res));
    await session.send("Tracing.end");
    const { stream } = await completed;
    if (!stream) throw Error("Chromium returned no trace");
    const output=await open(path,"w");
    try {
      while(true){
        const part=await session.send("IO.read",{handle:stream,size:1024*1024});
        await output.writeFile(Buffer.from(part.data,part.base64Encoded?"base64":"utf8"));
        if(part.eof) break;
      }
    } finally {await output.close();await session.send("IO.close",{handle:stream});await session.detach();}
  };
}
