import React, { createContext, useContext, useEffect, useState } from "react";

// ================== CONTEXT ==================
type PayloadMap = Record<string, any>;

const MessageContext = createContext<any>(null);

const MessageProvider = ({ children }: { children: React.ReactNode }) => {
  const [map, setMap] = useState<PayloadMap>({});

  const setLastMessage = (msg: { topic: string; payload: any }) => {
    console.log("setLastMessage with msg: ",msg);
    
    setMap((prev) => ({
      ...prev,
      [msg.topic]: msg.payload, // giữ bản cuối cùng
    }));
  };

  return (
    <MessageContext.Provider value={{ map, setLastMessage }}>
      {children}
    </MessageContext.Provider>
  );
};

const useMessage = () => useContext(MessageContext);

// ================== HOOK GIỐNG THỰC TẾ ==================
const useTopicPayload = (topic: string) => {
  const { map } = useMessage();
  return map[topic];
};

// ================== LISTENER (nhận trigger từ context) ==================
const Listener = () => {
  const payload = useTopicPayload("topic/a");

  
  useEffect(() => {
    console.log("trigger pyload : ",payload);
    
  },[payload])

  return (
    <div style={{ marginTop: 20 }}>
      <h3>Listener sees payload:</h3>
      <pre>{JSON.stringify(payload, null, 2)}</pre>
    </div>
  );
};

// ================== TESTER (bắn 10 event đồng thời) ==================
const Tester = () => {
  const { setLastMessage } = useMessage();

  const fireEvents = async () => {
    console.log("==== CLICK: FIRE 20 EVENTS (PARALLEL) ====");

    const topic = "topic/a";

    const tasks = Array.from({ length: 20 }).map((_, i) =>
      Promise.resolve().then(() => {
        const payload = {
          index: i,
          time: performance.now(),
        };

        // console.log("EVENT:", topic, payload);

        setLastMessage({
          topic,
          payload,
        });
      })
    );

    await Promise.all(tasks);
  };

  return (
    <div>
      <button onClick={fireEvents}>Bắn 20 event (cùng lúc)</button>
    </div>
  );
};

// ================== APP ==================
const App = () => {
  return (
    <MessageProvider>
      <Tester />
      <Listener />
    </MessageProvider>
  );
};

export default App;
