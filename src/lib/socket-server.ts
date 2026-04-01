import { Server as SocketIOServer } from "socket.io";
import type { Server as HTTPServer } from "http";
import type { ServerToClientEvents, ClientToServerEvents } from "@/types/socket";

let io: SocketIOServer<ClientToServerEvents, ServerToClientEvents> | null = null;

export function initSocketServer(httpServer: HTTPServer) {
  io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
    path: "/api/socketio",
  });

  io.on("connection", (socket) => {
    console.log(`Socket bağlandı: ${socket.id}`);

    socket.on("join", (room) => {
      socket.join(room);
      console.log(`${socket.id} -> ${room} odasına katıldı`);
    });

    socket.on("leave", (room) => {
      socket.leave(room);
      console.log(`${socket.id} -> ${room} odasından ayrıldı`);
    });

    socket.on("print-bridge:register", () => {
      socket.join("room:printer");
      console.log(`Print bridge kaydoldu: ${socket.id}`);
    });

    // Kasa'dan fiş yazdırma isteği → printer room'a ilet
    socket.on("fis:yazdir", (data) => {
      io!.to("room:printer").emit("kasa:yazdir", data);
      console.log(`Fiş yazdırma isteği: Masa ${data.masaNo}`);
    });

    socket.on("disconnect", () => {
      console.log(`Socket ayrıldı: ${socket.id}`);
    });
  });

  return io;
}

export function getIO() {
  if (!io) throw new Error("Socket.io henüz başlatılmadı");
  return io;
}
