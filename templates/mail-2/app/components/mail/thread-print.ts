type PrintHost = Window & {
  MailNative?: { isNative?: boolean };
  NativeApi?: { onPrint?: () => void };
};

export async function printThread(
  close: () => void | Promise<void>,
  host: PrintHost = window,
) {
  await close();
  host.requestAnimationFrame(() => {
    if (host.MailNative?.isNative && host.NativeApi?.onPrint) {
      host.NativeApi.onPrint();
    } else {
      host.print();
    }
  });
}
