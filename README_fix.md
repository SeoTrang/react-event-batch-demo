
## Xử lý WebSocket Payload nhiều event đồng thời trong React với Queue

### **Mục đích**

Khi nhận nhiều payload cùng lúc từ WebSocket (hoặc MQTT) trên cùng một `topic`, nếu trực tiếp set state React theo kiểu:

```ts
setPayloadMap(prev => ({ ...prev, [topic]: payload }))
```

thì **chỉ payload cuối cùng được giữ**, các payload trước đó sẽ bị **mất**.
Điều này xảy ra do React **batch state updates** và vì `map[topic]` ghi đè nhau khi nhiều payload gần như đồng thời.

Đoạn code này tạo một **queue nội bộ** và xử lý **từng payload một**, đảm bảo **mỗi payload đều được trigger** trong hook nhận payload (`useWebSocketPayload`).

---

## **Cách hoạt động**

### 1. **Queue cho payload**

```ts
const queueRef = useRef<{ topic: string; payload: any }[]>([]);
```

* Tất cả payload mới đều được push vào queue.
* Queue tách riêng với state để tránh ghi đè trực tiếp vào React state.

### 2. **Xử lý queue tuần tự**

```ts
const processQueue = async () => {
  if (processingRef.current || queueRef.current.length === 0) return;
    
  processingRef.current = true;

  while (queueRef.current.length > 0) {
    const msg = queueRef.current.shift()!;
    setPayloadMap(prev => ({
      ...prev,
      [msg.topic]: { ...msg.payload, _ts: Date.now() }
    }));
    await new Promise(resolve => setTimeout(resolve, 0));
  }

  processingRef.current = false;
};
```

* `processingRef` đảm bảo **chỉ 1 lần process queue chạy đồng thời**.
* `while(queueRef.current.length)` xử lý từng payload.
* `await new Promise(resolve => setTimeout(resolve, 0))` cho phép React render trước khi xử lý payload tiếp theo, tránh **mất cập nhật state**.
* Mỗi payload update state riêng biệt => hook `useWebSocketPayload(topic)` sẽ được trigger **từng payload**.

### 3. **pushPayload**

```ts
const pushPayload = (msg: { topic: string; payload: any }) => {
  queueRef.current.push(msg);
  processQueue();
};
```

* Tất cả payload push vào queue, gọi `processQueue`.
* Bất kỳ số lượng payload nào, thậm chí cùng tick, vẫn được xử lý tuần tự.

### 4. **Hook sử dụng**

```ts
export const useWebSocketPayload = (topic: string | null | undefined) => {
  const { payloadMap } = useContext(WebSocketPayloadContext);
  if (!topic) return undefined;
  return payloadMap[topic];
};
```

* Không thay đổi interface hook.
* Các hook cũ vẫn hoạt động nguyên trạng, nhận từng payload theo topic.

---

## **Ưu điểm**

1. **Đảm bảo trigger tất cả payload**
   Queue và xử lý tuần tự đảm bảo hook nhận từng payload, không bị mất payload khi nhiều event đến cùng lúc.

2. **Đơn giản, gọn nhẹ**
   Chỉ thêm queue và tick delay, không cần thư viện phức tạp.

3. **Tách biệt logic queue và state**
   Tránh ghi đè state khi React batch updates.

---

## **Nhược điểm**

1. **Chậm hơn nếu payload nhiều cực lớn**

   * Mỗi payload được xử lý 1 tick (`setTimeout` 0), nên với hàng nghìn payload mỗi giây có thể gây delay nhỏ.
   * Giải pháp: tăng tốc bằng `requestAnimationFrame` hoặc worker nếu cần.

2. **Chỉ xử lý tuần tự theo queue**

   * Nếu muốn xử lý song song (parallel) nhưng vẫn giữ trigger, cần event emitter ngoài React state.

3. **Tăng memory usage khi queue dài**

   * Queue giữ payload trước khi render xong. Với payload cực lớn hoặc cực nhanh, queue có thể tăng tạm thời.

---

## **Tình trạng giải quyết**

* **Trước:** React state update cùng topic, nhiều payload đến cùng tick => chỉ payload cuối cùng được giữ.
* **Sau:** Queue xử lý tuần tự => **mọi payload đều trigger** hook `useWebSocketPayload`, không mất dữ liệu.

---

### **Tóm tắt**

| Tính năng                    | Trước        | Sau (Queue Processing)           |
| ---------------------------- | ------------ | -------------------------------- |
| Payload cùng topic nhiều lần | Chỉ giữ cuối | Giữ tất cả, trigger từng payload |
| Hook cũ hoạt động            | ✔            | ✔                                |
| Cập nhật state an toàn       | ✖            | ✔                                |
| Phức tạp                     | Thấp         | Thấp (thêm queue)                |

---
