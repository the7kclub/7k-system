import engineUrl from '@echogarden/espeak-ng-emscripten/espeak-ng.js?url';
import voiceDataUrl from '@echogarden/espeak-ng-emscripten/espeak-ng.data?url';

interface Engine {samplerate:number;rate:number;set_voice:(name:string,language:string)=>void;synthesize:(text:string,callback:(pcm:Int16Array)=>boolean)=>void}
interface EngineModule {eSpeakNGWorker:new()=>Engine}
let enginePromise:Promise<Engine>|undefined;
const cache=new Map<string,{pcm:Float32Array;rate:number;cues:number[]}>();
async function engine(){
  if(!enginePromise)enginePromise=(async()=>{
    const [module,response]=await Promise.all([import(/* @vite-ignore */ engineUrl),fetch(voiceDataUrl)]);
    if(!response.ok)throw new Error('Could not load sample voice');
    const data=await response.arrayBuffer();
    const runtime:EngineModule=await module.default({getPreloadedPackage:()=>data});
    const synth=new runtime.eSpeakNGWorker();synth.set_voice('','en-us');synth.rate=155;return synth;
  })().catch(error=>{enginePromise=undefined;throw error;});
  return enginePromise;
}
/** Generate speech in memory, only after Listen. No voice service or microphone. */
export async function buildTipSample(sentences:string[]){
  const key=sentences.join('\n'),saved=cache.get(key);if(saved)return saved;
  const synth=await engine(),chunks:Float32Array[]=[],cues:number[]=[];let length=0;
  for(const sentence of sentences){
    cues.push(length/synth.samplerate);
    synth.synthesize(sentence,data=>{
      const chunk=Float32Array.from(data,n=>n/32768);chunks.push(chunk);length+=chunk.length;return false;
    });
  }
  const pcm=new Float32Array(length);let offset=0;
  for(const chunk of chunks){pcm.set(chunk,offset);offset+=chunk.length;}
  const sample={pcm,rate:synth.samplerate,cues};cache.set(key,sample);return sample;
}
