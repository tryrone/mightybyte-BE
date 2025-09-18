import * as fs from "fs/promises";
import * as path from "path";
import { UrlMapping } from "./types";

export class UrlService {
  private dataFile: string;
  private urlMappings: Map<string, UrlMapping> = new Map();

  constructor(dataDir: string = "./data") {
    this.dataFile = path.join(dataDir, "urls.json");
    this.ensureDataDir(dataDir);
  }

  private async ensureDataDir(dataDir: string): Promise<void> {
    try {
      await fs.mkdir(dataDir, { recursive: true });
    } catch (error) {
      console.error("Error creating data directory:", error);
    }
  }

  /**
   * Generate a random 5-character code with letters and numbers
   */
  generateShortCode(): string {
    const chars =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let result = "";

    for (let i = 0; i < 5; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }

    return result;
  }

  /**
   * Generate a unique short code (ensure no collisions)
   */
  async generateUniqueShortCode(): Promise<string> {
    let shortCode: string;
    let attempts = 0;
    const maxAttempts = 100;

    do {
      shortCode = this.generateShortCode();
      attempts++;

      if (attempts > maxAttempts) {
        throw new Error(
          "Unable to generate unique short code after maximum attempts"
        );
      }
    } while ((await this.getOriginalUrl(shortCode)) !== null);

    return shortCode;
  }

  /**
   * Load URL mappings from file
   */
  async loadMappings(): Promise<void> {
    try {
      const data = await fs.readFile(this.dataFile, "utf-8");
      const mappings: UrlMapping[] = JSON.parse(data);

      this.urlMappings.clear();
      mappings.forEach((mapping) => {
        // Restore Date objects
        mapping.createdAt = new Date(mapping.createdAt);
        this.urlMappings.set(mapping.shortCode, mapping);
      });

      console.log(`Loaded ${mappings.length} URL mappings from storage`);
    } catch (error) {
      if ((error as any).code === "ENOENT") {
        console.log("No existing URL mappings file found, starting fresh");
      } else {
        console.error("Error loading URL mappings:", error);
      }
    }
  }

  /**
   * Save URL mappings to file
   */
  async saveMappings(): Promise<void> {
    try {
      const mappings = Array.from(this.urlMappings.values());
      await fs.writeFile(this.dataFile, JSON.stringify(mappings, null, 2));
      console.log(`Saved ${mappings.length} URL mappings to storage`);
    } catch (error) {
      console.error("Error saving URL mappings:", error);
      throw error;
    }
  }

  /**
   * Create a shortened URL
   */
  async shortenUrl(originalUrl: string, baseUrl: string): Promise<string> {
    // Validate URL format
    if (!this.isValidUrl(originalUrl)) {
      throw new Error("Invalid URL format");
    }

    const shortCode = await this.generateUniqueShortCode();
    const mapping: UrlMapping = {
      shortCode,
      originalUrl,
      createdAt: new Date(),
    };

    this.urlMappings.set(shortCode, mapping);
    await this.saveMappings();

    return `${baseUrl}/${shortCode}`;
  }

  /**
   * Get original URL by short code
   */
  async getOriginalUrl(shortCode: string): Promise<string | null> {
    const mapping = this.urlMappings.get(shortCode);
    return mapping ? mapping.originalUrl : null;
  }

  /**
   * Basic URL validation
   */
  private isValidUrl(url: string): boolean {
    try {
      // Allow URLs with or without protocol
      const testUrl = url.startsWith("http") ? url : `http://${url}`;
      new URL(testUrl);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get all mappings (for debugging/admin purposes)
   */
  getAllMappings(): UrlMapping[] {
    return Array.from(this.urlMappings.values());
  }
}
