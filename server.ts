import { createServer } from "http";
import next from "next";
import { initSocketServer } from "./lib/socket-server";

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const httpServer = createServer(handle);
  const io = initSocketServer(httpServer);
  (globalThis as Record<string, unknown>).__socketio = io;

  httpServer.listen(port, hostname, () => {
    console.log(`> Sky Lounge http://${hostname}:${port}`);
  });
});
