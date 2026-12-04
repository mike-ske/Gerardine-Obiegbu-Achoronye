export const formatPrice=(value:number|string|null|undefined,currency="USD")=>{
 const normalized=typeof value==="string"?value.trim().replace(/[$,\s]/g,""):value;
 const amount=normalized===""||normalized===null||normalized===undefined?Number.NaN:Number(normalized);
 if(!Number.isFinite(amount)) return "Price unavailable";
 try {
  return new Intl.NumberFormat(currency==="NGN"?"en-NG":"en-US",{style:"currency",currency}).format(amount);
 } catch {
  return new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(amount);
 }
};
