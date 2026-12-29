// Each public result has its own absolute expiry. The index contains opaque result IDs only.
export const RESULT_PREFIX = "william:world-quiz:result-v2:";
export const INDEX_PREFIX = "william:world-quiz:leaderboard-v2:";

export function retentionExpiry(createdAt: string): number {
  const date = new Date(createdAt);
  if (!Number.isFinite(date.getTime())) throw new Error("Invalid submission date");
  const year = date.getUTCFullYear() + 1;
  const month = date.getUTCMonth();
  const day = Math.min(date.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
  return Math.floor(Date.UTC(year, month, day, date.getUTCHours(), date.getUTCMinutes(),
    date.getUTCSeconds(), date.getUTCMilliseconds()) / 1000);
}

export function compareResults(a: { found: number; seconds: number; createdAt: string },
  b: { found: number; seconds: number; createdAt: string }): number {
  return b.found - a.found || a.seconds - b.seconds || a.createdAt.localeCompare(b.createdAt);
}

// KEYS: result, index. ARGV: expiry, JSON, id, current epoch seconds.
// Only the index expiry can be extended. Each result keeps its original expiry.
export const saveResultLua = `
redis.call('SET', KEYS[1], ARGV[2], 'EXAT', ARGV[1])
local old = redis.call('TTL', KEYS[2])
redis.call('ZADD', KEYS[2], ARGV[1], ARGV[3])
if old < 0 or old < tonumber(ARGV[1]) - tonumber(ARGV[4]) then
  redis.call('EXPIREAT', KEYS[2], ARGV[1])
end
return 1
`;

// KEYS: daily attempt, result, index. ARGV: token, then the save arguments.
export const saveDailyResultLua = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
local function save()
  local old = redis.call('TTL', KEYS[3])
  redis.call('SET', KEYS[2], ARGV[3], 'EXAT', ARGV[2])
  redis.call('ZADD', KEYS[3], ARGV[2], ARGV[4])
  if old < 0 or old < tonumber(ARGV[2]) - tonumber(ARGV[5]) then
    redis.call('EXPIREAT', KEYS[3], ARGV[2])
  end
end
save()
redis.call('SET', KEYS[1], 'submitted', 'EX', 172800)
return 1
`;


export const migrateLua = `
if not redis.call('ZSCORE', KEYS[1], ARGV[1]) then return 0 end
if tonumber(ARGV[2]) > tonumber(ARGV[5]) then
  local old = redis.call('TTL', KEYS[3])
  redis.call('SET', KEYS[2], ARGV[3], 'EXAT', ARGV[2])
  redis.call('ZADD', KEYS[3], ARGV[2], ARGV[4])
  if old < 0 or old < tonumber(ARGV[2]) - tonumber(ARGV[5]) then
    redis.call('EXPIREAT', KEYS[3], ARGV[2])
  end
end
return redis.call('ZREM', KEYS[1], ARGV[1])
`;
