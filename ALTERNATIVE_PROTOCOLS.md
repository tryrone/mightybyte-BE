# Alternative Protocols for URL Shortener Delivery

This document outlines various protocols that can be used instead of WebSocket for delivering shortened URL results to clients.

## Current Implementation: WebSocket

- **Pros**: Bidirectional, real-time, acknowledgment system
- **Cons**: Requires persistent connection, more complex for simple use cases

## Alternative Protocols

### 1. Server-Sent Events (SSE) ⭐ Recommended Alternative

**Best for**: Real-time updates without bidirectional communication

```javascript
// Client Implementation
const eventSource = new EventSource("/api/events");

eventSource.addEventListener("connection", (event) => {
  const data = JSON.parse(event.data);
  console.log("Connected with ID:", data.clientId);
});

eventSource.addEventListener("shortenedUrl", (event) => {
  const data = JSON.parse(event.data);
  console.log("Shortened URL:", data.data.shortenedURL);
});

// Server endpoints to add:
app.get("/api/events", (req, res) => {
  const clientId = sseService.createConnection(res);
  // Client ID sent via initial SSE event
});

app.post("/url", async (req, res) => {
  const { url, clientId } = req.body;
  const shortenedUrl = await urlService.shortenUrl(url, getBaseUrl(req));

  // Deliver via SSE instead of WebSocket
  await sseService.deliverShortenedUrl(clientId, shortenedUrl);

  res.status(202).json({ message: "Processing..." });
});
```

### 2. HTTP Long Polling

**Best for**: Simple implementation, works with any HTTP client

```javascript
// Server Implementation
const pendingRequests = new Map();

app.post("/url", async (req, res) => {
  const { url } = req.body;
  const requestId = uuidv4();

  // Store request for polling
  pendingRequests.set(requestId, { status: "processing" });

  // Process in background
  processUrlAsync(url, requestId);

  res.json({ requestId, pollUrl: `/poll/${requestId}` });
});

app.get("/poll/:requestId", (req, res) => {
  const result = pendingRequests.get(req.params.requestId);

  if (!result) {
    return res.status(404).json({ error: "Request not found" });
  }

  if (result.status === "processing") {
    // Keep connection open, check periodically
    const pollInterval = setInterval(() => {
      const updated = pendingRequests.get(req.params.requestId);
      if (updated.status === "completed") {
        clearInterval(pollInterval);
        res.json({ shortenedURL: updated.result });
        pendingRequests.delete(req.params.requestId);
      }
    }, 1000);

    // Timeout after 30 seconds
    setTimeout(() => {
      clearInterval(pollInterval);
      if (!res.headersSent) {
        res.status(408).json({ error: "Timeout" });
      }
    }, 30000);
  } else {
    res.json({ shortenedURL: result.result });
    pendingRequests.delete(req.params.requestId);
  }
});

// Client Implementation
async function shortenUrlWithPolling(url) {
  // Initial request
  const response = await fetch("/url", {
    method: "POST",
    body: JSON.stringify({ url }),
    headers: { "Content-Type": "application/json" },
  });

  const { requestId, pollUrl } = await response.json();

  // Poll for result
  const result = await fetch(pollUrl);
  return result.json();
}
```

### 3. Webhook/Callback URL

**Best for**: Server-to-server communication, reliable delivery

```javascript
// Server Implementation
app.post("/url", async (req, res) => {
  const { url, webhookUrl } = req.body;

  if (!isValidWebhookUrl(webhookUrl)) {
    return res.status(400).json({ error: "Invalid webhook URL" });
  }

  const requestId = uuidv4();

  // Process asynchronously
  processUrlWithWebhook(url, webhookUrl, requestId);

  res.status(202).json({
    message: "Processing, will callback to webhook",
    requestId,
  });
});

async function processUrlWithWebhook(url, webhookUrl, requestId) {
  try {
    const shortenedUrl = await urlService.shortenUrl(url, baseUrl);

    // Call webhook with result
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requestId,
        shortenedURL: shortenedUrl,
        originalUrl: url,
        timestamp: new Date().toISOString(),
      }),
    });

    console.log(`Webhook delivered for request ${requestId}`);
  } catch (error) {
    // Retry mechanism could be added here
    console.error(`Webhook delivery failed for ${requestId}:`, error);
  }
}

// Client needs to provide webhook endpoint
app.post("/my-webhook", (req, res) => {
  const { requestId, shortenedURL } = req.body;
  console.log(`Received shortened URL: ${shortenedURL}`);
  res.status(200).json({ received: true });
});
```

### 4. Message Queue (Redis Pub/Sub)

**Best for**: High scalability, multiple subscribers

```javascript
// Server Implementation
const redis = require("redis");
const publisher = redis.createClient();

app.post("/url", async (req, res) => {
  const { url, clientId } = req.body;
  const shortenedUrl = await urlService.shortenUrl(url, getBaseUrl(req));

  // Publish to Redis channel
  await publisher.publish(
    `client:${clientId}:results`,
    JSON.stringify({
      shortenedURL: shortenedUrl,
      timestamp: new Date().toISOString(),
    })
  );

  res.status(202).json({ message: "Result published to queue" });
});

// Client Implementation (Node.js)
const subscriber = redis.createClient();

async function subscribeToResults(clientId) {
  await subscriber.subscribe(`client:${clientId}:results`);

  subscriber.on("message", (channel, message) => {
    const data = JSON.parse(message);
    console.log("Received shortened URL:", data.shortenedURL);
  });
}
```

### 5. Email Notifications

**Best for**: Non-real-time scenarios, reliable delivery

```javascript
const nodemailer = require("nodemailer");

app.post("/url", async (req, res) => {
  const { url, email } = req.body;

  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "Valid email required" });
  }

  const shortenedUrl = await urlService.shortenUrl(url, getBaseUrl(req));

  // Send email
  await sendEmail({
    to: email,
    subject: "Your Shortened URL is Ready",
    html: `
      <h2>URL Shortened Successfully</h2>
      <p>Original URL: ${url}</p>
      <p>Shortened URL: <a href="${shortenedUrl}">${shortenedUrl}</a></p>
    `,
  });

  res.json({ message: "Shortened URL sent to email" });
});
```

## Comparison Matrix

| Protocol      | Real-time | Bidirectional | Browser Support | Complexity | Scalability |
| ------------- | --------- | ------------- | --------------- | ---------- | ----------- |
| WebSocket     | ✅        | ✅            | ✅              | Medium     | High        |
| SSE           | ✅        | ❌            | ✅              | Low        | Medium      |
| Long Polling  | ⚠️        | ✅            | ✅              | Low        | Low         |
| HTTP/2 Push   | ✅        | ❌            | ⚠️              | High       | High        |
| Webhooks      | ❌        | ❌            | ❌              | Medium     | High        |
| Message Queue | ✅        | ✅            | ❌              | High       | Very High   |
| Email/SMS     | ❌        | ❌            | ✅              | Low        | Medium      |

## Recommendations

### For Web Applications

1. **WebSocket** (current) - Best overall for real-time bidirectional communication
2. **SSE** - Great alternative for one-way real-time updates
3. **Long Polling** - Simple fallback for older browsers

### For Mobile Applications

1. **WebSocket** - Efficient for real-time apps
2. **Push Notifications** - For background delivery
3. **HTTP Polling** - Reliable fallback

### For Server-to-Server

1. **Webhooks** - Most reliable and standard
2. **Message Queues** - Best for high throughput
3. **HTTP/2 Push** - For high-performance scenarios

### For Simple Use Cases

1. **SSE** - Minimal overhead, easy implementation
2. **Email/SMS** - For non-urgent notifications
3. **HTTP Polling** - Universal compatibility

## Implementation Guide

To add SSE support to the current implementation:

1. Add the SSEService (already provided above)
2. Add SSE endpoints to server.ts
3. Update the POST /url endpoint to support both WebSocket and SSE
4. Create a simple HTML client for testing SSE

Would you like me to implement any of these alternatives in the current codebase?
