"use client";

import { useEffect, useRef } from "react";
import { getSocket } from "@/lib/socket";
import type { Socket } from "socket.io-client";
import type { ServerToClientEvents, ClientToServerEvents } from "@/types/socket";

type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function useSocket(room?: string) {
  const socketRef = useRef<TypedSocket | null>(null);

  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;

    if (room) {
      socket.emit("join", room);
    }

    return () => {
      // Unmount'ta room'dan çık (socket alive kalır)
      if (room) {
        socket.emit("leave", room);
      }
    };
  }, [room]);

  return socketRef;
}
