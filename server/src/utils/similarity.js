// Kiểm tra đạo văn CƠ BẢN — so khớp văn bản giữa các bài nộp CÙNG 1 bài tập
// bằng kỹ thuật "shingling" (cắt thành các đoạn 8 từ liên tiếp) + chỉ số
// Jaccard. ĐÂY LÀ CÔNG CỤ TỰ XÂY, KHÔNG PHẢI Turnitin/Grammarly — chỉ phát
// hiện được trùng lặp giữa các bài nộp trong hệ thống, KHÔNG so được với
// Internet/sách báo bên ngoài. Phù hợp để cảnh báo "2 bài giống nhau bất
// thường", không nên dùng làm bằng chứng kết luận cuối cùng.
function shingles(text, size = 8) {
  const words = (text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const set = new Set();
  for (let i = 0; i <= words.length - size; i++) {
    set.add(words.slice(i, i + size).join(' '));
  }
  return set;
}

function jaccard(setA, setB) {
  if (!setA.size || !setB.size) return 0;
  let intersection = 0;
  for (const x of setA) if (setB.has(x)) intersection++;
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

// Trả về { score: 0-100, mostSimilarId } so với mảng bài nộp khác { id, text }
export function checkSimilarity(targetText, otherSubmissions) {
  const targetSet = shingles(targetText);
  let best = { score: 0, id: null };
  for (const other of otherSubmissions) {
    const sim = jaccard(targetSet, shingles(other.text)) * 100;
    if (sim > best.score) best = { score: Math.round(sim * 100) / 100, id: other.id };
  }
  return best;
}
