export interface MedalCrop {x:number;y:number;zoom:number}
export function cropArea(width:number,height:number,crop:MedalCrop){
  const side=Math.min(width,height)/Math.min(4,Math.max(1,crop.zoom));
  const x=Math.max(side/2,Math.min(width-side/2,crop.x));
  const y=Math.max(side/2,Math.min(height-side/2,crop.y));
  return {x,y,side,left:x-side/2,top:y-side/2};
}
/** Transparent corners are part of the saved PNG, not only a CSS preview. */
export async function circularMedalFile(image:HTMLImageElement,crop:MedalCrop):Promise<File>{
  const area=cropArea(image.naturalWidth,image.naturalHeight,crop);
  const canvas=document.createElement("canvas");canvas.width=canvas.height=1024;
  const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Зургийг тайрч чадсангүй. Дахин оролдоно уу.");
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
  ctx.beginPath();ctx.arc(512,512,512,0,Math.PI*2);ctx.clip();
  ctx.drawImage(image,area.left,area.top,area.side,area.side,0,0,1024,1024);
  const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Зургийг тайрч чадсангүй. Дахин оролдоно уу.")),"image/png"));
  return new File([blob],"medal.png",{type:"image/png"});
}
