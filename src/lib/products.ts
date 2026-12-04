export const formatPrice=(value:number|string|null|undefined,currency="USD")=>{
 const normalized=typeof value==="string"?value.trim().replace(/[$,]/g,""):value;
 const amount=normalized===""||normalized===null||normalized===undefined?Number.NaN:Number(normalized);
 return Number.isFinite(amount)?new Intl.NumberFormat(currency==="NGN"?"en-NG":"en-US",{style:"currency",currency}).format(amount):"Price unavailable";
};
