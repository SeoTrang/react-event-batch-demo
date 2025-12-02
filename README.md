
# Hiện tượng “Lost Intermediate State Updates” trong React

## 1. Mô tả hiện tượng

Trong React, khi nhiều cập nhật state (`setState`) diễn ra **gần như đồng thời**, React **gộp (batch) các cập nhật** để tối ưu render. Điều này dẫn đến việc:

* Nếu nhiều payload gửi về cùng **topic** gần như cùng lúc, **chỉ payload cuối cùng được lưu trong state**.
* Các payload trước đó bị “ghi đè” và **listener (useEffect) chỉ nhận payload cuối cùng**.

Ví dụ trong code:

```ts
const tasks = Array.from({ length: 20 }).map((_, i) =>
  Promise.resolve().then(() => {
    setLastMessage({
      topic: "topic/a",
      payload: { index: i, time: performance.now() }
    });
  })
);
await Promise.all(tasks);
```

Kết quả chỉ log ra payload cuối cùng (`index: 19`) trong listener.

---

## 2. Nguyên nhân

1. **React batch updates**:
   React tự động gộp nhiều lần gọi `setState` trong cùng một event loop hoặc trong môi trường concurrent mode để tối ưu render.

2. **State replacement**:
   Khi `setState` dùng dạng:

   ```ts
   setMap(prev => ({ ...prev, [topic]: payload }));
   ```

   và nhiều payload cùng topic, **React chỉ render lần cuối**, các giá trị trước bị ghi đè.

3. **Hooks re-render**:
   Listener sử dụng:

   ```ts
   const payload = useTopicPayload("topic/a");
   useEffect(() => {
     console.log("trigger payload:", payload);
   }, [payload])
   ```

   chỉ được gọi khi **state thay đổi**. Vì state cuối cùng là payload cuối cùng, nên chỉ có payload đó được trigger.

---

## 3. Từ khóa phổ biến

* **State batching**: gộp nhiều cập nhật state để render tối ưu.
* **Lost intermediate updates**: mất các cập nhật trung gian.
* **Stale state problem**: state cũ bị ghi đè bởi cập nhật mới.

---

## 4. Giải pháp phổ biến

1. **Queue tạm thời / debounce**: gom các payload trong 1 khoảng nhỏ rồi cập nhật state, giữ nguyên bản cuối cùng cho mỗi topic.
2. **Event emitter riêng**: thay vì chỉ lưu state, emit event cho listener, listener sẽ nhận tất cả payload.
3. **Immutable array per topic**: nếu cần giữ lịch sử payload, lưu dạng array thay vì ghi đè.

---

## 5. Tóm tắt

* Hiện tượng này là **“React state batching gây mất các cập nhật trung gian”**.
* React tối ưu render bằng cách **batch state updates**, do đó nhiều payload cùng topic gần như đồng thời chỉ lưu payload cuối cùng.
* Listener phụ thuộc state sẽ **chỉ nhận payload cuối cùng**, các payload trước đó bị “bỏ lỡ”.

---

