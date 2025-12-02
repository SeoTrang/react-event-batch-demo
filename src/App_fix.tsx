import React, { createContext, useContext, useEffect, useRef, useState } from "react";

// ================== CONTEXT ==================
type PayloadMap = Record<string, any>;
type WebSocketContextType = {
  payloadMap: PayloadMap;
  pushPayload: (msg: { topic: string; payload: any }) => void;
};

const WebSocketPayloadContext = createContext<WebSocketContextType>({
  payloadMap: {},
  pushPayload: () => {},
});

export const WebSocketPayloadProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [payloadMap, setPayloadMap] = useState<PayloadMap>({});
  const queueRef = useRef<{ topic: string; payload: any }[]>([]);
  const processingRef = useRef(false);

  const processQueue = async () => {
    if (processingRef.current || queueRef.current.length === 0) return;
    
    processingRef.current = true;

    while (queueRef.current.length > 0) {
      const msg = queueRef.current.shift()!;
      
      // Update state cho TỪNG message
      setPayloadMap(prev => ({
        ...prev,
        [msg.topic]: { ...msg.payload, _ts: Date.now() }
      }));

      // Đợi 1 tick để đảm bảo React render xong trước khi xử lý message tiếp theo
      await new Promise(resolve => setTimeout(resolve, 0));
    }

    processingRef.current = false;
  };

  const pushPayload = (msg: { topic: string; payload: any }) => {
    queueRef.current.push(msg);
    processQueue();
  };

  return (
    <WebSocketPayloadContext.Provider value={{ payloadMap, pushPayload }}>
      {children}
    </WebSocketPayloadContext.Provider>
  );
};

export const useWebSocketPayload = (topic: string | null | undefined) => {
  const { payloadMap } = useContext(WebSocketPayloadContext);
  if (!topic) return undefined;
  return payloadMap[topic];
};

// ================== LISTENER ==================
const Listener = () => {
  const payload = useWebSocketPayload("topic/a");
  // const countRef = useRef(0);
  const [triggerCount, setTriggerCount] = useState(0);

  useEffect(() => {
    if (!payload) return;
    // countRef.current++;
    // setTriggerCount(countRef.current);
    console.log(`trigger payload:`, payload);
    // console.log(`[${countRef.current}] trigger payload:`, payload);
  }, [payload]);

  return (
    <div style={{ marginTop: 20, padding: 10, border: '1px solid #ccc' }}>
      <h3>Listener (triggered {triggerCount} times)</h3>
      <pre style={{ background: '#f5f5f5', padding: 10, fontSize: 12 }}>
        {JSON.stringify(payload, null, 2)}
      </pre>
    </div>
  );
};

// ================== TESTER ==================
const Tester = () => {
  const { pushPayload } = useContext(WebSocketPayloadContext);

  const fireEvents = () => {
    console.log("==== CLICK: FIRE 20 EVENTS (PARALLEL) ====");

    const topic = "topic/a";

    // Bắn 20 payload cùng lúc
    Array.from({ length: 20 }).forEach((_, i) => {
      const payload = {
        index: i,
        time: performance.now(),
      };
      pushPayload({ topic, payload });
    });
  };

  return (
    <div style={{ padding: 10 }}>
      <button onClick={fireEvents} style={{ padding: '10px 20px', fontSize: 16 }}>
        🚀 Bắn 20 events (cùng lúc)
      </button>
      <p style={{ color: '#666', fontSize: 14, marginTop: 10 }}>
        Mở Console để xem tất cả 20 triggers
      </p>
    </div>
  );
};

// ================== APP ==================
const App = () => {
  return (
    <WebSocketPayloadProvider>
      <div style={{ padding: 20, fontFamily: 'sans-serif' }}>
        <h2>WebSocket Payload - Queue Processing</h2>
        <Tester />
        <Listener />
      </div>
    </WebSocketPayloadProvider>
  );
};

export default App;