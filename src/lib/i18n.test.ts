import test from 'node:test';
import assert from 'node:assert/strict';
import {getLanguage,setLanguage,translate} from './i18n';
import {messages} from './translations';
import {dayMonth,monthTitle,weekday,fee} from './format';
test('Site language translates navigation, shared labels and dates while preserving data and placeholders',()=>{
 setLanguage('en');
 assert.equal(getLanguage(),'en');assert.equal(translate('Цэс'),'Menu');
 assert.equal(translate(' {0} хүн ирнэ ',12),' 12 attending ');
 assert.equal(translate('«{0}» засах','Тэмүүлэн'), 'Edit “Тэмүүлэн”');
 assert.equal(translate('Тэмүүлэн'),'Тэмүүлэн');
 assert.equal(weekday('2026-11-28'),'Saturday');assert.equal(dayMonth('2026-11-28'),'28 Nov');assert.equal(monthTitle(2026,11),'November 2026');assert.equal(fee(0),'free');
 setLanguage('mn');assert.equal(translate('Incorrect email or password'),'Имэйл эсвэл нууц үг буруу');assert.equal(translate('Цэс'),'Цэс');assert.equal(weekday('2026-11-28'),'Бямба');assert.equal(fee(0),'үнэгүй');
});
test('English interface catalog preserves every interpolation and has no untranslated Cyrillic copy',()=>{
 for(const [key,value] of Object.entries(messages)){
  assert(!/[А-Яа-яӨөҮүЁё]/.test(value),key);
  const placeholders=(s:string)=>[...s.matchAll(/\{\d+\}/g)].map(m=>m[0]).sort();
  assert.deepEqual(placeholders(value),placeholders(key),key);
 }
});
