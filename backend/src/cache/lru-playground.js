const { LRUCache } = require("./lru");

async function playground() {
  const cache = new LRUCache({ maxSize: 3, defaultTtl: 5000 });

  console.log("\n── Basic get/set ──");
  cache.set("a", { score: 10 });
  cache.set("b", { score: 20 });
  cache.set("c", { score: 30 });
  console.log("get a:", cache.get("a")); 
  console.log("get z:", cache.get("z")); 
  console.log("stats:", cache.getStats()); 

  console.log("\n── Eviction ──");
  cache.get("a"); 
  cache.set("d", { score: 40 }); 
  console.log("b after eviction:", cache.get("b")); 
  console.log("a still here:", cache.get("a")); 
  console.log("d is here:", cache.get("d")); 

  console.log("\n── TTL expiry ──");
  const shortCache = new LRUCache({ maxSize: 10, defaultTtl: 200 });
  shortCache.set("temp", "I expire fast", 200); 
  console.log("immediately:", shortCache.get("temp")?.value); 
  await new Promise((r) => setTimeout(r, 250));
  console.log("after 250ms:", shortCache.get("temp")); 

  console.log("\n── getOrFetch (stampede guard) ──");
  const mainCache = new LRUCache({ maxSize: 100 });
  let fetchCount = 0;

  const fetcher = () => {
    fetchCount++;
    return new Promise((r) => setTimeout(() => r({ riskScore: 42 }), 100));
  };

  const results = await Promise.all([
    mainCache.getOrFetch("risk:1.2.3.4", fetcher),
    mainCache.getOrFetch("risk:1.2.3.4", fetcher),
    mainCache.getOrFetch("risk:1.2.3.4", fetcher),
    mainCache.getOrFetch("risk:1.2.3.4", fetcher),
    mainCache.getOrFetch("risk:1.2.3.4", fetcher),
  ]);

  console.log("fetcher called:", fetchCount, "times"); 
  console.log(
    "all got same result:",
    results.every((r) => r?.riskScore === 42),
  );

  console.log("\n── Final stats ──");
  console.log(mainCache.getStats());

  console.log("\n── Playground complete ──\n");
}

playground().catch(console.error);
