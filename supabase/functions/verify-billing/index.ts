import postgres from "postgres";
import { z } from "zod";
import { mailTls } from "../_shared/mail-tls.ts";
import { signedTick } from "../_shared/signed-tick.ts";
import { billing, settlement, testReader } from "./check.ts";

declare const Deno: {
  env: { get(key: string): string | undefined };
  serve(handler: (req: Request) => Promise<Response>): void;
};

const ref="rvgwcajtzkzjhgdzggum";
const ticket=z.object({task:z.enum(["billing","settlement"]),receipt:z.uuid(),
  records:z.unknown(),months:z.array(z.string())});
function configure() {
  const env=(key:string)=>Deno.env.get(key)??"";
  if (env("APP_ENV")!=="staging" || env("STAGING_SUPABASE_REF")!==ref ||
      env("SUPABASE_URL")!=="https://"+ref+".supabase.co") throw Error();
  const password=z.string().regex(/^[a-f0-9]{64}$/).parse(env("GYMOS_VERIFY_PASSWORD"));
  const account=z.string().min(4).parse(env("GYMOS_VERIFY_ACCOUNT"));
  const sql=postgres({host:"aws-0-ap-northeast-2.pooler.supabase.com",port:6543,
    username:"gymos_verify_worker."+ref,password,database:"postgres",ssl:mailTls,
    prepare:false,max:2,idle_timeout:10,connect_timeout:6,onnotice:()=>{}});
  return (req:Request)=>{
    let work:z.infer<typeof ticket>, id:string;
    return signedTick("verify",env("GYMOS_VERIFY_SECRET"),async nonce=>{
      const [row]=await sql`select gymos_verify.take(${nonce},${account}) as job`;
      if (!row?.job) return false;
      work=ticket.parse(row.job);
      id=nonce;
      return true;
    },async()=>{
      let issues:number|null;
      try {
        const get=testReader(env("GYMOS_VERIFY_TEST_ID"),env("GYMOS_VERIFY_TEST_SECRET"));
        issues=work.task==="billing"?await billing(work.records,get):await settlement(work.records,work.months,get);
      } catch { issues=null; }
      const [row]=await sql`select gymos_verify.finish(${id},${work.receipt},${issues}) as ok`;
      if (!row?.ok || issues===null) throw Error();
      return true;
    })(req);
  };
}
if (typeof Deno!=="undefined") {
  try { Deno.serve(configure()); }
  catch { Deno.serve(async()=>new Response(null,{status:503})); }
}
