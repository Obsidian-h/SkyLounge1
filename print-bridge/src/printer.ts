import {
  printer as ThermalPrinter,
  types as PrinterTypes,
} from "node-thermal-printer";

import { config } from "./config";

let printerInstance: InstanceType<typeof ThermalPrinter> | null = null;

export async function getPrinter(): Promise<InstanceType<typeof ThermalPrinter>> {
  if (printerInstance) {
    const connected = await printerInstance.isPrinterConnected();
    if (connected) return printerInstance;
  }

  // TCP bağlantısı dene
  if (config.printer.type === "tcp") {
    console.log(
      `TCP yazıcı deneniyor: ${config.printer.host}:${config.printer.port}`
    );
    printerInstance = new ThermalPrinter({
      type: PrinterTypes.EPSON,
      interface: `tcp://${config.printer.host}:${config.printer.port}`,
      options: {
        timeout: 5000,
      },
    });

    const connected = await printerInstance.isPrinterConnected();
    if (connected) {
      console.log("TCP yazıcıya bağlandı!");
      return printerInstance;
    }
    console.warn("TCP yazıcıya bağlanılamadı");
  }

  // USB bağlantısı dene
  if (config.printer.usbVid && config.printer.usbPid) {
    console.log("USB yazıcı deneniyor...");
    printerInstance = new ThermalPrinter({
      type: PrinterTypes.EPSON,
      interface: `usb://${config.printer.usbVid}/${config.printer.usbPid}`,
    });

    const connected = await printerInstance.isPrinterConnected();
    if (connected) {
      console.log("USB yazıcıya bağlandı!");
      return printerInstance;
    }
    console.warn("USB yazıcıya bağlanılamadı");
  }

  throw new Error("Yazıcıya bağlanılamadı (TCP/USB)");
}

export async function yazdir(
  hazirla: (p: InstanceType<typeof ThermalPrinter>) => void
): Promise<boolean> {
  try {
    const p = await getPrinter();
    hazirla(p);
    await p.execute();
    p.clear();
    return true;
  } catch (err) {
    console.error("Yazdırma hatası:", err);
    printerInstance = null;
    return false;
  }
}
