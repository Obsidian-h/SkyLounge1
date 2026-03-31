import dotenv from "dotenv";
dotenv.config();

export const config = {
  serverUrl: process.env.SERVER_URL || "http://localhost:3000",
  printer: {
    type: (process.env.PRINTER_TYPE || "tcp") as "tcp" | "usb",
    host: process.env.PRINTER_HOST || "192.168.1.100",
    port: parseInt(process.env.PRINTER_PORT || "9100", 10),
    usbVid: process.env.PRINTER_USB_VID || "",
    usbPid: process.env.PRINTER_USB_PID || "",
  },
};
