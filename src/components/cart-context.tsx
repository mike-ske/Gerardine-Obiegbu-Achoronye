"use client";
import {createContext,useCallback,useContext,useEffect,useMemo,useState} from "react";
type CartLine={slug:string;quantity:number};
type CartContextValue={items:CartLine[];count:number;add:(slug:string)=>void;remove:(slug:string)=>void;setQuantity:(slug:string,quantity:number)=>void;clear:()=>void};
const CartContext=createContext<CartContextValue|null>(null);
export function CartProvider({children}:{children:React.ReactNode}){
 const [items,setItems]=useState<CartLine[]>([]);
 const [ready,setReady]=useState(false);
 useEffect(()=>{try{const saved=localStorage.getItem("gerardine-cart");if(saved){const parsed=JSON.parse(saved);if(Array.isArray(parsed))setItems(parsed.filter(x=>typeof x.slug==="string"&&!x.slug.toLowerCase().endsWith("-ngn")&&Number.isInteger(x.quantity)&&x.quantity>0));}}catch{}setReady(true)},[]);
 useEffect(()=>{if(ready)localStorage.setItem("gerardine-cart",JSON.stringify(items))},[items,ready]);
 const add=useCallback((slug:string)=>setItems(old=>{const found=old.find(x=>x.slug===slug);return found?old.map(x=>x.slug===slug?{...x,quantity:Math.min(5,x.quantity+1)}:x):[...old,{slug,quantity:1}]}),[]);
 const remove=useCallback((slug:string)=>setItems(old=>old.filter(x=>x.slug!==slug)),[]);
 const setQuantity=useCallback((slug:string,quantity:number)=>setItems(old=>quantity<1?old.filter(x=>x.slug!==slug):old.map(x=>x.slug===slug?{...x,quantity:Math.min(5,quantity)}:x)),[]);
 const clear=useCallback(()=>setItems([]),[]);
 const value=useMemo(()=>({items,count:items.reduce((n,x)=>n+x.quantity,0),add,remove,setQuantity,clear}),[items,add,remove,setQuantity,clear]);
 return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
export function useCart(){const value=useContext(CartContext);if(!value)throw new Error("useCart must be used inside CartProvider");return value;}
