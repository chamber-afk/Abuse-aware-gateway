require('dotenv').config();
const { getRedisClient } = require('./redis');

async function playground() {
  const redis = await getRedisClient();
  console.log('\n── Redis Playground ──\n');

  await redis.set('greeting', 'Hello Redis');
  const greeting = await redis.get('greeting');
  console.log('String GET:', greeting);

  await redis.set('temp', 'I expire soon', { EX: 10 });
  const ttl = await redis.ttl('temp');
  console.log('TTL remaining:', ttl, 'seconds');

  await redis.set('counter', '0');
  await redis.incr('counter');
  await redis.incr('counter');
  await redis.incrBy('counter', 5);
  console.log('Counter after increments:', await redis.get('counter')); // "7"

  await redis.hSet('user:42', {
    username: 'alice',
    loginCount: '0',
    riskScore: '0',
  });
  await redis.hIncrBy('user:42', 'loginCount', 1);
  const user = await redis.hGetAll('user:42');
  console.log('Hash hGetAll:', user);

  const score = await redis.hGet('user:42', 'riskScore');
  console.log('Hash hGet single field:', score);

  const now = Date.now();
  await redis.zAdd('requests:ip:10.0.0.1', [
    { score: now - 5000, value: 'req-1' },
    { score: now - 3000, value: 'req-2' }, 
    { score: now - 1000, value: 'req-3' },
    { score: now,        value: 'req-4' },
  ]);
  const windowStart = now - 60000;
  const count = await redis.zCount('requests:ip:10.0.0.1', windowStart, now);
  console.log('Requests in last 60s:', count); 
  await redis.zRemRangeByScore('requests:ip:10.0.0.1', 0, windowStart);

  const remaining = await redis.zRangeWithScores('requests:ip:10.0.0.1', 0, -1);
  console.log('Remaining after cleanup:', remaining.length, 'requests');

  const pipeline = redis.multi();
  pipeline.set('batch-a', '1');
  pipeline.set('batch-b', '2');
  pipeline.set('batch-c', '3');
  const results = await pipeline.exec();
  console.log('Pipeline results:', results); 

  await redis.del('greeting', 'temp', 'counter', 'user:42', 'requests:ip:10.0.0.1',
    'batch-a', 'batch-b', 'batch-c');
  console.log('\n── Playground complete, keys cleaned up ──\n');

  process.exit(0);
}

playground().catch((err) => {
  console.error('Playground error:', err);
  process.exit(1);
});