export interface UrlMapping {
  shortCode: string;
  originalUrl: string;
  createdAt: Date;
}

export interface ShortenResponse {
  shortenedURL: string;
}

export interface ClientConnection {
  id: string;
  ws: any;
  lastSeen: Date;
}

export interface PendingDelivery {
  clientId: string;
  message: ShortenResponse;
  attempts: number;
  lastAttempt: Date;
  maxAttempts: number;
}
