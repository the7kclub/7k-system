export function safeImageUrl(value:string):string{
  const text=value.trim();if(!text)return "";
  try{const u=new URL(text),h=u.hostname.toLowerCase().replace(/\.$/,"");
    if(u.protocol!=="https:"||u.username||u.password||u.port&&u.port!=="443"||!h.includes(".")||/^\[|^[\d.]+$/.test(h)||/(^|\.)(localhost|local|internal|test|invalid)$/.test(h)||h.endsWith(".localhost"))throw 0;
    return u.href;
  }catch{throw new Error("Зургийн нийтийн HTTPS холбоос оруулна уу.");}
}
export function socialUrl(value:string,kind:"instagram"|"strava"):string{
  if(!value.trim())return "";
  try{const u=new URL(value.trim());const hosts=kind==="instagram"?["instagram.com","www.instagram.com"]:["strava.com","www.strava.com"];
    if(u.protocol!=="https:"||!hosts.includes(u.hostname)||u.username||u.password||u.port||!(kind==="instagram"?/^\/[A-Za-z0-9_.]+\/?$/:/^\/athletes\/\d+\/?$/).test(u.pathname))throw 0;
    return `https://www.${kind}.com${u.pathname.replace(/\/$/,"")}`;
  }catch{throw new Error(kind==="instagram"?"Instagram профайлын холбоосоо шалгана уу.":"Strava тамирчны профайлын холбоосоо шалгана уу.");}
}
