#!/usr/bin/env node

const fetch = require("node-fetch");

class SSETestClient {
  constructor() {
    this.eventSource = null;
    this.clientId = null;
    this.pendingRequests = new Map();
  }

  async connect() {
    return new Promise((resolve, reject) => {
      console.log("🔌 Connecting to SSE endpoint...");

      // Note: In Node.js, we need to use a different approach since EventSource
      // is not natively available. For demonstration, we'll use a polling approach
      // or you could use the 'eventsource' npm package for proper SSE support

      this.startSSEConnection()
        .then(() => {
          console.log("✅ Connected to SSE endpoint");
          resolve();
        })
        .catch(reject);
    });
  }

  async startSSEConnection() {
    try {
      console.log("📡 Starting SSE connection...");

      // In a real browser implementation, you would use:
      // this.eventSource = new EventSource('/events');

      // For Node.js, we'll simulate the connection
      const response = await fetch("http://localhost:3000/events", {
        headers: {
          Accept: "text/event-stream",
          "Cache-Control": "no-cache",
        },
      });

      if (!response.ok) {
        throw new Error(`SSE connection failed: ${response.status}`);
      }

      console.log("🎯 SSE connection established");

      // Parse the response stream
      this.parseSSEStream(response);
    } catch (error) {
      console.error("❌ SSE connection error:", error);
      throw error;
    }
  }

  parseSSEStream(response) {
    let buffer = "";

    response.body.on("data", (chunk) => {
      buffer += chunk.toString();

      // Process complete events
      const events = buffer.split("\n\n");
      buffer = events.pop(); // Keep incomplete event in buffer

      events.forEach((eventData) => {
        if (eventData.trim()) {
          this.handleSSEEvent(eventData);
        }
      });
    });

    response.body.on("end", () => {
      console.log("📡 SSE connection ended");
    });

    response.body.on("error", (error) => {
      console.error("❌ SSE stream error:", error);
    });
  }

  handleSSEEvent(eventData) {
    const lines = eventData.split("\n");
    let eventType = "message";
    let data = "";

    lines.forEach((line) => {
      if (line.startsWith("event: ")) {
        eventType = line.substring(7);
      } else if (line.startsWith("data: ")) {
        data = line.substring(6);
      }
    });

    if (!data) return;

    try {
      const parsedData = JSON.parse(data);
      console.log(
        `📨 Received SSE event [${eventType}]:`,
        JSON.stringify(parsedData, null, 2)
      );

      switch (eventType) {
        case "connection":
          this.clientId = parsedData.clientId;
          console.log(`🆔 Assigned client ID: ${this.clientId}`);
          break;

        case "shortenedUrl":
          console.log(
            `✅ Received shortened URL: ${parsedData.data.shortenedURL}`
          );
          this.testShortenedUrl(parsedData.data.shortenedURL);
          break;

        case "heartbeat":
          console.log(`💓 Heartbeat received at ${parsedData.timestamp}`);
          break;

        default:
          console.log(`ℹ️ Unknown event type: ${eventType}`);
      }
    } catch (error) {
      console.error("❌ Error parsing SSE data:", error);
    }
  }

  async shortenUrl(url) {
    if (!this.clientId) {
      throw new Error("Not connected to SSE server");
    }

    console.log(`🔗 Shortening URL: ${url}`);

    try {
      const response = await fetch("http://localhost:3000/url", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          url: url,
          clientId: this.clientId,
        }),
      });

      const result = await response.json();
      console.log("📋 HTTP Response:", result);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${result.error}`);
      }

      return result;
    } catch (error) {
      console.error("❌ Error shortening URL:", error);
      throw error;
    }
  }

  async testShortenedUrl(shortenedUrl) {
    try {
      console.log(`🧪 Testing shortened URL: ${shortenedUrl}`);

      const response = await fetch(shortenedUrl);
      const result = await response.json();

      if (response.ok) {
        console.log(`✅ Original URL retrieved: ${result.url}`);
      } else {
        console.error(`❌ Error retrieving URL: ${result.error}`);
      }
    } catch (error) {
      console.error("❌ Error testing shortened URL:", error);
    }
  }

  async checkHealth() {
    try {
      const response = await fetch("http://localhost:3000/health");
      const health = await response.json();
      console.log("🏥 Server health:", health);
      return health;
    } catch (error) {
      console.error("❌ Health check failed:", error);
    }
  }

  close() {
    if (this.eventSource) {
      this.eventSource.close();
    }
    console.log("🔌 SSE client disconnected");
  }
}

// Browser-compatible SSE client (for reference)
class BrowserSSEClient {
  constructor() {
    this.eventSource = null;
    this.clientId = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.eventSource = new EventSource("/events");

      this.eventSource.addEventListener("connection", (event) => {
        const data = JSON.parse(event.data);
        this.clientId = data.clientId;
        console.log("Connected with ID:", data.clientId);
        resolve();
      });

      this.eventSource.addEventListener("shortenedUrl", (event) => {
        const data = JSON.parse(event.data);
        console.log("Shortened URL:", data.data.shortenedURL);
        this.testShortenedUrl(data.data.shortenedURL);
      });

      this.eventSource.addEventListener("heartbeat", (event) => {
        const data = JSON.parse(event.data);
        console.log("Heartbeat:", data.timestamp);
      });

      this.eventSource.onerror = (error) => {
        console.error("SSE error:", error);
        reject(error);
      };
    });
  }

  async shortenUrl(url) {
    const response = await fetch("/url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, clientId: this.clientId }),
    });
    return response.json();
  }

  close() {
    if (this.eventSource) {
      this.eventSource.close();
    }
  }
}

// Test function for Node.js
async function runTest() {
  const client = new SSETestClient();

  try {
    console.log("🚀 Starting SSE URL shortener test...\n");

    // Check server health first
    await client.checkHealth();
    console.log("");

    // Connect to SSE
    await client.connect();

    // Wait for connection to establish
    await new Promise((resolve) => setTimeout(resolve, 2000));

    // Test URL shortening
    const testUrls = [
      "classcalc.com",
      "https://google.com",
      "github.com/nodejs/node",
    ];

    for (const url of testUrls) {
      try {
        await client.shortenUrl(url);

        // Wait between requests to see SSE delivery
        await new Promise((resolve) => setTimeout(resolve, 3000));
      } catch (error) {
        console.error(`Failed to shorten ${url}:`, error.message);
      }
    }

    // Keep connection open to receive any remaining SSE events
    console.log("\n⏳ Waiting for SSE deliveries...\n");
    await new Promise((resolve) => setTimeout(resolve, 5000));
  } catch (error) {
    console.error("❌ Test failed:", error);
  } finally {
    client.close();
    console.log("\n🏁 Test completed");
    process.exit(0);
  }
}

// Run the test if this file is executed directly
if (require.main === module) {
  // Check if node-fetch is available
  try {
    require.resolve("node-fetch");
  } catch (error) {
    console.error(
      "❌ node-fetch is required for this test. Install it with: npm install node-fetch"
    );
    process.exit(1);
  }

  runTest().catch(console.error);
}

module.exports = { SSETestClient, BrowserSSEClient };
