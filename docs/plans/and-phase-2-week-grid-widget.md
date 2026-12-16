# Phase 2: Widget Lịch Tuần 7 Cột (`T2–CN`) 2 Chế Độ, 3 Theme Màu, Lật Tuần `< >` & Live Preview trên Web

- **Phạm vi**: Thiết kế lại hoàn toàn **`WeekScheduleWidgetProvider`** thành **Widget Lịch tuần 7 cột (`T2–CN`)** trực quan giống ảnh mẫu Google Calendar: hỗ trợ 2 chế độ bố cục (`LIST_COLUMNS` thẻ nối tiếp cuộn dọc đồng bộ trong 1 `ListView` duy nhất và `SESSION_GRID` lưới 3 buổi `Sáng / Chiều / Tối` × 7 cột có đường kẻ ngang + dọc), 3 bảng màu (`dark_pastel`, `forest_dark`, `material_you`), lật tuần `<` / `>` / về Tuần này và bật/tắt chip lọc 3 nguồn ngay trên mặt widget, nút tròn `+`, cấu hình riêng trong `WidgetConfigActivity`, và nâng cấp Live Preview trên Web (`widget-studio.js` + `widget-studio.css`, sửa luôn bug `schoolPeriods`).
- **Repo thay đổi**: `baobaby0612-bot/studyos-2027`
- **Điều kiện tiên quyết**: Đã hoàn thành **Phase 1**.

---

## 📋 Prompt mở phiên mới (Copy & dán nguyên văn vào chat mới)

```text
Hãy thực hiện Phase 2 của lộ trình App Android Hybrid All-in-One & Widget Lịch Tuần 7 Cột theo đúng tài liệu dự án:
1. Đọc AGENTS.md, docs/plans/megaplan-android-app-week-widget.md và docs/plans/and-phase-2-week-grid-widget.md.
2. Triển khai trọn vẹn Phase 2 (không làm lan sang Phase 3):
   - Mở rộng WidgetConfig (SnapshotModels.kt) & SnapshotRepository.kt: lưu weekLayoutMode (LIST_COLUMNS | SESSION_GRID), themeId (DARK_PASTEL | FOREST_DARK | MATERIAL_YOU), compactSchoolPeriods, showFilterChips, và weekOffset riêng theo từng appWidgetId.
   - Tạo WeekGridLayoutBuilder.kt (logic thuần tách khỏi Android View để unit test 100%): tính nhãn header "Tháng MM · dd/MM–dd/MM", tạo 7 cột T2..CN (highlight hôm nay), gom tiết trường qua compactConsecutiveSchoolPeriods() nếu bật, tạo ma trận hàng cho LIST_COLUMNS (xếp thẻ nối tiếp theo độ sâu từng ngày, đánh dấu overflow "+N" nếu vượt ngưỡng) và ma trận 3 buổi Sáng/Chiều/Tối × 7 cột cho SESSION_GRID.
   - Nâng cấp WeekScheduleWidgetProvider.kt, WeekScheduleRemoteViewsService.kt, WidgetUpdater.kt và WidgetActionReceiver.kt:
     * Hỗ trợ 2 layout widget_week_schedule (LIST_COLUMNS dùng 1 ListView 7 cột thẳng hàng cuộn dọc đồng bộ; SESSION_GRID dùng 3 hàng buổi × 7 cột kẻ ngang + dọc).
     * Xử lý ACTION_WEEK_PREV, ACTION_WEEK_NEXT, ACTION_WEEK_TODAY, ACTION_TOGGLE_LAYER trực tiếp qua BroadcastReceiver (không mở activity).
     * Tạm nối click thẻ lịch / nút + / tiêu đề ngày tới hành động mở thông minh hoặc chuẩn bị Intent payload chuẩn (sẽ gắn thẳng vào WidgetQuickActionActivity ở Phase 3).
   - Tạo bộ màu & drawable cho 3 theme: Dark Pastel StudyOS (#16171D), Xanh rêu tối giống ảnh (#1C3320 + đường kẻ #2D4A31 + hồng pastel #F7A9BC cho vòng tròn Hôm nay & nút +), và Material You (values-v31/ dynamic color, fallback Dark Pastel trên Android 8–11); nâng cấp WidgetConfigActivity.kt & activity_widget_config.xml.
   - Nâng cấp widget-studio.js & widget-studio.css (và tăng ?v=... trong index.html): sửa bug loop schoolPeriods 1..10 ở renderWeekPreview() sang duyệt đúng snap.schoolPeriods, đồng thời cho xem trước Widget Lịch tuần 7 cột trên Web với 2 chế độ & 3 bảng màu thật.
   - Viết JUnit test WeekGridLayoutBuilderTest.kt kiểm thử đủ lật tuần qua tháng/năm, 7 cột LIST_COLUMNS, 3 buổi SESSION_GRID và gom tiết trường.
3. Kiểm thử đầy đủ:
   - Chạy node --check widget-studio.js widget-bridge.js và node scripts/test-widget-bridge.mjs.
   - Chạy HTTP server cục bộ kiểm tra Widget Studio trên Desktop 1280×800 & Mobile 360×800 (0 lỗi Console, 0 tràn ngang).
   - Chạy trong android-app/: ./gradlew testDebugUnitTest assembleDebug --no-daemon xanh 100%.
4. Cập nhật AGENTS.md và đánh dấu [x] Phase 2 trong docs/plans/megaplan-android-app-week-widget.md.
5. Tự động git commit và git push origin main sạch sẽ, rồi in nguyên văn Prompt mở phiên của Phase 3 ở cuối câu trả lời.
```

---

## Mục tiêu & Kết quả đạt được (Definition of Done)

1. **Widget Lịch tuần 7 cột (`T2–CN`) đúng chuẩn ảnh mẫu trên màn hình chính Android**:
   - Hàng tiêu đề hiển thị tháng hiện tại của tuần đang xem (`Tháng 12`), khoảng ngày (`14/12–20/12`, chạm về Tuần này), cặp nút `<` `>`, nút `↻` và nút tròn nổi bật `+`.
   - Hàng thứ & ngày 7 cột (`T2..CN`) có đường kẻ cột mảnh và vòng tròn tô màu nổi bật quanh số ngày của Hôm nay.
   - Tùy chọn hiển thị thanh chip lọc nhanh 3 lớp (`🏫 Trường`, `📌 TKB`, `📝 Việc`) ngay dưới header để bật/tắt trực tiếp trên mặt widget.
2. **2 chế độ bố cục chạy mượt, 0 lag trên Oppo ColorOS**:
   - `LIST_COLUMNS`: dùng **1 `ListView` duy nhất** mà mỗi hàng là 7 ô `T2..CN` thẳng cột có kẻ dọc mảnh, các thẻ pill màu môn học xếp nối tiếp từ trên xuống, cuộn dọc đồng bộ mượt.
   - `SESSION_GRID`: 3 hàng cố định (`Sáng` / `Chiều` / `Tối`) × 7 cột có đường kẻ ngang và dọc rõ ràng, mỗi ô chứa tối đa 3 thẻ pill + badge `+N` nếu còn thêm.
3. **3 bảng màu tùy biến theo từng Widget**:
   - `DARK_PASTEL`, `FOREST_DARK` (giống ảnh mẫu), `MATERIAL_YOU` (`android:color/system_accent1_*` & `system_neutral1_*` từ Android 12+, fallback `DARK_PASTEL` trên API < 31).
4. **Live Preview 7 cột trên Web chính xác**:
   - Sửa bug `for (let p = 1; p <= 10; p++)` trong `widget-studio.js` sang duyệt đúng `snap.schoolPeriods` (`cc`, `s1..s5`, `c1..c4`), hiển thị được cả 2 chế độ & 3 bảng màu ngay trong `#modal-widget-studio`.

---

## Đặc tả kỹ thuật chi tiết

### 1. `[MODIFY]` `SnapshotModels.kt` & `SnapshotRepository.kt`
- Bổ sung vào `WidgetConfig`:
  - `weekLayoutMode: WeekLayoutMode = WeekLayoutMode.LIST_COLUMNS`
  - `themeId: WidgetThemeId = WidgetThemeId.DARK_PASTEL`
  - `compactSchoolPeriods: Boolean = true`
  - `showFilterChips: Boolean = true`
- Lưu/đọc `weekOffset` (Int, mặc định `0`) riêng theo từng `appWidgetId` trong `studyos_widget_configs` (`getWeekOffset(id)`, `shiftWeekOffset(id, delta)`, `resetWeekOffset(id)`).
- Hỗ trợ lưu nhanh toggle từng lớp nguồn (`toggleWidgetLayer(id, layer: ScheduleSource)`) khi người dùng bấm chip lọc trên widget.

### 2. `[NEW]` `android-app/.../widget/WeekGridLayoutBuilder.kt`
- Model thuần (không phụ thuộc Android `RemoteViews`):
  - `WeekHeaderModel`: `monthTitle` (VD `"Tháng 12"` hoặc `"Tháng 12 · 2026"` khi khác năm), `rangeLabel` (`"14/12–20/12"`), `isCurrentWeek: Boolean`, `days: List<WeekDayHeader>` (`dowLabel`, `dayNumber`, `isoDate`, `isToday`).
  - `WeekPillCell`: `uid`, `source`, `title`, `colorHex`, `textColorHex`, `isDone`, `hasNotes`, `groupedPeriodIds`, `rawId`, `slotKey`.
  - `WeekListRow`: `rowIndex`, `cells: List<WeekListCellState>` (7 phần tử `T2..CN`, mỗi phần tử là `Empty`, `Pill(item)`, hoặc `Overflow(count, isoDate)`).
  - `WeekSessionMatrix`: `morning: List<List<WeekPillCell>>` (7 cột), `afternoon`, `evening`.
- Thuật toán:
  - Tính thứ Hai của tuần đang xem = `today.with(previousOrSame(MONDAY)).plusWeeks(weekOffset.toLong())`.
  - Với mỗi ngày trong 7 ngày: gọi `ScheduleTimelineBuilder.buildScheduleItemsForDate(...)`, nếu `compactSchoolPeriods == true` thì áp `compactConsecutiveSchoolPeriods(...)`.
  - Với `LIST_COLUMNS`: cho phép tối đa `maxRowsPerCol` hàng (VD `10` hàng trong `ListView`, nếu ngày nào nhiều hơn thì dòng cuối hiển thị `+N`).
  - Với `SESSION_GRID`: phân vào 3 nhóm theo `resolveSession(item.startMin)`.

### 3. `[MODIFY]` `WeekScheduleWidgetProvider.kt`, `WeekScheduleRemoteViewsService.kt`, `WidgetActionReceiver.kt`, `WidgetUpdater.kt`
- **`WidgetActionReceiver.kt`**: thêm 4 action:
  - `ACTION_WEEK_PREV` (`delta = -1`)
  - `ACTION_WEEK_NEXT` (`delta = +1`)
  - `ACTION_WEEK_TODAY` (`resetWeekOffset`)
  - `ACTION_TOGGLE_LAYER` (`extra_layer = SCHOOL|FIXED|TASK`)
  - Sau mỗi action, chỉ cần gọi `WeekScheduleWidgetProvider.updateWidget(context, mgr, appWidgetId)` → phản hồi tức thì (< 50ms, không cần mạng).
- **Theme Engine cho `RemoteViews` (`WidgetThemeHelper.kt`)**:
  - Trả về cặp resource/color cho background rounded, grid divider line, header accent, today circle drawable, `+` button drawable (`#F7A9BC` với `FOREST_DARK`, `#9F85F7` với `DARK_PASTEL`, `system_accent1_200` trên Android 12+ với `MATERIAL_YOU`).
- **Layouts XML mới & cập nhật**:
  - `widget_week_schedule.xml`: header (`tv_week_month`, `tv_week_range`, `btn_week_prev`, `btn_week_next`, `btn_week_refresh`, `btn_week_add`), thanh chip lọc nhanh tùy chọn (`row_week_filter_chips`), hàng 7 tiêu đề `T2..CN` (`tv_col_dow_0..6`, `tv_col_day_0..6` với vòng tròn nền cho hôm nay), khung `lv_week_grid` (cho `LIST_COLUMNS`) và khung `grid_week_sessions` 3 hàng × 7 cột (cho `SESSION_GRID`, chuyển visibility theo `weekLayoutMode`).
  - `widget_week_grid_row.xml`: 1 hàng gồm 7 ô ngang bằng nhau (`layout_weight="1"`), ngăn cách bởi vạch kẻ dọc `1dp`, mỗi ô có tối đa 1 pill màu môn học bo tròn `5dp` (nội dung 1 dòng `ellipsize="end"`, hỗ trợ `✓` nếu xong) hoặc badge `+N`.
  - `week_schedule_widget_info.xml`: `minWidth="250dp"`, `minHeight="180dp"`, `targetCellWidth="4"`, `targetCellHeight="3"`, `resizeMode="horizontal|vertical"`.

### 4. `[MODIFY]` `WidgetConfigActivity.kt` & `activity_widget_config.xml`
- Khi cấu hình `WeekScheduleWidgetProvider` (hoặc widget khác có tùy chọn theme):
  - Thêm chọn **Kiểu hiển thị Tuần**: Radio/Chip `Thẻ nối tiếp 7 cột (kiểu ảnh)` vs `Lưới 3 buổi Sáng · Chiều · Tối`.
  - Thêm chọn **Giao diện màu Widget**: `Dark Pastel StudyOS`, `Xanh rêu tối (ảnh mẫu)`, `Material You (hình nền)`.
  - Thêm công tắc **Gom tiết trường liên tiếp (`Toán ×2`)** và **Hiện thanh lọc nhanh trên widget**.

### 5. `[MODIFY]` [`widget-studio.js`](../../widget-studio.js), [`widget-studio.css`](../../widget-studio.css) & [`index.html`](../../index.html)
- Sửa bug `renderWeekPreview` dùng đúng `snap.schoolPeriods` + hàm gom tiết liên tiếp trên JS để đồng bộ với Android.
- Thêm tùy chọn xem trước 2 chế độ (`Thẻ nối tiếp` / `Lưới 3 buổi`) & 3 bảng màu (`dark_pastel` / `forest_dark` / `material_you`) trong tab Thiết kế của `#modal-widget-studio`, giữ gọn không tràn ngang trên Mobile `360px`.
- Tăng `?v=N` trong `index.html`.

### 6. `[NEW]` `WeekGridLayoutBuilderTest.kt`
- Test lật tuần (`weekOffset = -1, 0, +1`) qua ranh giới tháng 12 → tháng 1 năm sau.
- Test highlight đúng 1 ngày `isToday = true` chỉ khi `weekOffset == 0` (hoặc tuần chứa `actualTodayIso`).
- Test ma trận `LIST_COLUMNS` và `SESSION_GRID` + gom tiết trường.

---

## Kế hoạch kiểm thử (Verification Plan)

### Kiểm thử tự động
```bash
node --check widget-studio.js
node --check widget-bridge.js
node scripts/test-widget-bridge.mjs

cd android-app
./gradlew testDebugUnitTest --no-daemon
./gradlew assembleDebug --no-daemon
```

### Kiểm thử thủ công
1. Mở Web trên Desktop `1280×800` & Mobile `360×800` → mở `📱 Widget Android` → chọn `🗓 TKB Tuần`, thử đổi qua lại 2 chế độ và 3 theme màu, kiểm tra tiết trường hiển thị chính xác (không bị rỗng như bug `1..10` trước đây), 0 lỗi Console, 0 tràn ngang.
