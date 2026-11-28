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
  // Speech boundary events are available without microphone access or an audio capture.
  const pulse = useRef({at:0,strength:0});
  const run = useRef(0), audio = useRef<HTMLAudioElement | null>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const voice = voices.find(v=>v.lang.toLowerCase().split(/[-_]/)[0]===lang);
  const stop = () => {
    run.current++;pulse.current={at:0,strength:0};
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
  useEffect(()=>{stop();setError(false);return stop;},[lang]); // A route/language change always releases playback.

  const listen=(tip: RunTip)=>{
    if(playback.id===tip.id&&playback.status==='playing'){
      if(audio.current)audio.current.pause();else speechSynthesis.pause();
      setPlayback(p=>({...p,status:'paused'}));return;
    }
    if(playback.id===tip.id&&playback.status==='paused'){
      const epoch=run.current;
      if(audio.current)void audio.current.play().catch(()=>{if(run.current===epoch){stop();setError(true);}});else speechSynthesis.resume();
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
  return {playback,pulse,listen,stop,error,ready,canListen:(tip:RunTip)=>!!tip.audio?.[lang]||!!voice,hasAudio:tips.some(tip=>!!tip.audio?.[lang])||!!voice};
}
