import { Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { ShortenResponse } from "./types";

interface SSEConnection {
  id: string;
  res: Response;
  lastSeen: Date;
}

export class SSEService {
  private connections: Map<string, SSEConnection> = new Map();
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Clean up stale connections every 30 seconds
    this.cleanupInterval = setInterval(() => {
      this.cleanupStaleConnections();
    }, 30000);
  }

  /**
   * Establish SSE connection for a client
   */
  createConnection(res: Response): string {
    const clientId = uuidv4();

    // Set SSE headers
    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Cache-Control",
    });

    // Send initial connection event
    this.sendEvent(res, "connection", { clientId });

    // Store connection
    const connection: SSEConnection = {
      id: clientId,
      res,
      lastSeen: new Date(),
    };

    this.connections.set(clientId, connection);

    // Handle client disconnect
    res.on("close", () => {
      this.connections.delete(clientId);
      console.log(`SSE client disconnected: ${clientId}`);
    });

    // Send periodic heartbeat
    const heartbeat = setInterval(() => {
      if (this.connections.has(clientId)) {
        this.sendEvent(res, "heartbeat", {
          timestamp: new Date().toISOString(),
        });
      } else {
        clearInterval(heartbeat);
      }
    }, 30000);

    console.log(`SSE client connected: ${clientId}`);
    return clientId;
  }

  /**
   * Send shortened URL to specific client
   */
  async deliverShortenedUrl(
    clientId: string,
    shortenedUrl: string
  ): Promise<boolean> {
    const connection = this.connections.get(clientId);
    if (!connection) {
      console.error(`SSE client ${clientId} not found`);
      return false;
    }

    const response: ShortenResponse = { shortenedURL: shortenedUrl };
    const deliveryId = uuidv4();

    try {
      this.sendEvent(connection.res, "shortenedUrl", {
        deliveryId,
        data: response,
      });

      connection.lastSeen = new Date();
      console.log(`Delivered shortened URL to SSE client ${clientId}`);
      return true;
    } catch (error) {
      console.error(`Error delivering to SSE client ${clientId}:`, error);
      this.connections.delete(clientId);
      return false;
    }
  }

  /**
   * Send event to specific connection
   */
  private sendEvent(res: Response, eventType: string, data: any): void {
    const eventData = JSON.stringify(data);
    res.write(`event: ${eventType}\n`);
    res.write(`data: ${eventData}\n\n`);
  }

  /**
   * Broadcast to all connected clients
   */
  broadcast(eventType: string, data: any): void {
    for (const connection of this.connections.values()) {
      try {
        this.sendEvent(connection.res, eventType, data);
        connection.lastSeen = new Date();
      } catch (error) {
        console.error(`Error broadcasting to client ${connection.id}:`, error);
        this.connections.delete(connection.id);
      }
    }
  }

  /**
   * Clean up stale connections (no activity for 5 minutes)
   */
  private cleanupStaleConnections(): void {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);

    for (const [clientId, connection] of this.connections.entries()) {
      if (connection.lastSeen < fiveMinutesAgo) {
        try {
          connection.res.end();
        } catch (error) {
          // Connection already closed
        }
        this.connections.delete(clientId);
        console.log(`Cleaned up stale SSE connection: ${clientId}`);
      }
    }
  }

  /**
   * Get connected client count
   */
  getConnectedClients(): number {
    return this.connections.size;
  }

  /**
   * Check if client is connected
   */
  isClientConnected(clientId: string): boolean {
    return this.connections.has(clientId);
  }

  /**
   * Close all connections
   */
  close(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }

    for (const connection of this.connections.values()) {
      try {
        connection.res.end();
      } catch (error) {
        // Connection already closed
      }
    }

    this.connections.clear();
    console.log("SSE service closed");
  }
}
