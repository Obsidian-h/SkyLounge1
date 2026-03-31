import { io, Socket } from "socket.io-client";
import { config } from "./config";
import { yazdir } from "./printer";
import { mutfakFisi, adisyonFisi } from "./formatter";

let socket: Socket;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

function baglan() {
  console.log(`Sunucuya bağlanılıyor: ${config.serverUrl}`);

  socket = io(config.serverUrl, {
    path: "/api/socketio",
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionDelay: 3000,
    reconnectionAttempts: Infinity,
  });

  socket.on("connect", () => {
    console.log("Sunucuya bağlandı!");
    socket.emit("print-bridge:register");
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  });

  socket.on("disconnect", (reason) => {
    console.warn(`Bağlantı koptu: ${reason}`);
  });

  socket.on("connect_error", (err) => {
    console.error(`Bağlantı hatası: ${err.message}`);
  });

  // Mutfak fişi
  socket.on("mutfak:yazdir", async (data) => {
    console.log(`Mutfak fişi yazdırılıyor - Masa ${data.masaNo}`);
    const basarili = await yazdir((p) => mutfakFisi(p, data));
    if (basarili) {
      console.log("Mutfak fişi yazdırıldı!");
    } else {
      console.error("Mutfak fişi yazdırılamadı!");
    }
  });

  // Adisyon fişi
  socket.on("kasa:yazdir", async (data) => {
    console.log(`Adisyon fişi yazdırılıyor - Masa ${data.masaNo}`);
    const basarili = await yazdir((p) => adisyonFisi(p, data));
    if (basarili) {
      console.log("Adisyon fişi yazdırıldı!");
    } else {
      console.error("Adisyon fişi yazdırılamadı!");
    }
  });
}

// Başlat
console.log("=== Sky Lounge Print Bridge ===");
console.log(`Yazıcı: ${config.printer.type} - ${config.printer.host}:${config.printer.port}`);
baglan();

// Graceful shutdown
process.on("SIGINT", () => {
  console.log("\nKapatılıyor...");
  socket?.disconnect();
  process.exit(0);
});
