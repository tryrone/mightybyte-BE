import express from "express";
import cors from "cors";
import { UrlService } from "./urlService";
import { SSEService } from "./sseService";

const app = express();
const HTTP_PORT = process.env.HTTP_PORT
  ? parseInt(process.env.HTTP_PORT)
  : 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Services
const urlService = new UrlService();
const sseService = new SSEService();

// Determine base URL
const getBaseUrl = (req: express.Request): string => {
  const protocol =
    req.secure || req.get("x-forwarded-proto") === "https" ? "https" : "http";
  const host = req.get("host") || `localhost:${HTTP_PORT}`;
  return `${protocol}://${host}`;
};

/**
 * GET /events - Server-Sent Events endpoint
 * Establishes SSE connection for real-time delivery
 */
app.get("/events", (req, res) => {
  const clientId = sseService.createConnection(res);
  console.log(`SSE connection established for client: ${clientId}`);
});

/**
 * POST /url - Shorten a URL
 * Receives URL via parameter, generates short code, and sends result via SSE
 */
app.post("/url", async (req, res) => {
  try {
    const { url, clientId } = req.body;

    // Validation
    if (!url) {
      return res.status(400).json({ error: "URL parameter is required" });
    }

    if (!clientId) {
      return res.status(400).json({
        error: "clientId parameter is required for SSE delivery",
      });
    }

    // Check if client is connected
    if (!sseService.isClientConnected(clientId)) {
      return res.status(400).json({ error: "Client not connected to SSE" });
    }

    const baseUrl = getBaseUrl(req);
    const shortenedUrl = await urlService.shortenUrl(url, baseUrl);

    // Send result via SSE (not HTTP response)
    const delivered = await sseService.deliverShortenedUrl(
      clientId,
      shortenedUrl
    );

    if (!delivered) {
      return res.status(500).json({
        error: "Failed to deliver result via SSE",
      });
    }

    // Return acknowledgment that request was processed (but not the result)
    res.status(202).json({
      message: "URL shortening request processed. Result delivered via SSE.",
      status: "delivered",
    });
  } catch (error) {
    console.error("Error shortening URL:", error);
    res.status(500).json({
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * GET /:shortCode - Retrieve original URL
 * Returns JSON object with original URL
 */
app.get("/:shortCode", async (req, res) => {
  try {
    const { shortCode } = req.params;

    if (!shortCode || shortCode.length !== 5) {
      return res.status(400).json({ error: "Invalid short code format" });
    }

    const originalUrl = await urlService.getOriginalUrl(shortCode);

    if (!originalUrl) {
      return res.status(404).json({ error: "Short URL not found" });
    }

    res.json({ url: originalUrl });
  } catch (error) {
    console.error("Error retrieving URL:", error);
    res.status(500).json({
      error: "Internal server error",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

/**
 * GET /health - Health check endpoint
 */
app.get("/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    connectedClients: sseService.getConnectedClients(),
    totalMappings: urlService.getAllMappings().length,
  });
});

/**
 * GET /stats - Statistics endpoint (for debugging)
 */
app.get("/stats", (req, res) => {
  res.json({
    totalMappings: urlService.getAllMappings().length,
    connectedClients: sseService.getConnectedClients(),
    mappings: urlService.getAllMappings().map((m) => ({
      shortCode: m.shortCode,
      originalUrl: m.originalUrl,
      createdAt: m.createdAt,
    })),
  });
});

// Error handling middleware
app.use(
  (
    err: Error,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    console.error("Unhandled error:", err);
    res.status(500).json({
      error: "Internal server error",
      message:
        process.env.NODE_ENV === "development"
          ? err.message
          : "Something went wrong",
    });
  }
);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Endpoint not found" });
});

// Initialize services and start server
async function startServer() {
  try {
    // Load existing URL mappings
    await urlService.loadMappings();

    // Start HTTP server
    app.listen(HTTP_PORT, () => {
      console.log(`HTTP Server running on port ${HTTP_PORT}`);
      console.log(
        `SSE endpoint available at http://localhost:${HTTP_PORT}/events`
      );
      console.log(
        `Health check available at http://localhost:${HTTP_PORT}/health`
      );
      console.log(
        `Statistics available at http://localhost:${HTTP_PORT}/stats`
      );
    });
  } catch (error) {
    console.error("Error starting server:", error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on("SIGINT", () => {
  console.log("Received SIGINT, shutting down gracefully");
  sseService.close();
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("Received SIGTERM, shutting down gracefully");
  sseService.close();
  process.exit(0);
});

// Start the server
startServer();
