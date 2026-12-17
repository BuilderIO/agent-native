import { zoneCatalog } from "./calendar-time-zones";

export interface ZoneCatalogRequest {
  at: number;
  locale: string;
}

self.onmessage = ({ data }: MessageEvent<ZoneCatalogRequest>) => {
  self.postMessage(zoneCatalog(new Date(data.at), data.locale));
  self.close();
};
