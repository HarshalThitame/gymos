// Local routing smoke for a full build with synthetic credentials. No hosted writes.
import { strict as assert } from "node:assert";
import { request } from "node:http";
import console from "node:console";
const domain = "gymcrest.harshalcreative.site";
const accounts = "accounts." + domain;
const admin = "admin." + domain;
function check(host, path, status, origin) {
  return new Promise((resolve, reject) => {
    const body = origin ? JSON.stringify({action:"session"}) : "";
    const req = request({
      hostname: "127.0.0.1", port: 3496, path, method: origin ? "POST" : "GET",
      headers: {host, ...(origin ? {origin, "content-type":"application/json","content-length":body.length} : {})},
    }, res => {
      res.resume();
      try {
        assert.equal(res.statusCode,status,host + path);
        if (!origin) assert.match(res.headers["content-security-policy"] ?? "", /nonce-/);
        console.log(host, path, origin ?? "GET", res.statusCode);
        resolve();
      } catch (e) {reject(e);}
    });
    req.on("error",reject);
    req.setTimeout(10000,()=>req.destroy(new Error("Local routing timeout")));
    req.end(body);
  });
}
await check(accounts,"/login",200);
await check(accounts,"/signup",200);
await check(admin,"/admin",200);
await check(admin,"/signup",404);
await check(accounts,"/admin",404);
await check("www.harshalcreative.site","/login",404);
await check("gymos-bay-sigma.vercel.app","/login",404);
await check(domain,"/login",404);
await check(domain,"/tour",200);
await check(accounts,"/api/access",403,"http://"+accounts);
await check(accounts,"/api/access",403,"https://"+admin);
