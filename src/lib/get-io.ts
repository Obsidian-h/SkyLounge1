import type { Server as SocketIOServer } from "socket.io";
import type { ServerToClientEvents, ClientToServerEvents } from "@/types/socket";

type TypedIO = SocketIOServer<ClientToServerEvents, ServerToClientEvents>;

/**
 * API route'lardan Socket.IO instance'ına erişim.
 * server.ts'de globalThis.__socketio olarak set ediliyor.
 * Null dönebilir — emit öncesi kontrol gerekli.
 */
export function getIO(): TypedIO | null {
  return ((globalThis as Record<string, unknown>).__socketio as TypedIO) ?? null;
}
