// 정답 제출 중복 방지용 요청 ID(UUID v4).
// crypto.randomUUID는 HTTPS·localhost 같은 보안 컨텍스트에서만 제공되므로,
// HTTP로 배포한 환경에서는 어디서나 쓸 수 있는 crypto.getRandomValues로 같은 형식을 만든다.
export function createRequestId() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
