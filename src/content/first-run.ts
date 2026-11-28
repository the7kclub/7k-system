import type {Language} from '../lib/i18n';

export const TIP_IDS = ['start-slow', 'easy-pace', 'shoes', 'before-you-run', 'recovery'] as const;
export type TipId = typeof TIP_IDS[number];
export const TIP_CATEGORY_IDS = ['beginners', 'training', 'gear', 'recovery'] as const;
export type TipCategoryId = typeof TIP_CATEGORY_IDS[number];
export const TIP_CATEGORIES: {id:TipCategoryId;label:string}[] = [
  {id:'beginners',label:'Анхлан гүйгчдэд'},
  {id:'training',label:'Бэлтгэл ба техник'},
  {id:'gear',label:'Хувцас ба хэрэгсэл'},
  {id:'recovery',label:'Хооллолт ба сэргэлт'},
];
export interface TipCopy {title: string; eyebrow: string; sentences: string[]}
export interface RunTip {
  id: TipId;
  category: TipCategoryId;
  copy: Record<Language, TipCopy>;
  /** Optional club recordings, with sentence start times in seconds. */
  audio?: Partial<Record<Language, {src: string; cues?: number[]}>>;
}
export const FIRST_RUN_TIPS: RunTip[] = [
  {id:'start-slow',category:'beginners',copy:{
    mn:{title:'Алхалтаас эхэл',eyebrow:'Багаас эхлэх',sentences:[
      'Эхний өдөр хол явах шаардлагагүй. Таван минут тайван алхаж биеэ халаагаарай.',
      'Дараа нь нэг минут зөөлөн гүйж, хоёр минут алхахыг хэд давтаж болно. Амьсгал давчдвал алхалтаа уртасгаарай.',
      'Өөрт эвтэйхэн үедээ дуусга. Өнөөдөр хэдэн километр туулснаас дахин гарах хүсэлтэй үлдэх нь чухал.'
    ]},
    en:{title:'Start with a walk',eyebrow:'Start small',sentences:[
      'Your first outing does not need to be long. Begin with five minutes of easy walking to warm up.',
      'Then try alternating one minute of gentle running with two minutes of walking a few times. Walk longer if you feel out of breath.',
      'Finish while you still feel comfortable. Wanting to go out again matters more than the distance you cover today.'
    ]}
  }},
  {id:'easy-pace',category:'beginners',copy:{
    mn:{title:'Өөрийн хурдаар гүй',eyebrow:'Ярианы хэмнэл',sentences:[
      'Хажуугийн хүний хурдаар гүйх албагүй. Эхэндээ бүтэн өгүүлбэр хэлж чадахаар тайван хэмнэл сонго.',
      'Ярихад хэцүү байвал хурдаа хасаж, эсвэл түр алх. Алхах нь бэлтгэлийн нэг хэсэг.',
      'Хурднаас илүү тогтмол хөдөлж хэвшихэд анхаараарай. Өөрт тохирох хэмнэлийг олоход хугацаа хэрэгтэй.'
    ]},
    en:{title:'Find your own pace',eyebrow:'The talk test',sentences:[
      'You do not have to match the person beside you. Start at an easy effort where you can speak a full sentence.',
      'If talking feels difficult, slow down or take a walk break. Walking is part of training.',
      'Focus on building a habit before building speed. Finding a comfortable rhythm takes time.'
    ]}
  }},
  {id:'shoes',category:'gear',copy:{
    mn:{title:'Хөлд эвтэйхэн пүүзээс эхэл',eyebrow:'Эвтэйхэн хувцас',sentences:[
      'Хөл барихгүй, өсгий сугарахгүй, алхахад эвтэйхэн пүүз сонго. Шинэ пүүзээ эхлээд богино алхалтаар туршаарай.',
      'Цаг агаарт тохируулж давхарлан хувцасла. Харанхуйд гэрэл ойлгогчтой хувцас эсвэл гэрэл хэрэглэ.',
      'Эхлэхийн тулд үнэтэй хэрэгсэл заавал авах шаардлагагүй. Өөрт байгаа эвтэйхэн хувцас, тохирох гутлаас эхэлж болно.'
    ]},
    en:{title:'Start with comfortable shoes',eyebrow:'Keep it comfortable',sentences:[
      'Choose shoes that feel comfortable when walking, without squeezing your feet or slipping at the heel. Try new shoes on a short walk first.',
      'Dress in layers for the weather. Wear reflective clothing or a light when it is dark.',
      'You do not need expensive equipment to begin. Start with comfortable clothes and suitable shoes you already have.'
    ]}
  }},
  {id:'before-you-run',category:'training',copy:{
    mn:{title:'Гарахаасаа өмнө бэлд',eyebrow:'Жижиг бэлтгэл',sentences:[
      'Эхлээд хэдэн минут алхаж, шагай, өвдөг, ташаагаа зөөлөн хөдөлгөж халаа. Шууд хурдан гүйж эхлэх хэрэггүй.',
      'Цангавал ус уу. Их хоолны дараа шууд гүйхээс зайлсхийж, өөрт эвтэйхэн хугацаа өг.',
      'Явах зам, цаг агаараа урьдчилж шалга. Клубт анх ирж байгаа бол зохион байгуулагчид хэлээд, асуух зүйлээ асуугаарай.'
    ]},
    en:{title:'Get ready before you go',eyebrow:'A little preparation',sentences:[
      'Walk for a few minutes and gently move your ankles, knees and hips to warm up. Avoid starting at a fast pace.',
      'Drink when you are thirsty. Give yourself time to feel comfortable after a large meal before you run.',
      'Check your route and the weather before heading out. If this is your first club outing, tell the organizer and ask any questions you have.'
    ]}
  }},
  {id:'recovery',category:'recovery',copy:{
    mn:{title:'Амралт бас бэлтгэл',eyebrow:'Дахин гарах хүч',sentences:[
      'Гүйсний дараа хэдэн минут тайван алхаж дуусга. Эхний бэлтгэлүүдийн хооронд амрах өдөр үлдээгээрэй.',
      'Хугацаа, зай, хурдаа зэрэг нэмэх хэрэггүй. Бие тань дасахын хэрээр аажмаар ахиул.',
      'Хурц эсвэл нэмэгдэж буй өвдөлт мэдрэгдвэл зогсоорой. Өвдөлт арилахгүй байвал мэргэжлийн хүнээс зөвлөгөө ав.'
    ]},
    en:{title:'Rest is part of training',eyebrow:'Ready to go again',sentences:[
      'Finish with a few minutes of easy walking. Leave a rest day between your first running sessions.',
      'Avoid increasing time, distance and speed all at once. Build gradually as your body adapts.',
      'Stop if you feel sharp or increasing pain. If it does not settle, seek advice from a qualified professional.'
    ]}
  }}
];
