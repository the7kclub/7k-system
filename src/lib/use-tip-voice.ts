import {useEffect, useRef, useState} from 'react';
import type {RunTip} from '../content/first-run';
import type {Language} from './i18n';

type Playback = {id: string | null; sentence: number; status: 'idle' | 'playing' | 'paused'};
const IDLE: Playback = {id:null,sentence:-1,status:'idle'};
export function useTipVoice(lang: Language, tips: RunTip[]) {
  const [playback,setPlayback] = useState<Playback>(IDLE);
  const [voices,setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [ready,setReady] = useState(false);
  const [error,setError] = useState(false);
  const [loading,setLoading] = useState(false);
  const sampleContext=useRef<AudioContext|null>(null);
  const sampleFrame=useRef(0);
  const sampleMeasure=useRef<(()=>void)|null>(null);
  // Native speech events and the sample audio analyser share the same visual signal.
  const pulse = useRef({at:0,strength:0});
  const run = useRef(0), audio = useRef<HTMLAudioElement | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const voice = voices.find(v=>v.lang.toLowerCase().split(/[-_]/)[0]===lang);
  const stop = () => {
    run.current++;pulse.current={at:0,strength:0};setLoading(false);
    cancelAnimationFrame(sampleFrame.current);sampleFrame.current=0;sampleMeasure.current=null;
    const context=sampleContext.current;sampleContext.current=null;
    if(context&&context.state!=='closed')void context.close().catch(()=>{});
    if(typeof speechSynthesis!=='undefined' && utterance.current) speechSynthesis.cancel();
    utterance.current=null;
    if(audio.current){audio.current.pause();audio.current.removeAttribute('src');audio.current.load();audio.current=null;}
    setPlayback(IDLE);
  };
  useEffect(()=>{
    const synth=typeof speechSynthesis==='undefined'?null:speechSynthesis;
    let mounted=true;
    const refresh=()=>{if(mounted){setVoices(synth?.getVoices()??[]);setReady(true);}};
    refresh();synth?.addEventListener('voiceschanged',refresh);
    // Some browsers populate their voices after the first document interaction.
    const timer=window.setTimeout(refresh,1200);
    return()=>{mounted=false;clearTimeout(timer);synth?.removeEventListener('voiceschanged',refresh);};
  },[]);
  useEffect(()=>{
    const visibility=()=>{cancelAnimationFrame(sampleFrame.current);sampleFrame.current=0;if(!document.hidden&&sampleContext.current?.state==='running')sampleMeasure.current?.();};
    document.addEventListener('visibilitychange',visibility);return()=>document.removeEventListener('visibilitychange',visibility);
  },[]);
  useEffect(()=>{stop();setError(false);return stop;},[lang]); // A route/language change always releases playback.

  const isSample=(tip:RunTip)=>tip.id==='start-slow'&&!tip.audio?.[lang]&&(lang==='en'||!voice);
  const listen=(tip: RunTip)=>{
    if(playback.id===tip.id&&playback.status==='playing'){
      if(sampleContext.current){cancelAnimationFrame(sampleFrame.current);sampleFrame.current=0;void sampleContext.current.suspend();}
      else if(audio.current)audio.current.pause();else speechSynthesis.pause();
      setPlayback(p=>({...p,status:'paused'}));return;
    }
    if(playback.id===tip.id&&playback.status==='paused'){
      const epoch=run.current;
      if(sampleContext.current)void sampleContext.current.resume().then(()=>{if(run.current===epoch&&!document.hidden)sampleMeasure.current?.();}).catch(()=>{if(run.current===epoch){stop();setError(true);}});
      else if(audio.current)void audio.current.play().catch(()=>{if(run.current===epoch){stop();setError(true);}});else speechSynthesis.resume();
      setPlayback(p=>({...p,status:'playing'}));return;
    }
    stop();setError(false);
    const epoch=run.current,recording=tip.audio?.[lang];
    if(recording){
      const player=new Audio(recording.src);audio.current=player;
      player.ontimeupdate=()=>{
        if(run.current!==epoch)return;
        const sentence=recording.cues?.reduce((last,time,i)=>player.currentTime>=time?i:last,-1)??-1;
        setPlayback({id:tip.id,sentence,status:player.paused?'paused':'playing'});
      };
      player.onplaying=()=>{if(run.current===epoch)pulse.current={at:performance.now(),strength:.7};};
      player.onended=()=>{if(run.current===epoch)stop();};
      player.onerror=()=>{if(run.current===epoch){stop();setError(true);}};
      setPlayback({id:tip.id,sentence:recording.cues?0:-1,status:'playing'});
      void player.play().catch(()=>{if(run.current===epoch){stop();setError(true);}});return;
    }
    if(isSample(tip)){
      const context=new AudioContext();sampleContext.current=context;setLoading(true);
      // Resume under the original click, before loading the optional voice engine.
      const resumed=context.resume();
      void (async()=>{
        await resumed;
        const {buildTipSample}=await import('./tip-sample');
        const sample=await buildTipSample(tip.copy.en.sentences);
        if(run.current!==epoch)return;
        const buffer=context.createBuffer(1,sample.pcm.length,sample.rate);buffer.getChannelData(0).set(sample.pcm);
        const source=context.createBufferSource(),analyser=context.createAnalyser();
        source.buffer=buffer;analyser.fftSize=512;source.connect(analyser);analyser.connect(context.destination);
        const data=new Float32Array(analyser.fftSize),start=context.currentTime;
        let previousSentence=-1;
        const measure=()=>{
          if(run.current!==epoch||document.hidden){sampleFrame.current=0;return;}
          if(context.state==='running'){
            analyser.getFloatTimeDomainData(data);let sum=0;
            for(const value of data)sum+=value*value;
            pulse.current={at:performance.now(),strength:Math.min(1,Math.sqrt(sum/data.length)*5)};
            const elapsed=context.currentTime-start;
            const sentence=sample.cues.reduce((last,time,i)=>elapsed>=time?i:last,0);
            if(sentence!==previousSentence){previousSentence=sentence;setPlayback(p=>({...p,sentence}));}
          }
          sampleFrame.current=requestAnimationFrame(measure);
        };
        sampleMeasure.current=measure;
        source.onended=()=>{if(run.current===epoch)stop();};source.start();
        setLoading(false);setPlayback({id:tip.id,sentence:0,status:'playing'});measure();
      })().catch(()=>{if(run.current===epoch){stop();setError(true);}});
      return;
    }
    if(!voice){setError(true);return;}
    const sentences=tip.copy[lang].sentences;
    const speak=(index:number)=>{
      if(run.current!==epoch)return;
      if(index>=sentences.length){utterance.current=null;setPlayback(IDLE);return;}
      const next=new SpeechSynthesisUtterance(sentences[index]);utterance.current=next;
      next.voice=voice;next.lang=voice.lang;next.rate=.92;
      next.onstart=()=>{if(run.current===epoch){pulse.current={at:performance.now(),strength:.85};setPlayback({id:tip.id,sentence:index,status:'playing'});}};
      next.onboundary=()=>{if(run.current===epoch)pulse.current={at:performance.now(),strength:.5+Math.min(next.text.length,100)/200};};
      next.onend=()=>speak(index+1);
      next.onerror=()=>{if(run.current===epoch){stop();setError(true);}};
      setPlayback({id:tip.id,sentence:index,status:'playing'});speechSynthesis.speak(next);
    };
    // cancel() preserves the engine's paused state in several browsers.
    speechSynthesis.resume();speak(0);
  };
  return {playback,pulse,listen,stop,error,loading,ready,isSample,canListen:(tip:RunTip)=>!!tip.audio?.[lang]||!!voice||isSample(tip),hasAudio:tips.some(tip=>!!tip.audio?.[lang]||isSample(tip))||!!voice};
}
