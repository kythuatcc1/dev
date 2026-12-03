// Danh mục biện pháp thi công hầm và các bước của từng biện pháp (HAM.bienPhap).
//   buoc: [{ id, ten, bai (id bài kiểm tra đã gộp | null), module (đường dẫn module riêng | null), huongDan }]
//   huongDan = { mucDich, soLieu: [...], cacBuoc: [...], tieuChuan: [...], luuY: [...] } hoặc null (chưa soạn)
// NỘI DUNG HƯỚNG DẪN LÀ BẢN NHÁP do phần mềm soạn sẵn, chờ kỹ sư CC1 duyệt / sửa – không phải quy trình đã phê duyệt của công ty.
(function (HAM) {
  'use strict';

  var BUOC_DU_LIEU = {
    id: 'du-lieu', ten: 'Dữ liệu chung của dự án', bai: null, module: null,
    huongDan: {
      mucDich: 'Nhập một lần các số liệu mà nhiều bài kiểm tra cùng dùng (cao độ, mực nước ngầm, đất đáy hố). Sửa ở đây thì các bài liên quan tự tính lại.',
      soLieu: ['Báo cáo khảo sát địa chất: các lớp đất, dung trọng γ, tỷ trọng hạt Gs, hệ số rỗng e; mực nước ngầm cao nhất',
        'Cao độ đáy hố đào (đáy đài / đáy móng sâu nhất), cao độ chân tường vây, cao độ biên không thấm',
        'Cao độ mực nước ngầm ngoài tường và mực nước hạ trong hố đào',
        'Bản vẽ biện pháp: tường vây, hệ chống, kingpost'],
      cacBuoc: ['Xác định giai đoạn đào bất lợi nhất (đào tới đáy hố, mực nước ngầm cao nhất).',
        'Nhập cao độ theo cùng một mốc (mặt đất = 0, âm dưới mặt đất) như bảng tính Excel của CC1.',
        'Nhập đặc trưng lớp đất đáy hố (γ, Gs, e) cho các bài ổn định đáy hố.',
        'Đối chiếu lại số liệu với báo cáo địa chất trước khi sang bước tiếp theo.'],
      tieuChuan: ['Báo cáo khảo sát địa chất công trình của dự án'],
      luuY: ['Một hố đào có nhiều khu vực khác nhau (địa chất, cao độ) thì nhập số liệu riêng cho từng mặt cắt ở bài kiểm tra tương ứng.']
    }
  };
  var BUOC_TONG_HOP = { id: 'tong-hop', ten: 'Tổng hợp và xuất hồ sơ', bai: null, module: null, huongDan: {
    mucDich: 'Rà soát toàn bộ các bước, rồi xuất thuyết minh Word và bảng tính Excel của biện pháp.',
    soLieu: [], cacBuoc: ['Kiểm tra mọi bước đã có trạng thái ĐẠT.', 'Bước không đạt: quay lại bước đó, chỉnh số liệu hoặc biện pháp rồi tính lại.', 'Bấm "Xuất thuyết minh" và "Xuất Excel".'],
    tieuChuan: [], luuY: ['Khi còn bước chưa hoàn tất, hồ sơ xuất ra được đánh dấu BẢN NHÁP.'] } };

  var BOTTOM_UP = {
    id: 'bottom-up', ten: 'Bottom-up',
    moTa: 'Đào hở toàn bộ hố móng, chống giữ bằng hệ chống / giằng (hoặc neo) rồi thi công kết cấu hầm từ đáy lên. Kingpost đỡ hệ giằng; sàn thao tác phục vụ thi công.',
    buoc: [
      BUOC_DU_LIEU,
      { id: 'tuong-vay', ten: 'Tường vây', bai: null, module: '../tuong-vay/', huongDan: {
        mucDich: 'Kiểm tra khả năng chịu lực của tường vây (thép chịu uốn, lực cắt, nứt) với nội lực lấy từ PLAXIS ở các giai đoạn đào.',
        soLieu: ['Mô hình PLAXIS 2D các giai đoạn đào (nội lực M, Q và lực dọc của tường)', 'Chiều dày tường, bề rộng tính, cấp độ bền bê tông, thép mặt trong / mặt ngoài, lớp bảo vệ', 'Lực dọc tường từ ETABS (nếu có)'],
        cacBuoc: ['Chạy phân tích PLAXIS các giai đoạn thi công; lấy nội lực bao (min / max) của từng giai đoạn.', 'Khai báo tiết diện tường và cốt thép từng đoạn theo chiều sâu.', 'Kiểm tra thép chịu uốn, khả năng chịu cắt, bề rộng vết nứt ngắn hạn và dài hạn.', 'Không đạt: tăng thép hoặc chiều dày tường, hoặc điều chỉnh giai đoạn đào / hệ chống.'],
        tieuChuan: ['TCVN 5574:2018 – Kết cấu bê tông và bê tông cốt thép'],
        luuY: ['Đã có module "Tường vây" (nối PLAXIS); chưa gộp vào luồng này – kiểm tra ở module riêng rồi ghi kết quả vào phần dưới.'] } },
      { id: 'he-chong', ten: 'Hệ chống: giằng góc, giằng cặp tường, dầm đai', bai: null, module: null, huongDan: {
        mucDich: 'Kiểm tra các thanh chống thép giữ tường vây: chịu nén, ổn định, độ mảnh; dầm đai nhận lực từ tường.',
        soLieu: ['Mặt bằng hệ chống, tiết diện thép hình, chiều dài và liên kết hai đầu', 'Lực dọc lớn nhất từng thanh theo giai đoạn (từ PLAXIS / ETABS)', 'Mác thép'],
        cacBuoc: ['Lấy lực nén lớn nhất của từng thanh chống theo giai đoạn.', 'Xác định chiều dài tính toán và điều kiện liên kết.', 'Kiểm tra bền, ổn định nén, độ mảnh, uốn do trọng lượng bản thân và lệch tâm thi công.', 'Kiểm tra dầm đai, mối nối nếu có.'],
        tieuChuan: ['TCVN 5575:2024 – Kết cấu thép (bảng tính Excel cũ dùng TCXDVN 338:2005, cần tính lại theo bản mới)'],
        luuY: ['Chưa có bài tính trong phần mềm; có bảng Excel cũ (Check HG). Ghi kết quả kiểm tra bên ngoài vào phần dưới.'] } },
      { id: 'kingpost', ten: 'Kingpost dưới hệ giằng', bai: null, module: '../kingpost/', huongDan: {
        mucDich: 'Kiểm tra cột kingpost đỡ hệ giằng và tải thi công: bền, ổn định, cắt, độ mảnh theo các giai đoạn đào.',
        soLieu: ['Mô hình ETABS: cột kingpost, tiết diện, Story, nội lực các tổ hợp', 'Cao độ sàn / giằng, chiều dày đài, địa chất để tính chiều dài tính toán', 'Mác thép'],
        cacBuoc: ['Lấy nội lực kingpost từ ETABS (tổ hợp bất lợi).', 'Khai báo cốt sàn và giai đoạn đào; tính chiều dài tính toán từng đoạn.', 'Kiểm tra bền, ổn định, cắt, độ mảnh theo TCVN 5575:2024.', 'Không đạt: tăng tiết diện hoặc bổ sung giằng.'],
        tieuChuan: ['TCVN 5575:2024 – Kết cấu thép', 'TCVN 10304:2025 – Móng cọc (Phụ lục A, chiều dài tính toán)'],
        luuY: ['Đã có module "Kingpost" (nối ETABS); chưa gộp vào luồng này – kiểm tra ở module riêng rồi ghi kết quả vào phần dưới.'] } },
      { id: 'on-dinh-day', ten: 'Ổn định đáy hố đào', bai: 'on-dinh-day', module: null, huongDan: {
        mucDich: 'Kiểm tra đáy hố không bị phá hoại do nước ngầm: cát sôi, bùng nền (nước có áp) và xói ngầm tại chân tường.',
        soLieu: ['Cao độ đáy hố, chân tường, MNN ngoài tường và MNN sau hạ nước (bước 1)', 'Đất đáy hố: γ, Gs, e', 'Với bùng nền: các lớp đất từ đáy hố đến lớp cách nước (cao độ đáy, γ)', 'Với xói ngầm: hệ số thấm k, số đường dòng và đường đẳng thế từ lưới thấm'],
        cacBuoc: ['Chọn giai đoạn đào nguy hiểm nhất: đào tới đáy hố, mực nước ngầm cao nhất.', 'Mỗi khu vực hố có địa chất hoặc cao độ khác nhau thì tạo một mặt cắt riêng.', 'Bật các kiểm tra cần làm: cát sôi (3 phương pháp), bùng nền, xói ngầm chân tường.', 'Nhập hệ số an toàn yêu cầu theo quy định của dự án; đọc kết quả ĐẠT / KHÔNG ĐẠT.', 'Không đạt: hạ nước / giảm áp tầng chứa nước, kéo dài chân tường, hoặc tăng trọng lượng lớp đất phía trên.'],
        tieuChuan: ['Eurocode 7 – EN 1997-1 (trạng thái giới hạn thủy lực HYD)', 'Terzaghi (khối đất rộng D/2 sát tường)', 'Điều khoản TCVN tương ứng: chưa kiểm chứng'],
        luuY: ['Hệ số an toàn mặc định theo bảng tính Excel của CC1 (EC7 1,5; gradient 2,0; Terzaghi 1,5; bùng nền 1,2; xói ngầm 1,4) – do dự án quyết định.', 'Số đường dòng / đường thế (Nf, Ne, n) lấy từ lưới thấm, phần mềm không tự dựng.'] } },
      { id: 'san-thao-tac', ten: 'Sàn thao tác, dầm phụ, dầm chính', bai: null, module: null, huongDan: {
        mucDich: 'Kiểm tra sàn và dầm thép làm đường công vụ / sàn thao tác trong hố đào dưới tải thi công.',
        soLieu: ['Sơ đồ sàn, nhịp dầm phụ và dầm chính, quy cách thép', 'Tải thi công: thiết bị, xe, vật liệu', 'Mác thép'],
        cacBuoc: ['Xác định tải trọng thi công và tổ hợp tải.', 'Kiểm tra sàn / bản thép, dầm phụ, dầm chính: bền, độ võng, ổn định.', 'Kiểm tra liên kết với kingpost hoặc hệ chống đỡ.'],
        tieuChuan: ['TCVN 2737 – Tải trọng và tác động (tra điều khoản khi tính)', 'TCVN 5575:2024 – Kết cấu thép'],
        luuY: ['Chưa có bài tính trong phần mềm; có bảng Excel cũ (Sàn Thao Tác). Ghi kết quả kiểm tra bên ngoài vào phần dưới.'] } },
      BUOC_TONG_HOP
    ]
  };

  function dangSoan(id, ten, moTa, tenBuoc) {
    return { id: id, ten: ten, dangSoan: true, moTa: moTa,
      buoc: [BUOC_DU_LIEU].concat(tenBuoc.map(function (t, i) { return { id: 'ds-' + id + '-' + i, ten: t, bai: null, module: null, huongDan: null }; })).concat([BUOC_TONG_HOP]) };
  }

  HAM.bienPhap = {
    'bottom-up': BOTTOM_UP,
    'semi-top-down': dangSoan('semi-top-down', 'Semi top-down',
      'Sàn các tầng hầm trên làm kết cấu chống tường vây; phần hầm dưới đào và thi công theo bottom-up. Đang soạn: danh sách bước dưới đây là dự kiến.',
      ['Tường vây', 'Sàn hầm làm chống, lỗ mở, tải thi công', 'Kingpost và cọc / barrette đỡ kingpost', 'Hệ chống phần hầm dưới', 'Ổn định đáy hố đào', 'Sàn thao tác']),
    'top-down': dangSoan('top-down', 'Top-down',
      'Thi công sàn hầm từ trên xuống, sàn làm chống tường vây; kingpost đỡ sàn trong lúc đào. Đang soạn: danh sách bước dưới đây là dự kiến.',
      ['Tường vây', 'Sàn hầm làm chống, lỗ mở, tải thi công', 'Kingpost và cọc / barrette đỡ kingpost', 'Nút kingpost – sàn', 'Ổn định đáy hố đào', 'Sàn thao tác'])
  };
  HAM.thuTuBienPhap = ['bottom-up', 'semi-top-down', 'top-down'];
  // Các bước có thể nhập kết quả ngoài (không có bài tính gộp)
  HAM.buocCuaBienPhap = function (id) { return (HAM.bienPhap[id] || { buoc: [] }).buoc; };
})(globalThis.HAM = globalThis.HAM || {});
