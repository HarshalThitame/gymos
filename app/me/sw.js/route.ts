import { requireGym } from "@/server/portal-host";
// Network-only. Never intercept writes or keep copies of pages and API results.
const worker = `
self.addEventListener("fetch",event=>{
 const r=event.request
 const u=new URL(r.url)
 if(r.mode!=="navigate"||r.method!=="GET"||u.origin!==self.location.origin||!u.pathname.startsWith("/me/"))return
 event.respondWith(fetch(r,{cache:"no-store"}).catch(()=>new Response(
 '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>GYMCREST offline</title><main><h1>You are offline</h1><p>Ask the front desk for manual check-in. Nothing has been queued.</p><a href="/me/pass">Try again</a></main></html>',
 {status:503,headers:{"Content-Type":"text/html","Cache-Control":"no-store"}})))
})
`;
export async function GET() {
  await requireGym();
  return new Response(worker, {
    headers: {
      "Content-Type": "text/javascript",
      "Cache-Control": "no-store",
      "Service-Worker-Allowed": "/me/",
    },
  });
}
