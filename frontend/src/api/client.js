export async function getHealth(signal) {
  const response = await fetch('/api/health', { credentials: 'same-origin', signal });
  if (!response.ok) throw new Error(`서버 응답 오류 (${response.status})`);
  return response.json();
}
