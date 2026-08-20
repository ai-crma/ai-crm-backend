import { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/errors";
import { createLogger } from "../config/logger";

const log = createLogger("ERROR");

export function errorHandler(err: Error, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      statusCode: err.statusCode,
    });
    return;
  }

  log.error(`Unhandled error: ${err.message}`, { stack: err.stack, path: req.path });

  res.status(500).json({
    error: "Internal server error",
    statusCode: 500,
  });
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.path}`,
    statusCode: 404,
  });
}
