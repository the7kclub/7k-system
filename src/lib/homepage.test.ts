import test from "node:test";
import assert from "node:assert/strict";
import {defaultHome,homeSchema,safeHomeLink} from "./homepage";

test("existing saved home settings omit the optional heading until an admin enables it",()=>{
  const {showHeading,...legacy}=defaultHome;
  assert.equal(homeSchema.parse(legacy).showHeading,false);
  assert.equal(homeSchema.parse({...legacy,showHeading:true}).showHeading,true);
});

test("homepage links accept destinations but reject executable, credentialed and private addresses",()=>{
  for(const value of ["/events?view=past","/profile","https://www.the7k.club/shop"])assert(safeHomeLink(value),value);
  for(const value of ["javascript:alert(1)","data:text/html,x","//example.com","/\\example.com","https://user:pass@example.com","https://127.0.0.1","https://2130706433","https://[::1]","https://169.254.169.254","https://x.internal","http://example.com"])
    assert(!safeHomeLink(value),value);
});
test("published homepage keeps a visible card and stable unique card identities within layout limits",()=>{
  assert(homeSchema.safeParse(defaultHome).success);
  const hidden=structuredClone(defaultHome);hidden.cards.forEach(c=>c.enabled=false);assert(!homeSchema.safeParse(hidden).success);
  const duplicate=structuredClone(defaultHome);duplicate.cards[1].id=duplicate.cards[0].id;assert(!homeSchema.safeParse(duplicate).success);
  for(const patch of [{columns:0},{aspect:0},{length:0},{radius:500},{curl:999},{cards:Array(9).fill(defaultHome.cards[0])},{title:{mn:"",en:"Heading"}}])
    assert(!homeSchema.safeParse({...defaultHome,...patch}).success);
});
