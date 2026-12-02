import test from 'node:test';
import assert from 'node:assert/strict';
import {Cable} from './cable';

test('cables fall under gravity and keep their source and photo pins exact',()=>{
 const anchor={x:620,y:650},left={x:210,y:280},right={x:590,y:300};
 const cable=new Cable(1200,anchor);
 for(let i=0;i<400;i++)cable.step(anchor,[left,right],[null,null]);
 assert.deepEqual({x:cable.nodes[0].x,y:cable.nodes[0].y},anchor);
 assert.equal(cable.point(0).x,left.x);assert.equal(cable.point(0).y,left.y);
 assert.equal(cable.point(1).x,right.x);assert.equal(cable.point(1).y,right.y);
 assert(cable.snapshot()[0].some(p=>p.y>anchor.y+80),'slack hangs below its fixed ends');
 const moved={x:750,y:850};
 for(let i=0;i<240;i++)cable.step(moved,[left,right],[null,null]);
 assert.equal(cable.point(0).x,left.x);assert.equal(cable.point(0).y,left.y);
 assert(cable.nodes.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
});
test('independent dragging overrides a pin, then release obeys gravity',()=>{
 const anchor={x:600,y:650},pin={x:200,y:250},target={x:430,y:350};const cable=new Cable(1200,anchor);
 cable.step(anchor,[pin,null],[target,null]);assert.equal(cable.point(0).x,target.x);assert.equal(cable.point(0).y,target.y);
 cable.step(anchor,[pin,null],[null,null]);assert.equal(cable.point(0).x,pin.x);
 for(let i=0;i<350;i++)cable.step(anchor,[null,null],[null,null]);
 assert(cable.point(0).y>pin.y+100);assert(cable.point(1).y>pin.y+100);
 assert(cable.nodes.every(n=>n.x>=0&&n.x<=900&&n.y>=0&&n.y<=1200));
});
