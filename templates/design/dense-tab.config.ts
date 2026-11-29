import {defineConfig} from "@playwright/test";
export default defineConfig({
 testDir:"./e2e",
 retries:0,
 workers:1,
 timeout:120_000,
 expect:{timeout:12_000},
 use:{baseURL:process.env.APP_URL,storageState:process.env.DENSE_STATE,channel:"chromium",headless:false,viewport:{width:1280,height:720},deviceScaleFactor:2},
});
