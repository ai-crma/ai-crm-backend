import { Server as HTTPServer } from "http";
import { Server, Socket } from "socket.io";
import { createLogger } from "../config/logger";

const log = createLogger("SOCKET");

let io: Server | null = null;

export function initSocketIO(httpServer: HTTPServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  // No JWT auth required - username-based flow
  io.on("connection", (socket: Socket) => {
    log.info(`Client connected: ${socket.id}`);

    socket.on("disconnect", () => {
      log.info(`Client disconnected: ${socket.id}`);
    });
  });

  log.info("Socket.IO initialized");
  return io;
}

export function getIO(): Server | null {
  return io;
}
