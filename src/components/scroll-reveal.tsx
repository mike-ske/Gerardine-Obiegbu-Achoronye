"use client";
import {useEffect} from "react";
import {usePathname} from "next/navigation";
export default function ScrollReveal(){const pathname=usePathname();useEffect(()=>{
 const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
 const targets=document.querySelectorAll("main section, main .product-card, main .benefit-grid article, main .faq-item, main .contact-note, main .detail-grid > *, main .story-grid > *, main .intro-grid > *");
 if(reduce){targets.forEach(el=>el.classList.add("is-visible"));return;}
 const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("is-visible");observer.unobserve(entry.target)}}),{threshold:.08,rootMargin:"0px 0px -35px 0px"});
 targets.forEach((el,index)=>{el.classList.add("scroll-reveal");if(el.classList.contains("product-card"))el.setAttribute("style",`--reveal-delay:${(index%4)*65}ms`);observer.observe(el)});
 return ()=>observer.disconnect();
},[pathname]);return null;}
