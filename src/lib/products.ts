export const products=[
 {slug:"pilgrims-journey-ebook",title:"The Pilgrim’s Journey",format:"eBook",label:"Read anywhere",price:9.99,description:"The digital edition, ready to enjoy on your favourite reading device.",physical:false,tag:"Instant access"},
 {slug:"pilgrims-journey-audiobook",title:"The Pilgrim’s Journey",format:"Audiobook",label:"Listen along",price:14.99,description:"An audio edition for quiet moments, commutes and life on the move.",physical:false,tag:"Audio edition"},
 {slug:"pilgrims-journey-paperback",title:"The Pilgrim’s Journey",format:"Paperback",label:"A book to hold",price:19.99,description:"A beautifully tangible edition to keep, gift and revisit.",physical:true,tag:"Printed edition"},
 {slug:"pilgrims-journey-hardcover",title:"The Pilgrim’s Journey",format:"Hardcover",label:"A keepsake edition",price:29.99,description:"A premium hardback edition made for your personal bookshelf.",physical:true,tag:"Premium edition"}
] as const;
export const formatPrice=(n:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n);