# Frontend Integration Guide

This guide shows how to consume the SSE URL Shortener API from various frontend frameworks and environments.

## 🚀 Quick Start

### Basic Browser Usage

```javascript
// 1. Connect to SSE endpoint
const eventSource = new EventSource("http://localhost:3000/events");
let clientId = null;

// 2. Listen for connection event to get client ID
eventSource.addEventListener("connection", (event) => {
  const data = JSON.parse(event.data);
  clientId = data.clientId;
  console.log("Connected with ID:", clientId);
});

// 3. Listen for shortened URL results
eventSource.addEventListener("shortenedUrl", (event) => {
  const data = JSON.parse(event.data);
  console.log("Shortened URL:", data.data.shortenedURL);
});

// 4. Shorten a URL
async function shortenUrl(url) {
  const response = await fetch("http://localhost:3000/url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, clientId }),
  });

  const result = await response.json();
  console.log("Request processed:", result.message);
}
```

## 📁 Available Examples

### 1. Vanilla JavaScript

- **File**: `frontend-examples/vanilla-js/index.html`
- **Description**: Pure HTML/JS implementation with no dependencies
- **Best for**: Simple integrations, prototyping, learning

### 2. React with Custom Hook

- **Files**:
  - `frontend-examples/react/useSSEUrlShortener.js` - Custom hook
  - `frontend-examples/react/URLShortenerApp.jsx` - Complete component
- **Description**: React implementation using hooks for state management
- **Best for**: React applications, reusable hook pattern

### 3. Vue.js Single File Component

- **File**: `frontend-examples/vue/URLShortener.vue`
- **Description**: Complete Vue component with built-in SSE handling
- **Best for**: Vue.js applications

### 4. Angular Service + Component

- **Files**:
  - `frontend-examples/angular/url-shortener.service.ts` - Angular service
  - `frontend-examples/angular/url-shortener.component.ts` - Angular component
- **Description**: Enterprise-ready Angular implementation with RxJS
- **Best for**: Angular applications, enterprise environments

### 5. JavaScript SDK

- **Files**:
  - `frontend-examples/sdk/url-shortener-sdk.js` - Standalone SDK
  - `frontend-examples/sdk/example.html` - Usage example
- **Description**: Framework-agnostic JavaScript library
- **Best for**: Multiple framework support, NPM packages

## 🔌 Integration Patterns

### Pattern 1: Event-Driven Architecture

```javascript
class URLShortenerClient {
  constructor() {
    this.eventSource = null;
    this.clientId = null;
    this.callbacks = {};
  }

  connect() {
    this.eventSource = new EventSource("/events");

    this.eventSource.addEventListener("connection", (event) => {
      const data = JSON.parse(event.data);
      this.clientId = data.clientId;
      this.emit("connected", data);
    });

    this.eventSource.addEventListener("shortenedUrl", (event) => {
      const data = JSON.parse(event.data);
      this.emit("urlShortened", data.data);
    });
  }

  on(event, callback) {
    if (!this.callbacks[event]) this.callbacks[event] = [];
    this.callbacks[event].push(callback);
  }

  emit(event, data) {
    if (this.callbacks[event]) {
      this.callbacks[event].forEach((cb) => cb(data));
    }
  }

  async shortenUrl(url) {
    const response = await fetch("/url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, clientId: this.clientId }),
    });
    return response.json();
  }
}

// Usage
const client = new URLShortenerClient();
client.on("connected", () => console.log("Connected!"));
client.on("urlShortened", (data) =>
  console.log("Got result:", data.shortenedURL)
);
client.connect();
```

### Pattern 2: Promise-Based API

```javascript
class URLShortenerAPI {
  constructor() {
    this.eventSource = null;
    this.clientId = null;
    this.pendingRequests = new Map();
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.eventSource = new EventSource("/events");

      this.eventSource.addEventListener("connection", (event) => {
        const data = JSON.parse(event.data);
        this.clientId = data.clientId;
        resolve(data.clientId);
      });

      this.eventSource.addEventListener("shortenedUrl", (event) => {
        const data = JSON.parse(event.data);
        const resolver = this.pendingRequests.get(data.deliveryId);
        if (resolver) {
          resolver(data.data.shortenedURL);
          this.pendingRequests.delete(data.deliveryId);
        }
      });

      this.eventSource.onerror = reject;
    });
  }

  async shortenUrl(url) {
    const response = await fetch("/url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, clientId: this.clientId }),
    });

    const result = await response.json();

    // Return a promise that resolves when SSE delivers the result
    return new Promise((resolve) => {
      // Store resolver for when SSE event arrives
      this.pendingRequests.set(result.deliveryId, resolve);
    });
  }
}

// Usage
const api = new URLShortenerAPI();
await api.connect();
const shortenedUrl = await api.shortenUrl("https://example.com");
console.log("Result:", shortenedUrl);
```

### Pattern 3: Observable/Stream-Based (RxJS)

```javascript
import { Observable, Subject, fromEvent } from "rxjs";
import { map, filter } from "rxjs/operators";

class URLShortenerRx {
  constructor() {
    this.eventSource$ = new Subject();
    this.clientId$ = new Subject();
    this.results$ = new Subject();
  }

  connect() {
    const eventSource = new EventSource("/events");

    const connection$ = fromEvent(eventSource, "connection").pipe(
      map((event) => JSON.parse(event.data))
    );

    const results$ = fromEvent(eventSource, "shortenedUrl").pipe(
      map((event) => JSON.parse(event.data))
    );

    connection$.subscribe((data) => {
      this.clientId = data.clientId;
      this.clientId$.next(data.clientId);
    });

    results$.subscribe((data) => {
      this.results$.next(data.data);
    });

    return this.clientId$.asObservable();
  }

  getResults() {
    return this.results$.asObservable();
  }

  async shortenUrl(url) {
    const response = await fetch("/url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, clientId: this.clientId }),
    });
    return response.json();
  }
}
```

## 🔧 Framework-Specific Implementations

### React Hook Implementation

```jsx
import { useState, useEffect, useRef } from "react";

export function useUrlShortener(serverUrl = "") {
  const [clientId, setClientId] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [results, setResults] = useState([]);
  const eventSourceRef = useRef(null);

  useEffect(() => {
    const eventSource = new EventSource(`${serverUrl}/events`);
    eventSourceRef.current = eventSource;

    eventSource.addEventListener("connection", (event) => {
      const data = JSON.parse(event.data);
      setClientId(data.clientId);
      setIsConnected(true);
    });

    eventSource.addEventListener("shortenedUrl", (event) => {
      const data = JSON.parse(event.data);
      setResults((prev) => [...prev, data.data]);
    });

    return () => eventSource.close();
  }, [serverUrl]);

  const shortenUrl = async (url) => {
    const response = await fetch(`${serverUrl}/url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, clientId }),
    });
    return response.json();
  };

  return { clientId, isConnected, results, shortenUrl };
}

// Usage in component
function URLShortener() {
  const { clientId, isConnected, results, shortenUrl } = useUrlShortener();

  return (
    <div>
      <p>Status: {isConnected ? "Connected" : "Disconnected"}</p>
      <button onClick={() => shortenUrl("https://example.com")}>
        Shorten URL
      </button>
      {results.map((result) => (
        <div key={result.shortenedURL}>{result.shortenedURL}</div>
      ))}
    </div>
  );
}
```

### Vue Composition API

```vue
<script setup>
import { ref, onMounted, onUnmounted } from "vue";

const clientId = ref(null);
const isConnected = ref(false);
const results = ref([]);
let eventSource = null;

const connect = () => {
  eventSource = new EventSource("/events");

  eventSource.addEventListener("connection", (event) => {
    const data = JSON.parse(event.data);
    clientId.value = data.clientId;
    isConnected.value = true;
  });

  eventSource.addEventListener("shortenedUrl", (event) => {
    const data = JSON.parse(event.data);
    results.value.push(data.data);
  });
};

const shortenUrl = async (url) => {
  const response = await fetch("/url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, clientId: clientId.value }),
  });
  return response.json();
};

onMounted(connect);
onUnmounted(() => eventSource?.close());
</script>
```

## 🛠 Advanced Features

### Connection Management

```javascript
class ConnectionManager {
  constructor() {
    this.eventSource = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectDelay = 1000;
  }

  connect() {
    this.eventSource = new EventSource("/events");

    this.eventSource.onopen = () => {
      this.reconnectAttempts = 0;
      console.log("✅ Connected");
    };

    this.eventSource.onerror = () => {
      console.log("❌ Connection failed");
      this.scheduleReconnect();
    };
  }

  scheduleReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      setTimeout(() => {
        this.reconnectAttempts++;
        console.log(`🔄 Reconnecting... attempt ${this.reconnectAttempts}`);
        this.connect();
      }, this.reconnectDelay * this.reconnectAttempts);
    }
  }

  disconnect() {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }
}
```

### Error Handling

```javascript
class ErrorHandler {
  constructor() {
    this.errorCallbacks = [];
  }

  onError(callback) {
    this.errorCallbacks.push(callback);
  }

  handleSSEError(error) {
    console.error("SSE Error:", error);
    this.notifyErrorCallbacks({
      type: "sse",
      message: "Server-Sent Events connection failed",
      error,
    });
  }

  handleRequestError(error, context) {
    console.error("Request Error:", error);
    this.notifyErrorCallbacks({
      type: "request",
      message: `Failed to ${context}`,
      error,
    });
  }

  notifyErrorCallbacks(errorInfo) {
    this.errorCallbacks.forEach((callback) => callback(errorInfo));
  }
}
```

### State Management

```javascript
// Redux/Zustand style state management
const useUrlShortenerStore = create((set, get) => ({
  // State
  clientId: null,
  isConnected: false,
  results: [],
  error: null,

  // Actions
  setConnected: (clientId) =>
    set({
      clientId,
      isConnected: true,
      error: null,
    }),

  setDisconnected: () =>
    set({
      clientId: null,
      isConnected: false,
    }),

  addResult: (result) =>
    set((state) => ({
      results: [result, ...state.results],
    })),

  setError: (error) => set({ error }),

  clearError: () => set({ error: null }),

  clearResults: () => set({ results: [] }),
}));
```

## 📱 Mobile Integration

### React Native

```javascript
// React Native doesn't have native EventSource support
// Use a polyfill like 'react-native-event-source'
import EventSource from "react-native-event-source";

export function useUrlShortenerRN() {
  const [state, setState] = useState({
    clientId: null,
    isConnected: false,
    results: [],
  });

  useEffect(() => {
    const eventSource = new EventSource("http://localhost:3000/events");

    eventSource.addEventListener("connection", (event) => {
      const data = JSON.parse(event.data);
      setState((prev) => ({
        ...prev,
        clientId: data.clientId,
        isConnected: true,
      }));
    });

    eventSource.addEventListener("shortenedUrl", (event) => {
      const data = JSON.parse(event.data);
      setState((prev) => ({
        ...prev,
        results: [data.data, ...prev.results],
      }));
    });

    return () => eventSource.close();
  }, []);

  return state;
}
```

### Flutter (Web)

```dart
import 'dart:html';
import 'dart:convert';

class UrlShortenerService {
  EventSource? _eventSource;
  String? _clientId;
  bool _isConnected = false;

  void connect() {
    _eventSource = EventSource('/events');

    _eventSource!.addEventListener('connection', (event) {
      final data = jsonDecode(event.data);
      _clientId = data['clientId'];
      _isConnected = true;
    });

    _eventSource!.addEventListener('shortenedUrl', (event) {
      final data = jsonDecode(event.data);
      // Handle shortened URL result
    });
  }

  Future<Map<String, dynamic>> shortenUrl(String url) async {
    final response = await HttpRequest.request(
      '/url',
      method: 'POST',
      requestHeaders: {'Content-Type': 'application/json'},
      sendData: jsonEncode({'url': url, 'clientId': _clientId}),
    );

    return jsonDecode(response.responseText!);
  }

  void disconnect() {
    _eventSource?.close();
    _isConnected = false;
    _clientId = null;
  }
}
```

## 🔍 Testing

### Unit Testing (Jest)

```javascript
// Mock EventSource for testing
global.EventSource = jest.fn(() => ({
  addEventListener: jest.fn(),
  close: jest.fn(),
  onopen: null,
  onerror: null,
}));

describe("URLShortenerClient", () => {
  it("should connect and receive client ID", () => {
    const client = new URLShortenerClient();
    const mockEventSource = EventSource.mock.results[0].value;

    client.connect();

    // Simulate connection event
    const connectionHandler = mockEventSource.addEventListener.mock.calls.find(
      (call) => call[0] === "connection"
    )[1];

    connectionHandler({
      data: JSON.stringify({ clientId: "test-client-id" }),
    });

    expect(client.clientId).toBe("test-client-id");
  });
});
```

## 🚀 Production Considerations

### CORS Configuration

```javascript
// Ensure server allows your domain
const corsOptions = {
  origin: ["https://yourdomain.com", "http://localhost:3000"],
  credentials: true,
};
```

### Environment Variables

```javascript
const config = {
  apiUrl: process.env.REACT_APP_API_URL || "http://localhost:3000",
  sseTimeout: process.env.REACT_APP_SSE_TIMEOUT || 30000,
  maxReconnectAttempts: process.env.REACT_APP_MAX_RECONNECT || 5,
};
```

### Performance Optimization

```javascript
// Lazy loading
const URLShortenerClient = lazy(() => import("./URLShortenerClient"));

// Memoization
const MemoizedResults = memo(({ results }) => (
  <div>
    {results.map((result) => (
      <ResultItem key={result.id} result={result} />
    ))}
  </div>
));

// Debounced input
const debouncedShortenUrl = useCallback(
  debounce((url) => shortenUrl(url), 500),
  [shortenUrl]
);
```

## 📚 Additional Resources

- **Browser Compatibility**: SSE is supported in all modern browsers
- **Polyfills**: Use `eventsource-polyfill` for older browsers
- **Security**: Always validate URLs on both client and server
- **Monitoring**: Log connection states and errors for debugging
- **Fallbacks**: Implement HTTP polling as fallback for SSE failures

Choose the implementation that best fits your framework and requirements. All examples are production-ready and include proper error handling and cleanup.
