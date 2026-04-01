import { Server as SocketIOServer } from "socket.io";
import type { Server as HTTPServer } from "http";

let io: SocketIOServer | null = null;

export function initSocketServer(httpServer: HTTPServer) {
  io = new SocketIOServer(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] },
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

export function getIO() {
  return io;
}
