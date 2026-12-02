/** Atlas·Render 연결 실패 시 운영자용 안내 (민감 정보 제외) */
export function mongoConnectHint(message: string): string {
  if (/MONGODB_URI is not set/i.test(message)) {
    return "Render → Environment에 MONGODB_URI를 저장했는지 확인해 주세요.";
  }
  if (/whitelist|allowed|IP address|network/i.test(message)) {
    return "Atlas → Network Access에 0.0.0.0/0(모든 IP)을 추가한 뒤 1~2분 기다려 주세요.";
  }
  if (/auth|bad auth|authentication|credentials/i.test(message)) {
    return "Atlas → Database Users 비밀번호와 Render MONGODB_URI가 일치하는지 확인해 주세요.";
  }
  if (/timed out|timeout|Server selection/i.test(message)) {
    return "방화벽·Network Access 또는 클러스터 일시 중지 여부를 확인해 주세요.";
  }
  return "Render Logs에서 [CAREBASE login db] 메시지를 확인해 주세요.";
}

export function reasonFromMongoError(message: string): string {
  if (/MONGODB_URI is not set/i.test(message)) return "missing_uri";
  if (/whitelist|allowed|IP address|network/i.test(message)) return "ip_not_allowed";
  if (/auth|bad auth|authentication|credentials/i.test(message)) return "auth_failed";
  if (/timed out|timeout|Server selection/i.test(message)) return "timeout";
  return "unknown";
}