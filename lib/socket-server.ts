import { Server as SocketIOServer } from "socket.io";
import type { Server as HTTPServer } from "http";

let io: SocketIOServer | null = null;

export function initSocketServer(httpServer: HTTPServer) {
  const allowedOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",")
    : ["https://skylounge.nixlab.ai"];

  io = new SocketIOServer(httpServer, {
    cors: { origin: allowedOrigins, methods: ["GET", "POST"] },
    path: "/api/socketio",
  });

  io.on("connection", (socket) => {
    socket.on("join", (room: string) => socket.join(room));
    socket.on("leave", (room: string) => socket.leave(room));
    socket.on("print-bridge:register", () => socket.join("room:printer"));

    socket.on("fis:yazdir", (data) => {
      io!.to("room:printer").emit("kasa:yazdir", data);
    });
  });

  return io;
}
