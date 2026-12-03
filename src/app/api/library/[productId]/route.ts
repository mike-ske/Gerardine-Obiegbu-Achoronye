import { NextRequest,NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";

export const runtime="nodejs";
export async function GET(request:NextRequest,{params}:{params:Promise<{productId:string}>}) {
  const token=request.headers.get("authorization")?.replace(/^Bearer\s+/i,"");
  if(!token) return NextResponse.json({error:"Sign in required"},{status:401});
  const {data:{user},error:authError}=await supabaseAdmin.auth.getUser(token);
  if(authError||!user) return NextResponse.json({error:"Invalid session"},{status:401});
  const {productId}=await params;
  const {data:customer}=await supabaseAdmin.from("customers").select("id").eq("auth_user_id",user.id).single();
  if(!customer) return NextResponse.json({error:"Customer profile not found"},{status:404});
  const {data:entitlement}=await supabaseAdmin.from("entitlements").select("access_type,products(ebook_storage_path,audio_storage_path)").eq("customer_id",customer.id).eq("product_id",productId).maybeSingle();
  if(!entitlement) return NextResponse.json({error:"Purchase not found"},{status:403});
  const product=Array.isArray(entitlement.products)?entitlement.products[0]:entitlement.products;
  const path=entitlement.access_type==="ebook"?product?.ebook_storage_path:product?.audio_storage_path;
  if(!path) return NextResponse.json({error:"Digital file has not been uploaded yet"},{status:404});
  const {data,error}=await supabaseAdmin.storage.from("book-files").createSignedUrl(path,300);
  if(error||!data?.signedUrl) return NextResponse.json({error:"Could not create secure access link"},{status:500});
  return NextResponse.json({url:data.signedUrl,expiresIn:300});
}
