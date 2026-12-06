import test from "node:test";
import assert from "node:assert/strict";
import { runMerchantCsvJob } from "../src/adapters/merchant-csv.mjs";

test("merchant feed refuses non-HTTPS and mismatched source configuration", async () => {
  await assert.rejects(runMerchantCsvJob({ source_type:"merchant_feed",source_configuration:{adapter:"merchant-csv-v1"},source_url:"http://localhost/feed.csv",retailer_website:"https://shop.example" }, { apiRequest:async()=>({}) }));
});
test("merchant CSV adapter maps configured columns and imports bounded rows", async () => {
  const originalFetch=globalThis.fetch;
  let captured;
  globalThis.fetch=async()=>new Response('sku,name,link,cost,currency,stock\nA1,"Sample, Product",https://shop.example/p/1,19.99,USD,in_stock\n',{status:200,headers:{"content-type":"text/csv","content-length":"120"}});
  try {
    const result=await runMerchantCsvJob({
      source_id:"source-id",source_type:"merchant_feed",source_url:"https://feeds.shop.example/products.csv",
      retailer_website:"https://shop.example",
      source_configuration:{adapter:"merchant-csv-v1",allowed_host:"feeds.shop.example",field_map:{title:"name",product_url:"link",price:"cost",availability:"stock"}}
    },{apiRequest:async(path,body)=>{captured={path,body};return{accepted:1,rejected:0,run_id:"run"};}});
    assert.equal(captured.path,"/api/worker/import-merchant-feed");
    assert.equal(captured.body.items[0].title,"Sample, Product");
    assert.equal(captured.body.items[0].product_url,"https://shop.example/p/1");
    assert.equal(result.records_accepted,1);
  } finally {globalThis.fetch=originalFetch;}
});
