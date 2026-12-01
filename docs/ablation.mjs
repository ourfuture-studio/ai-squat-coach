// 다듬기와 문턱의 효과를 따로 재는 실험 (가상 데이터, 12번 시도 중 10번이 정답, 1초 30장):  node docs/ablation.mjs
import { RepCounter, Smoother, angleAt, naiveCount, simulate, SIM_W as W, SIM_H as H } from '../coach.js';
for(const n of [3,5,8,15]){const raw=[],sm=[],S=new Smoother(),A=new RepCounter(),B=new RepCounter();
for(let f=0;f<=39.6*30;f++){const t=f/30,l=simulate(t,{noise:n}),p=i=>({x:l[i].x*W,y:l[i].y*H}),a=angleAt(p(23),p(25),p(27));raw.push(a);const b=S.update(a,t);sm.push(b);A.update(a,t);B.update(b,t);}
console.log(n,'px(±',n/2,')', [110,120,130,140].map(th=>`문턱${th}: 원본 ${naiveCount(raw,th)} 다듬음 ${naiveCount(sm,th)}`).join(' / '),'| 두 문턱: 원본',A.count,'다듬음',B.count);}
