export function redactMongoError(message: string): string {
  return message
    .replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, "mongodb$1://***@")
    .replace(/:[^@\s/]+@/g, ":***@")
    .slice(0, 180);
}

/** Atlas·Render 연결 실패 시 운영자용 안내 (민감 정보 제외) */
export function mongoConnectHint(message: string): string {
  if (/MONGODB_URI is not set/i.test(message)) {
    return "Render → Environment에 MONGODB_URI를 저장했는지 확인해 주세요.";
  }
  if (/Invalid scheme|MongoParseError/i.test(message)) {
    return "Render MONGODB_URI 값은 mongodb+srv:// 로만 시작해야 합니다. MONGODB_URI= 접두어는 넣지 마세요.";
  }
  if (/whitelist|allowed|IP address|network/i.test(message)) {
    return "Atlas → Network Access에 0.0.0.0/0(모든 IP)을 추가한 뒤 1~2분 기다려 주세요.";
  }
  if (/auth|bad auth|authentication|credentials/i.test(message)) {
    return "Atlas → Database Users 비밀번호와 Render MONGODB_URI가 일치하는지 확인해 주세요.";
  }
  if (/ENOTFOUND|querySrv|getaddrinfo/i.test(message)) {
    return "연결 문자열의 클러스터 호스트명이 Atlas와 같은지 확인해 주세요.";
  }
  if (/timed out|timeout|Server selection/i.test(message)) {
    return "방화벽·Network Access 또는 클러스터 일시 중지 여부를 확인해 주세요.";
  }
  return "Render Logs에서 [CAREBASE login db] 메시지를 확인해 주세요.";
}

export function reasonFromMongoError(message: string): string {
  if (/MONGODB_URI is not set/i.test(message)) return "missing_uri";
  if (/Invalid scheme|MongoParseError/i.test(message)) return "invalid_uri";
  if (/whitelist|allowed|IP address|network/i.test(message)) return "ip_not_allowed";
  if (/auth|bad auth|authentication|credentials/i.test(message)) return "auth_failed";
  if (/ENOTFOUND|querySrv|getaddrinfo/i.test(message)) return "dns_error";
  if (/timed out|timeout|Server selection/i.test(message)) return "timeout";
  return "unknown";
}