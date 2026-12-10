const apiBaseUrl = required("WORKER_API_BASE_URL").replace(/\/$/, "");
const secret = required("WORKER_SHARED_SECRET");
const workerId = process.env.WORKER_ID || `github-worker-${process.env.GITHUB_RUN_ID || process.pid}`;
const pollIntervalMs = boundedNumber(process.env.POLL_INTERVAL_MS,2000,500,60000);
const leaseSeconds = boundedNumber(process.env.LEASE_SECONDS,180,30,900);
const heartbeatIntervalMs = boundedNumber(process.env.HEARTBEAT_INTERVAL_MS,30000,10000,120000);
const schedulerIntervalMs = boundedNumber(process.env.SCHEDULER_INTERVAL_MS,60000,15000,3600000);
const maxJobs = boundedNumber(process.env.MAX_JOBS_PER_RUN,20,1,100);
const maxRuntimeMs = boundedNumber(process.env.MAX_RUNTIME_MS,240000,30000,300000);
const idleExitMs = boundedNumber(process.env.IDLE_EXIT_MS,15000,1000,60000);
let stopping=false,nextScheduleAt=0;
function required(name){const value=process.env[name];if(!value)throw new Error(`Missing required environment variable: ${name}`);return value;}
function boundedNumber(value,fallback,min,max){const parsed=Number(value??fallback);return Number.isFinite(parsed)?Math.min(max,Math.max(min,Math.floor(parsed))):fallback;}
async function request(path,body){
 const response=await fetch(`${apiBaseUrl}${path}`,{method:"POST",headers:{authorization:`Bearer ${secret}`,"content-type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
 const payload=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(`Worker API ${path} returned ${response.status}: ${payload.error??"request failed"}`);
 return payload;
}
import {runEbayBrowseJob} from "./adapters/ebay-browse.mjs";
import {runFrankfurterJob} from "./adapters/frankfurter.mjs";
import {runEditorialJob} from "./adapters/editorial.mjs";
import {runMerchantCsvJob} from "./adapters/merchant-csv.mjs";
const handlers=new Map([
 ["refresh_exchange_rates",job=>runFrankfurterJob(job,{apiRequest:request})],
 ["generate_editorial",job=>runEditorialJob(job,{apiRequest:request})]
]);
async function execute(job){
 if(job.job_type==="ingest_feed"){
  const adapter=job.source_configuration?.adapter;
  if(adapter==="ebay-browse-v1")return runEbayBrowseJob(job,{apiRequest:request});
  if(adapter==="merchant-csv-v1")return runMerchantCsvJob(job,{apiRequest:request});
  throw new Error(`No registered ingestion adapter for approved source adapter: ${adapter??"missing"}`);
 }
 const handler=handlers.get(job.job_type);
 if(!handler)throw new Error(`No approved adapter is registered for job type: ${job.job_type}`);
 return handler(job);
}
async function executeWithHeartbeat(job){
 let heartbeatInFlight=false;
 let heartbeatTask=null;
 const timer=setInterval(()=>{
  if(heartbeatInFlight)return;
  heartbeatInFlight=true;
  heartbeatTask=request("/api/worker/heartbeat",{job_id:job.id,worker_id:workerId,lease_seconds:leaseSeconds})
   .catch(error=>console.error("Worker heartbeat failed:",error instanceof Error?error.message:"unknown error"))
   .finally(()=>{heartbeatInFlight=false;});
 },heartbeatIntervalMs);
 try{return await execute(job);}
 finally{clearInterval(timer);if(heartbeatTask)await heartbeatTask;}
}
async function processOne(){
 const claimed=await request("/api/worker/claim",{worker_id:workerId,lease_seconds:leaseSeconds});
 const job=claimed.job;if(!job)return false;
 try{
  const result=await executeWithHeartbeat(job);
  await request("/api/worker/finish",{job_id:job.id,worker_id:workerId,outcome:result?.partial?"partial":"succeeded",result:result??{}});
 }catch(error){
  await request("/api/worker/finish",{job_id:job.id,worker_id:workerId,outcome:"failed",
   error_summary:error instanceof Error?error.message:"Unknown worker error",
   retry_delay_seconds:Math.min(3600,30*2**Math.min(job.attempt_count??1,6))});
 }
 return true;
}
process.on("SIGTERM",()=>{stopping=true;});process.on("SIGINT",()=>{stopping=true;});
console.log(`Shopping Intelligence bounded worker ${workerId} started (maxJobs=${maxJobs}, maxRuntimeMs=${maxRuntimeMs})`);
const startedAt=Date.now();let processedJobs=0,lastWorkAt=Date.now();
while(!stopping && processedJobs<maxJobs && Date.now()-startedAt<maxRuntimeMs){
 try{
  if(Date.now()>=nextScheduleAt){
   try{const scheduled=await request("/api/worker/schedule",{});if(scheduled.scheduled)console.log(`Scheduler enqueued ${scheduled.scheduled} job(s)`);}
   catch(error){console.error("Scheduler tick failed:",error instanceof Error?error.message:"unknown error");}
   nextScheduleAt=Date.now()+schedulerIntervalMs;
  }
  const processed=await processOne();
  if(processed){processedJobs++;lastWorkAt=Date.now();}
  else if(Date.now()-lastWorkAt>=idleExitMs)break;
  else await new Promise(resolve=>setTimeout(resolve,pollIntervalMs));
 }catch(error){console.error("Worker loop error:",error instanceof Error?error.message:"unknown error");await new Promise(resolve=>setTimeout(resolve,Math.min(10000,pollIntervalMs*2)));}
}
console.log(`Shopping Intelligence worker ${workerId} completed: ${processedJobs} job(s) in ${Date.now()-startedAt}ms`);
